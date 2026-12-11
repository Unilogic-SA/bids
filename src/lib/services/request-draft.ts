import type { ServiceRequestField } from "./request"

/**
 * What a signed-out visitor typed before the email gate, kept in this tab's
 * sessionStorage so it survives the full-page redirect of a Google sign-in or a
 * magic link opened in the same tab. sessionStorage is per tab and cleared when
 * the tab closes; the draft is also dropped once sent or after an hour.
 * Nothing here goes to localStorage, the server or analytics.
 */
export type ServiceDraftValues = Record<ServiceRequestField, string>

type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">

const KEY = "openbid:service-request-draft"
const MAX_AGE_MS = 60 * 60 * 1000
const FIELDS: ServiceRequestField[] = ["name", "phone", "company", "note"]

export function storeServiceDraft(storage: DraftStorage | null, slug: string, values: ServiceDraftValues, now = Date.now()) {
  try {
    storage?.setItem(KEY, JSON.stringify({ slug, values, savedAt: now }))
  } catch {
    // Storage can be full or blocked; the in-memory draft still works in this tab.
  }
}

export function readServiceDraft(storage: DraftStorage | null, slug: string, now = Date.now()): ServiceDraftValues | null {
  try {
    const raw = storage?.getItem(KEY)
    if (!raw) return null
    const stored = JSON.parse(raw) as { slug?: unknown; values?: Record<string, unknown>; savedAt?: unknown }
    if (typeof stored.savedAt !== "number" || now - stored.savedAt > MAX_AGE_MS || stored.savedAt > now + 60_000) {
      storage?.removeItem(KEY)
      return null
    }
    if (stored.slug !== slug || !stored.values || typeof stored.values !== "object") return null
    const values = {} as ServiceDraftValues
    for (const field of FIELDS) {
      const value = stored.values[field]
      values[field] = typeof value === "string" ? value.slice(0, 2000) : ""
    }
    return values
  } catch {
    return null
  }
}

export function clearServiceDraft(storage: DraftStorage | null) {
  try {
    storage?.removeItem(KEY)
  } catch {
    // Nothing to clear.
  }
}

export function browserDraftStorage(): DraftStorage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage
  } catch {
    return null
  }
}
