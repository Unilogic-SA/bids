import { z } from "zod"

/** Pure rules for the Workspaces pages, shared by the pages, actions and tests. */

export const WORKSPACES_PAGE_SIZE = 50

const timestamp = z.string().nullable()

export const workspaceListRowSchema = z.object({
  id: z.uuid(),
  name: z.string().nullable(),
  owner_user_id: z.uuid(),
  owner_email: z.string().nullable(),
  created_at: z.string(),
  member_count: z.number(),
  bid_count: z.number(),
  quotes_enabled: z.boolean(),
  failed_invitation_count: z.number(),
  total_count: z.union([z.number(), z.string()]).transform(Number),
})
export type WorkspaceListRow = z.infer<typeof workspaceListRowSchema>

const invitationSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  created_at: z.string(),
  expires_at: z.string(),
  accepted_at: timestamp,
  revoked_at: timestamp,
  last_send_attempt_at: z.string(),
  send_status: z.enum(["sending", "sent", "failed", "unknown"]),
  send_error_code: z.string().nullable(),
})
export type AdminInvitation = z.infer<typeof invitationSchema>

export const workspaceSchema = z.object({
  id: z.uuid(),
  name: z.string().nullable(),
  created_at: z.string(),
  quotes_enabled: z.boolean(),
  owner_user_id: z.uuid(),
  members: z.array(z.object({ user_id: z.uuid(), email: z.string().nullable(), display_name: z.string().nullable(), role: z.enum(["owner", "member"]), joined_at: z.string() })),
  invitations: z.array(invitationSchema),
  counts: z.object({
    bids_active: z.number(),
    bids_archived: z.number(),
    bids_submitted: z.number(),
    todos_open: z.number(),
    todos_done: z.number(),
    quotes: z.number(),
    quotes_sent: z.number(),
  }),
  events: z.array(z.object({ kind: z.string(), detected_at: z.string() })),
})
export type AdminWorkspace = z.infer<typeof workspaceSchema>

export type InvitationState = "accepted" | "cancelled" | "expired" | "pending"

export function invitationState(invitation: Pick<AdminInvitation, "accepted_at" | "revoked_at" | "expires_at">, now = new Date()): InvitationState {
  if (invitation.accepted_at) return "accepted"
  if (invitation.revoked_at) return "cancelled"
  if (new Date(invitation.expires_at).getTime() <= now.getTime()) return "expired"
  return "pending"
}

const SEND_ERRORS: Record<string, string> = {
  transport: "couldn't reach the email service",
  timeout: "the email service took too long",
  rejected: "the email service refused it",
  rate_limit: "too many emails at once",
  provider: "the email service had a problem",
  configuration: "email isn't set up on this site",
  status_update: "the send couldn't be recorded",
}

/** Plain words for how an invitation email went, with the error code kept for lookups. */
export function sendStatusLabel(invitation: Pick<AdminInvitation, "send_status" | "send_error_code">) {
  switch (invitation.send_status) {
    case "sent":
      return "Sent"
    case "sending":
      return "Sending"
    case "unknown":
      return "Not confirmed"
    case "failed": {
      const code = invitation.send_error_code
      return code ? `Didn't send: ${SEND_ERRORS[code] ?? "unknown error"} (${code})` : "Didn't send"
    }
  }
}

const EVENT_LABELS: Record<string, string> = {
  deadline: "Closing date changed",
  cancelled: "Tender cancelled",
  todo_due: "To-do due",
  briefing: "Briefing reminder",
}

export function eventLabel(kind: string) {
  return EVENT_LABELS[kind] ?? kind.replaceAll("_", " ")
}

/** Why admin can't remove this member, or null when it can. */
export function removeMemberProblem(workspace: Pick<AdminWorkspace, "owner_user_id" | "members">, userId: string) {
  if (userId === workspace.owner_user_id) return "The owner can't be removed."
  if (!workspace.members.some((member) => member.user_id === userId)) return "That person isn't in this workspace."
  return null
}
