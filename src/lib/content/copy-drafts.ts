import "server-only"

import type { AdminSession } from "@/lib/admin/auth"
import type { AdminAuditEntry, ServiceClient } from "@/lib/admin/guard"

import { publishedCopy } from "./copy"
import { isCopyDraftValue, type CopyDraftValue } from "./copy-handler"
import { COPY_KEYS, copyTextProblem, isCopyKey, normalizeCopyText, type CopyKey } from "./copy-keys"

export type CopyDraftState = { text: string | null; publishing: boolean; updatedAt: string }

export async function loadCopyDrafts(service: ServiceClient): Promise<{ drafts: Partial<Record<CopyKey, CopyDraftState>>; failed: boolean }> {
  const { data, error } = await service.from("content_drafts").select("key, value, publish_id, updated_at").eq("kind", "copy")
  if (error) return { drafts: {}, failed: true }
  const drafts: Partial<Record<CopyKey, CopyDraftState>> = {}
  for (const row of data ?? []) {
    if (!isCopyKey(row.key) || !isCopyDraftValue(row.value)) continue
    drafts[row.key] = { text: row.value.text, publishing: row.publish_id !== null, updatedAt: row.updated_at }
  }
  return { drafts, failed: false }
}

export type SaveCopyResult = { ok: true; saved: number } | { ok: false; message: string; problems?: Partial<Record<CopyKey, string>> }

/**
 * Saves copy drafts. null, or the default text, means "back to the default".
 * A value equal to what is live removes its draft. Every save keeps a revision.
 */
export async function saveCopyDrafts(
  service: ServiceClient,
  session: Pick<AdminSession, "user">,
  values: Record<string, string | null>
): Promise<{ result: SaveCopyResult; audit: AdminAuditEntry | null }> {
  const live = publishedCopy()
  const problems: Partial<Record<CopyKey, string>> = {}
  const wanted: Array<{ key: CopyKey; text: string | null }> = []

  for (const [key, raw] of Object.entries(values)) {
    if (!isCopyKey(key)) return { result: { ok: false, message: "That text can't be edited here." }, audit: null }
    const normalized = raw === null ? null : normalizeCopyText(raw)
    const text = normalized === null || normalized === COPY_KEYS[key].default ? null : normalized
    if (text !== null) {
      const problem = copyTextProblem(key, text)
      if (problem) problems[key] = problem
    }
    wanted.push({ key, text })
  }
  if (Object.keys(problems).length > 0) return { result: { ok: false, message: "Some text can't be saved yet.", problems }, audit: null }
  if (wanted.length === 0) return { result: { ok: true, saved: 0 }, audit: null }

  const { data: existingRows, error } = await service
    .from("content_drafts")
    .select("key, value, publish_id")
    .eq("kind", "copy")
    .in("key", wanted.map((entry) => entry.key))
  if (error) throw new Error("read copy drafts failed")
  const existing = new Map((existingRows ?? []).map((row) => [row.key as string, row]))

  const publishing = wanted.filter((entry) => existing.get(entry.key)?.publish_id)
  if (publishing.length > 0) {
    return { result: { ok: false, message: "Some of this text is being published. You can change it again once it's live." }, audit: null }
  }

  const now = new Date().toISOString()
  const changes: Record<string, { before: string; after: string }> = {}
  let saved = 0
  for (const { key, text } of wanted) {
    const liveText = live[key] ?? null
    const previous = existing.get(key)
    const previousValue = previous && isCopyDraftValue(previous.value) ? (previous.value as CopyDraftValue) : null
    const current = previousValue ? previousValue.text : liveText
    if (current === text) continue

    if (text === liveText) {
      // Back to what is live: nothing left to publish for this key.
      await service.from("content_drafts").delete().eq("kind", "copy").eq("key", key).is("publish_id", null)
    } else {
      const value: CopyDraftValue = { text, baseText: previousValue ? previousValue.baseText : liveText }
      const { error: upsertError } = await service
        .from("content_drafts")
        .upsert({ kind: "copy", key, value, base_sha: null, updated_at: now, updated_by: session.user.id }, { onConflict: "kind,key" })
      if (upsertError) throw new Error("save copy draft failed")
    }
    await service.from("content_draft_revisions").insert({ kind: "copy", key, value: { text }, saved_by: session.user.id })
    changes[key] = { before: clip(current ?? COPY_KEYS[key].default), after: clip(text ?? COPY_KEYS[key].default) }
    saved++
  }

  return {
    result: { ok: true, saved },
    audit: saved > 0 ? { targetType: "content_copy", targetId: Object.keys(changes).length === 1 ? Object.keys(changes)[0] : null, summary: changes } : null,
  }
}

function clip(text: string) {
  return text.length > 200 ? `${text.slice(0, 199)}…` : text
}
