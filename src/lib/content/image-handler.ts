import { IMAGE_SRC, imageRepoPath, MEDIA_PATH, mediaEntrySchema, mediaSchema, serializeMedia, type MediaEntry } from "./media"
import type { ContentDraft, ContentKindHandler, DraftConflict, FileChange } from "./publish-plan"

/**
 * An image draft, keyed by its address without /media/. An upload carries the
 * WebP bytes as base64 until publish; a delete names the image to remove.
 */
export type ImageDraftValue = { entry: MediaEntry; data: string } | { entry: MediaEntry; delete: true }

export function parseImageDraftValue(value: unknown): ImageDraftValue | null {
  if (!value || typeof value !== "object") return null
  const record = value as Record<string, unknown>
  const entry = mediaEntrySchema.safeParse(record.entry)
  if (!entry.success) return null
  if (record.delete === true) return { entry: entry.data, delete: true }
  if (typeof record.data === "string" && /^[A-Za-z0-9+/]+=*$/.test(record.data)) return { entry: entry.data, data: record.data }
  return null
}

export function imageDraftKey(src: string) {
  if (!IMAGE_SRC.test(src)) throw new Error("Not an image path")
  return src.slice("/media/".length, -".webp".length)
}

export function imageSrcFromKey(key: string) {
  return `/media/${key}.webp`
}

/** Images publish as WebP files in public/media/ plus their entries in content/media.json. */
export const imageHandler: ContentKindHandler = {
  kind: "image",
  paths: (drafts) => [MEDIA_PATH, ...drafts.map((draft) => imageRepoPath(imageSrcFromKey(draft.key)))],
  build(drafts, main) {
    const mediaFile = main.get(MEDIA_PATH)
    const media = mediaSchema.parse(mediaFile?.text ? JSON.parse(mediaFile.text) : { images: [] })
    const images = new Map(media.images.map((image) => [image.src, image]))
    const changes: FileChange[] = []
    const conflicts: DraftConflict[] = []

    for (const draft of drafts) {
      const value = parseImageDraftValue(draft.value)
      if (!value) throw new Error("An image draft is malformed")
      const src = imageSrcFromKey(draft.key)
      if (value.entry.src !== src) throw new Error("An image draft's address doesn't match its key")
      const path = imageRepoPath(src)
      const onMain = main.get(path)?.sha ?? null
      if ("delete" in value) {
        if (onMain) changes.push({ path, delete: true })
        images.delete(src)
        continue
      }
      if (onMain) {
        conflicts.push({ kind: "image", key: draft.key, path, mainText: "An image with this name is already on the site.", draftText: "A new upload with the same name." })
        continue
      }
      changes.push({ path, encoding: "base64", content: value.data })
      images.set(src, value.entry)
    }

    if (conflicts.length > 0) return { changes: [], conflicts }
    const content = serializeMedia(mediaSchema.parse({ images: [...images.values()] }))
    if (content !== mediaFile?.text) changes.push({ path: MEDIA_PATH, encoding: "utf-8", content })
    return { changes, conflicts }
  },
  describe(draft: ContentDraft) {
    const value = parseImageDraftValue(draft.value)
    const name = draft.key.split("/").at(-1) ?? draft.key
    return value && "delete" in value ? `remove ${name}` : name
  },
}
