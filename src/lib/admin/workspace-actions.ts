"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { adminAction } from "@/lib/admin/guard"
import { removeMemberAs, revokeInvitationAs, sendInvitationAs, workspaceNameSchema } from "@/lib/workspace/management"
import { loadWorkspace } from "./workspaces"
import { invitationState, removeMemberProblem } from "./workspaces-rules"

export type WorkspaceActionResult = { ok: true; message: string } | { ok: false; message: string }

const NOT_FOUND = { ok: false as const, message: "That workspace could not be found." }
const FAILED = { ok: false as const, message: "That didn't work. Please try again." }
const refresh = (companyId: string) => {
  revalidatePath(`/admin/workspaces/${companyId}`)
  revalidatePath("/admin/workspaces")
  revalidatePath("/admin/requests")
  revalidatePath("/admin")
}

const renameInput = z.object({ companyId: z.uuid(), name: workspaceNameSchema })

/** Rename a workspace, with the same rules as the owner's own rename. */
export const renameWorkspaceAsAdmin = adminAction<typeof renameInput, WorkspaceActionResult>("workspace.rename", renameInput, async ({ companyId, name }, { service }) => {
  const { workspace } = await loadWorkspace(service, companyId)
  if (!workspace) return { result: NOT_FOUND, audit: null }
  if (workspace.name === name) return { result: { ok: true, message: "Name saved." }, audit: null }
  const { error } = await service.from("companies").update({ name }).eq("id", companyId)
  const summary = { name: { before: workspace.name, after: name } }
  if (error) return { result: FAILED, audit: { targetType: "workspace", targetId: companyId, outcome: "failed", summary } }
  refresh(companyId)
  return { result: { ok: true, message: "Name saved." }, audit: { targetType: "workspace", targetId: companyId, summary } }
})

const quotesInput = z.object({ companyId: z.uuid(), enabled: z.boolean() })

/** Turn Quotes on or off for a workspace. Off hides Quotes; quotes already made stay. */
export const setWorkspaceQuotes = adminAction<typeof quotesInput, WorkspaceActionResult>("workspace.quotes", quotesInput, async ({ companyId, enabled }, { service }) => {
  const { workspace } = await loadWorkspace(service, companyId)
  if (!workspace) return { result: NOT_FOUND, audit: null }
  const message = enabled ? "Quotes is on for this workspace." : "Quotes is off for this workspace."
  if (workspace.quotes_enabled === enabled) return { result: { ok: true, message }, audit: null }
  const { error } = await service.from("companies").update({ quotes_enabled: enabled }).eq("id", companyId)
  const summary = { quotesEnabled: { before: workspace.quotes_enabled, after: enabled } }
  if (error) return { result: FAILED, audit: { targetType: "workspace", targetId: companyId, outcome: "failed", summary } }
  refresh(companyId)
  return { result: { ok: true, message }, audit: { targetType: "workspace", targetId: companyId, summary } }
})

const invitationInput = z.object({ companyId: z.uuid(), invitationId: z.uuid() })

/** Cancel a pending invitation, as the workspace's owner would. */
export const cancelInvitationAsAdmin = adminAction<typeof invitationInput, WorkspaceActionResult>("workspace.invitation_cancel", invitationInput, async ({ companyId, invitationId }, { service }) => {
  const { workspace } = await loadWorkspace(service, companyId)
  const invitation = workspace?.invitations.find((item) => item.id === invitationId)
  if (!workspace || !invitation) return { result: NOT_FOUND, audit: null }
  if (invitationState(invitation) !== "pending") return { result: { ok: false, message: "This invitation is no longer pending." }, audit: null }
  const ok = await revokeInvitationAs(service, workspace.owner_user_id, companyId, invitationId)
  const audit = { targetType: "workspace", targetId: companyId, summary: { invitationId } }
  if (!ok) return { result: FAILED, audit: { ...audit, outcome: "failed" as const } }
  refresh(companyId)
  return { result: { ok: true, message: "Invitation cancelled." }, audit }
})

/** Send a pending invitation again, as the workspace's owner would, and record how it went. */
export const resendInvitationAsAdmin = adminAction<typeof invitationInput, WorkspaceActionResult>("workspace.invitation_resend", invitationInput, async ({ companyId, invitationId }, { service }) => {
  const { workspace } = await loadWorkspace(service, companyId)
  const invitation = workspace?.invitations.find((item) => item.id === invitationId)
  if (!workspace || !invitation) return { result: NOT_FOUND, audit: null }
  if (invitationState(invitation) === "accepted" || invitationState(invitation) === "cancelled")
    return { result: { ok: false, message: "This invitation is no longer pending." }, audit: null }
  const outcome = await sendInvitationAs(service, workspace.owner_user_id, companyId, invitation.email, invitationId)
  refresh(companyId)
  const audit = { targetType: "workspace", targetId: companyId, summary: { invitationId, sent: outcome.ok } }
  return { result: outcome.ok ? { ok: true, message: "Invitation sent again." } : { ok: false, message: outcome.message }, audit: { ...audit, outcome: outcome.ok ? "ok" : "failed" } }
})

const memberInput = z.object({ companyId: z.uuid(), userId: z.uuid() })

/** Remove a member, never the owner. Their to-dos stay, unassigned. */
export const removeMemberAsAdmin = adminAction<typeof memberInput, WorkspaceActionResult>("workspace.member_remove", memberInput, async ({ companyId, userId }, { service }) => {
  const { workspace } = await loadWorkspace(service, companyId)
  if (!workspace) return { result: NOT_FOUND, audit: null }
  const problem = removeMemberProblem(workspace, userId)
  if (problem) return { result: { ok: false, message: problem }, audit: null }
  const ok = await removeMemberAs(service, workspace.owner_user_id, companyId, userId)
  const audit = { targetType: "workspace", targetId: companyId, summary: { removedUserId: userId } }
  if (!ok) return { result: FAILED, audit: { ...audit, outcome: "failed" as const } }
  refresh(companyId)
  revalidatePath(`/admin/people/${userId}`)
  return { result: { ok: true, message: "Member removed. Their other workspaces are unchanged." }, audit }
})
