import { COPY_KEYS, isCopyKey, type CopyKey } from "./copy-keys"
import { SITE_COPY_PATH, siteCopySchema } from "./copy-schema"
import type { ContentDraft, ContentKindHandler, DraftConflict } from "./publish-plan"

/**
 * A copy draft: the new text (null puts the default back) and the published
 * text it started from (null when that was the default). The base is per key,
 * so a change to another key in the same file is not a conflict.
 */
export type CopyDraftValue = { text: string | null; baseText: string | null }

export function isCopyDraftValue(value: unknown): value is CopyDraftValue {
  if (!value || typeof value !== "object") return false
  const { text, baseText } = value as Record<string, unknown>
  return (text === null || typeof text === "string") && (baseText === null || typeof baseText === "string")
}

export function serializeSiteCopy(values: Partial<Record<CopyKey, string>>) {
  const ordered: Partial<Record<CopyKey, string>> = {}
  for (const key of Object.keys(COPY_KEYS) as CopyKey[]) {
    const value = values[key]
    if (typeof value === "string") ordered[key] = value
  }
  return `${JSON.stringify(ordered, null, 2)}\n`
}

export const copyHandler: ContentKindHandler = {
  kind: "copy",
  paths: () => [SITE_COPY_PATH],
  build(drafts, main) {
    const file = main.get(SITE_COPY_PATH)
    const current = siteCopySchema.parse(file?.text ? JSON.parse(file.text) : {}) as Partial<Record<CopyKey, string>>
    const next: Partial<Record<CopyKey, string>> = { ...current }
    const conflicts: DraftConflict[] = []

    for (const draft of drafts) {
      if (!isCopyKey(draft.key)) throw new Error("A copy draft names a key that no longer exists")
      if (!isCopyDraftValue(draft.value)) throw new Error("A copy draft is malformed")
      const key = draft.key
      const onMain = current[key] ?? null
      const { text, baseText } = draft.value
      if (onMain !== baseText) {
        conflicts.push({ kind: "copy", key, path: SITE_COPY_PATH, mainText: onMain ?? COPY_KEYS[key].default, draftText: text ?? COPY_KEYS[key].default })
        continue
      }
      if (text === null || text === COPY_KEYS[key].default) delete next[key]
      else next[key] = text
    }

    if (conflicts.length > 0) return { changes: [], conflicts }
    siteCopySchema.parse(next)
    const content = serializeSiteCopy(next)
    if (file?.text === content) return { changes: [], conflicts }
    return { changes: [{ path: SITE_COPY_PATH, encoding: "utf-8", content }], conflicts }
  },
  describe(draft: ContentDraft) {
    if (!isCopyKey(draft.key)) return draft.key
    const definition = COPY_KEYS[draft.key]
    return `${definition.page} ${definition.label.replace(/ \(.*\)$/, "").toLowerCase()}`
  },
}
