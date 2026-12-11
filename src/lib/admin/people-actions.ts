"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { adminAction } from "@/lib/admin/guard"
import { loadPerson } from "./people"
import { displayNameInput, RESTORE_DURATION, suspendProblem, suspendReasonInput, SUSPEND_DURATION } from "./people-rules"

export type PersonActionResult = { ok: true } | { ok: false; message: string }

const NOT_FOUND = { ok: false as const, message: "That account could not be found." }
const FAILED = { ok: false as const, message: "That didn't work. Please try again." }

const renameInput = z.object({ userId: z.uuid(), displayName: displayNameInput })

/** Change the name OpenBid shows for an account. An empty name clears it. */
export const renamePerson = adminAction<typeof renameInput, PersonActionResult>("person.rename", renameInput, async ({ userId, displayName }, { service }) => {
  const { person } = await loadPerson(service, userId)
  if (!person) return { result: NOT_FOUND, audit: null }
  const next = displayName === "" ? null : displayName
  if (next === person.display_name) return { result: { ok: true }, audit: null }
  const { error } = await service.from("profiles").upsert({ user_id: userId, display_name: next }, { onConflict: "user_id" })
  const summary = { displayName: { before: person.display_name, after: next } }
  if (error) {
    console.error("person_rename_failed", { code: error.code })
    return { result: FAILED, audit: { targetType: "person", targetId: userId, outcome: "failed", summary } }
  }
  revalidatePath(`/admin/people/${userId}`)
  return { result: { ok: true }, audit: { targetType: "person", targetId: userId, summary } }
})

const suspendInput = z.object({ userId: z.uuid(), reason: suspendReasonInput })

/** Block an account from signing in. Never your own account or an admin's. */
export const suspendPerson = adminAction<typeof suspendInput, PersonActionResult>("person.suspend", suspendInput, async ({ userId, reason }, { service, session }) => {
  const { person } = await loadPerson(service, userId)
  if (!person) return { result: NOT_FOUND, audit: null }
  const problem = suspendProblem({ actorId: session.user.id, targetId: userId, targetIsAdmin: person.is_admin })
  if (problem) return { result: { ok: false, message: problem }, audit: null }
  const { error } = await service.auth.admin.updateUserById(userId, { ban_duration: SUSPEND_DURATION })
  if (error) {
    console.error("person_suspend_failed", { status: error.status })
    return { result: FAILED, audit: { targetType: "person", targetId: userId, outcome: "failed", summary: { reason } } }
  }
  revalidatePath(`/admin/people/${userId}`)
  revalidatePath("/admin/people")
  return { result: { ok: true }, audit: { targetType: "person", targetId: userId, summary: { reason } } }
})

const restoreInput = z.object({ userId: z.uuid() })

/** Let a suspended account sign in again. */
export const restorePerson = adminAction<typeof restoreInput, PersonActionResult>("person.restore", restoreInput, async ({ userId }, { service }) => {
  const { person } = await loadPerson(service, userId)
  if (!person) return { result: NOT_FOUND, audit: null }
  const { error } = await service.auth.admin.updateUserById(userId, { ban_duration: RESTORE_DURATION })
  if (error) {
    console.error("person_restore_failed", { status: error.status })
    return { result: FAILED, audit: { targetType: "person", targetId: userId, outcome: "failed", summary: {} } }
  }
  revalidatePath(`/admin/people/${userId}`)
  revalidatePath("/admin/people")
  return { result: { ok: true }, audit: { targetType: "person", targetId: userId, summary: {} } }
})
