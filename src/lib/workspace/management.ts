import "server-only";
import { z } from "zod";
import { getTrustedAuthOrigin } from "@/lib/auth/redirects";
import { sendWorkspaceInvitation } from "@/lib/email/workspace-invitation";
import type { createServiceRoleClient } from "@/lib/supabase/server";
import { invitationsEnabled } from "./invitation-configuration";
import { invitationToken } from "./invitation-validation";

/**
 * Workspace membership changes, shared by the customer's own actions and
 * admin. Each runs the same database function the owner's action does, as
 * the given actor: the signed-in owner, or, from admin, the workspace's owner.
 */

type ServiceClient = ReturnType<typeof createServiceRoleClient>;
export type ManagementResult = { ok: boolean; message: string };

export const workspaceNameSchema = z.string().trim().min(1).max(100);

const INVITE_UNAVAILABLE =
  "Workspace invitations are temporarily unavailable. Your account and existing workspace access are unchanged.";

/** Create or refresh an invitation, email it, and record how the send went. */
export async function sendInvitationAs(
  service: ServiceClient,
  actorId: string,
  companyId: string,
  email: string,
  invitationId?: string,
): Promise<ManagementResult> {
  if (!invitationsEnabled()) return { ok: false, message: INVITE_UNAVAILABLE };
  const origin = getTrustedAuthOrigin();
  const { token, hash } = invitationToken();
  const { data, error } = await service.rpc("prepare_workspace_invitation", {
    p_actor_id: actorId,
    p_company_id: companyId,
    p_email: email,
    p_token_hash: hash,
    p_invitation_id: invitationId || null,
  });
  if (error) {
    const message =
      error.code === "23505"
        ? "This person is already a member."
        : error.code === "54000"
          ? "This workspace has reached its invitation limit. Cancel an invitation or try later."
          : error.code === "P0001"
            ? "Wait one minute before sending another invitation to this email."
            : error.code === "42501"
              ? "Only the workspace owner can invite people."
              : "Invitation could not be created. Refresh and try again.";
    return { ok: false, message };
  }
  const invite = data as {
    id: string;
    email: string;
    sendVersion: number;
    workspaceName: string;
    inviterName: string;
  };
  const outcome = await sendWorkspaceInvitation({
    ...invite,
    url: `${origin}/join/${invite.id}#token=${token}`,
  });
  const recorded = await service.rpc("record_workspace_invitation_send", {
    p_id: invite.id,
    p_send_version: invite.sendVersion,
    p_status: outcome.status,
    p_provider_id: outcome.providerId || null,
    p_error_code: outcome.code || null,
  });
  if (recorded.error || !recorded.data)
    return {
      ok: false,
      message:
        "The send could not be confirmed. Refresh invitations before resending after one minute.",
    };
  return outcome.status === "sent"
    ? {
        ok: true,
        message:
          "Invitation sent. They can review and accept it from their email.",
      }
    : {
        ok: false,
        message:
          outcome.status === "unknown"
            ? "The send could not be confirmed. Resend after one minute if needed."
            : "The invitation email could not be sent. Resend after one minute.",
      };
}

/** Cancel a pending invitation. */
export async function revokeInvitationAs(
  service: ServiceClient,
  actorId: string,
  companyId: string,
  invitationId: string,
): Promise<boolean> {
  const { error } = await service.rpc("revoke_workspace_invitation", {
    p_actor_id: actorId,
    p_company_id: companyId,
    p_id: invitationId,
  });
  return !error;
}

/** Remove a member. The database refuses to remove the owner. */
export async function removeMemberAs(
  service: ServiceClient,
  actorId: string,
  companyId: string,
  userId: string,
): Promise<boolean> {
  const { error } = await service.rpc("remove_workspace_member", {
    p_actor_id: actorId,
    p_company_id: companyId,
    p_user_id: userId,
  });
  return !error;
}
