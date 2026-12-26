import { findService, servicePath } from "../services/catalogue"
import { getSafePublicNextPath } from "./redirects"

/**
 * What a signed-out visitor was doing when the email gate opened. It is kept
 * (briefly) in localStorage so the action still completes when sign-in finishes
 * in another tab (the emailed link) or after a Google round trip.
 */
export type EmailGateIntent =
  /** With `document`, that form opens to be filled in once the tender is saved. */
  | { kind: "save"; ocid: string; document?: string }
  | { kind: "sign-in"; next: string }
  /** Requesting a service: only the slug is stored. What the visitor typed stays in memory. */
  | { kind: "service"; slug: string }
export type StoredEmailGateIntent = EmailGateIntent & { at: number }

export const EMAIL_GATE_INTENT_KEY = "openbids:email-gate-intent:v1"
/** Matches the hosted email-code lifetime closely enough; older intents are stale. */
export const EMAIL_GATE_INTENT_TTL = 60 * 60_000
const OCID = /^[A-Za-z0-9_-]{1,200}$/
const DOCUMENT = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

type IntentStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">

export function intentNext(intent: EmailGateIntent) {
  if (intent.kind === "sign-in") return getSafePublicNextPath(intent.next)
  if (intent.kind === "service") return servicePath(intent.slug)
  return `/tenders/${intent.ocid}`
}

export function parseEmailGateIntent(value: unknown, now = Date.now()): StoredEmailGateIntent | null {
  if (!value || typeof value !== "object") return null
  const candidate = value as Record<string, unknown>
  if (typeof candidate.at !== "number" || candidate.at > now + 60_000 || now - candidate.at > EMAIL_GATE_INTENT_TTL) return null
  if (candidate.kind === "save" && typeof candidate.ocid === "string" && OCID.test(candidate.ocid))
    return {
      kind: candidate.kind,
      ocid: candidate.ocid,
      ...(typeof candidate.document === "string" && DOCUMENT.test(candidate.document) ? { document: candidate.document } : {}),
      at: candidate.at
    }
  if (candidate.kind === "sign-in" && typeof candidate.next === "string")
    return { kind: "sign-in", next: getSafePublicNextPath(candidate.next), at: candidate.at }
  if (candidate.kind === "service" && typeof candidate.slug === "string" && findService(candidate.slug))
    return { kind: "service", slug: candidate.slug, at: candidate.at }
  return null
}

export function storeEmailGateIntent(storage: IntentStorage | null, intent: EmailGateIntent, now = Date.now()) {
  try { storage?.setItem(EMAIL_GATE_INTENT_KEY, JSON.stringify({ ...intent, at: now })) } catch { /* Storage blocked: the open dialog still completes the action. */ }
}

export function clearEmailGateIntent(storage: IntentStorage | null) {
  try { storage?.removeItem(EMAIL_GATE_INTENT_KEY) } catch { /* Nothing to clear. */ }
}

/** Read and remove in one step so two tabs do not both replay the same action. */
export function claimEmailGateIntent(storage: IntentStorage | null, now = Date.now()) {
  try {
    const raw = storage?.getItem(EMAIL_GATE_INTENT_KEY)
    if (!raw) return null
    storage!.removeItem(EMAIL_GATE_INTENT_KEY)
    return parseEmailGateIntent(JSON.parse(raw), now)
  } catch { return null }
}
