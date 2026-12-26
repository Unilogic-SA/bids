"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServiceRoleClient } from "@/lib/supabase/server";
import {
  selectWorkspaceCookie,
  SELECTED_WORKSPACE_COOKIE,
  workspaceCookieOptions,
} from "@/lib/auth/workspace-selection";
import {
  removeMemberAs,
  revokeInvitationAs,
  sendInvitationAs,
} from "./management";
import {
  verifiedWorkspaceActor,
  readWorkspaceMembers,
  type WorkspaceMembers,
} from "./membership-service";
import { invitationsEnabled } from "./invitation-configuration";
import {
  invitationEmailSchema,
  invitationIdSchema,
  hashInvitationToken,
} from "./invitation-validation";
import {
  pendingInvitation,
  PENDING_INVITATION_COOKIE,
  pendingInvitationCookieOptions,
} from "./invitations";
export type InvitationActionResult = { ok: boolean; message: string };
function failure(
  message = "This change could not be completed. Refresh and try again.",
): InvitationActionResult {
  return { ok: false, message };
}
export async function loadWorkspaceMembers(
  companyId: string,
  offset = 0,
): Promise<WorkspaceMembers | null> {
  try {
    return await readWorkspaceMembers(companyId, offset);
  } catch {
    return null;
  }
}
export async function inviteWorkspaceMember(
  companyId: string,
  email: string,
  invitationId?: string,
): Promise<InvitationActionResult> {
  if (!invitationsEnabled())
    return failure(
      "Workspace invitations are temporarily unavailable. Your account and existing workspace access are unchanged.",
    );
  const parsed = invitationEmailSchema.safeParse(email);
  if (
    !invitationIdSchema.safeParse(companyId).success ||
    !parsed.success ||
    (invitationId && !invitationIdSchema.safeParse(invitationId).success)
  )
    return failure("Enter a valid email address.");
  try {
    const { user } = await verifiedWorkspaceActor();
    return await sendInvitationAs(
      createServiceRoleClient(),
      user.id,
      companyId,
      parsed.data,
      invitationId,
    );
  } catch {
    return failure(
      "Invitation could not be sent. Refresh invitations before trying again.",
    );
  }
}
export async function cancelWorkspaceInvitation(
  companyId: string,
  invitationId: string,
): Promise<InvitationActionResult> {
  if (
    ![companyId, invitationId].every(
      (id) => invitationIdSchema.safeParse(id).success,
    )
  )
    return failure();
  try {
    const { user } = await verifiedWorkspaceActor();
    const revoked = await revokeInvitationAs(
      createServiceRoleClient(),
      user.id,
      companyId,
      invitationId,
    );
    return revoked ? { ok: true, message: "Invitation cancelled." } : failure();
  } catch {
    return failure();
  }
}
export async function removeWorkspaceMember(
  companyId: string,
  userId: string,
): Promise<InvitationActionResult> {
  if (
    ![companyId, userId].every((id) => invitationIdSchema.safeParse(id).success)
  )
    return failure();
  try {
    const { user } = await verifiedWorkspaceActor();
    const removed = await removeMemberAs(
      createServiceRoleClient(),
      user.id,
      companyId,
      userId,
    );
    if (!removed)
      return failure("This member could not be removed. Refresh and try again.");
    if (user.id === userId)
      (await cookies()).set(SELECTED_WORKSPACE_COOKIE, "", {
        ...workspaceCookieOptions,
        maxAge: 0,
      });
    return {
      ok: true,
      message:
        user.id === userId
          ? "You left the workspace. Your other workspaces are unchanged."
          : "Member removed. Their other workspaces are unchanged.",
    };
  } catch {
    return failure();
  }
}
export async function acceptWorkspaceInvitation(
  _state: InvitationActionResult,
  form: FormData,
): Promise<InvitationActionResult> {
  const id = String(form.get("invitationId") || "");
  if (!invitationIdSchema.safeParse(id).success)
    return failure("Reopen the invitation from your email.");
  let companyId: string;
  try {
    const pending = await pendingInvitation(id);
    if (!pending)
      return failure("Reopen the invitation from your email to continue.");
    const { user } = await verifiedWorkspaceActor();
    const { data, error } = await createServiceRoleClient().rpc(
      "accept_workspace_invitation",
      {
        p_actor_id: user.id,
        p_id: id,
        p_token_hash: hashInvitationToken(pending.token),
      },
    );
    if (error || typeof data !== "string")
      return failure(
        error?.code === "42501"
          ? "Sign in with the invited verified email address."
          : "This invitation is no longer available. Ask the workspace owner for a new invitation.",
      );
    companyId = data;
    await selectWorkspaceCookie(companyId);
    (await cookies()).set(PENDING_INVITATION_COOKIE, "", {
      ...pendingInvitationCookieOptions,
      maxAge: 0,
    });
  } catch {
    return failure(
      "Invitation could not be accepted. Try again or reopen the email.",
    );
  }
  // Let the invitation surface acknowledge confirmed membership before navigation.
  return { ok: true, message: "Invitation accepted." };
}
export async function changeInvitationAccount(
  _state: InvitationActionResult,
  form: FormData,
): Promise<InvitationActionResult> {
  const id = String(form.get("invitationId") || "");
  if (
    !invitationIdSchema.safeParse(id).success ||
    !(await pendingInvitation(id))
  )
    return failure("Reopen the original invitation from your email.");
  try {
    const { supabase } = await verifiedWorkspaceActor();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) return failure("Sign out failed. Retry to change account.");
    (await cookies()).set(SELECTED_WORKSPACE_COOKIE, "", {
      ...workspaceCookieOptions,
      maxAge: 0,
    });
  } catch {
    return failure("Sign out failed. Retry to change account.");
  }
  redirect(`/sign-in?next=${encodeURIComponent(`/invitations/${id}`)}`);
}
