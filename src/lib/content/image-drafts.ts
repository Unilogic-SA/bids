import "server-only"

import type { AdminSession } from "@/lib/admin/auth"
import type { AdminAuditEntry, ServiceClient } from "@/lib/admin/guard"

import { bytesToBase64 } from "./github-app"
import { loadGuideDrafts } from "./guide-drafts"
import { GUIDES } from "./guides"
import { imageDraftKey, imageSrcFromKey, parseImageDraftValue, type ImageDraftValue } from "./image-handler"
import { guidesUsingImage, imageAltSchema, imageNameFrom, imageProblem, uniqueImageSrc, type MediaEntry } from "./media"
import { PUBLISHED_IMAGES } from "./published-media"

export type ImageRow = { entry: MediaEntry; status: "live" | "new" | "removing"; publishing: boolean; preview: string }

type Outcome<R> = Promise<{ result: R; audit: AdminAuditEntry | null }>

export async function loadImageDrafts(service: ServiceClient, withData = false) {
  const { data, error } = await service
    .from("content_drafts")
    .select(withData ? "key, value, publish_id, updated_at" : "key, value->entry, value->delete, publish_id, updated_at")
    .eq("kind", "image")
  if (error) return { drafts: new Map<string, { value: ImageDraftValue | null; entry: MediaEntry; deleting: boolean; publishing: boolean }>(), failed: true }
  const drafts = new Map<string, { value: ImageDraftValue | null; entry: MediaEntry; deleting: boolean; publishing: boolean }>()
  for (const row of (data ?? []) as unknown as Array<Record<string, unknown>>) {
    const value = withData ? parseImageDraftValue(row.value) : parseImageDraftValue({ entry: row.entry, ...(row.delete === true ? { delete: true } : { data: "AA==" }) })
    if (!value) continue
    drafts.set(imageSrcFromKey(String(row.key)), { value: withData ? value : null, entry: value.entry, deleting: "delete" in value, publishing: row.publish_id !== null })
  }
  return { drafts, failed: false }
}

/** Published images, then uploads not yet published. Drafts show from their bytes. */
export function imageRows(drafts: Awaited<ReturnType<typeof loadImageDrafts>>["drafts"]): ImageRow[] {
  const rows: ImageRow[] = PUBLISHED_IMAGES.map((entry) => {
    const draft = drafts.get(entry.src)
    return { entry, status: draft?.deleting ? "removing" : "live", publishing: draft?.publishing ?? false, preview: entry.src }
  })
  for (const [src, draft] of drafts) {
    if (draft.deleting || PUBLISHED_IMAGES.some((entry) => entry.src === src)) continue
    const data = draft.value && "data" in draft.value ? draft.value.data : null
    rows.push({ entry: draft.entry, status: "new", publishing: draft.publishing, preview: data ? `data:image/webp;base64,${data}` : "" })
  }
  return rows
}

/** Every image address a guide may use: published ones not being removed, and uploads. */
export function usableImageSrcs(drafts: Awaited<ReturnType<typeof loadImageDrafts>>["drafts"]) {
  const srcs = new Set(PUBLISHED_IMAGES.map((entry) => entry.src))
  for (const [src, draft] of drafts) {
    if (draft.deleting) srcs.delete(src)
    else srcs.add(src)
  }
  return srcs
}

export type UploadImageResult = { ok: true; image: MediaEntry } | { ok: false; message: string }

/** Keeps an uploaded WebP image as a draft until the next publish. */
export async function saveImageDraft(
  service: ServiceClient,
  session: Pick<AdminSession, "user">,
  input: { guideSlug: string; fileName: string; alt: string; width: number; height: number; bytes: Uint8Array }
): Outcome<UploadImageResult> {
  const alt = imageAltSchema.safeParse(input.alt)
  if (!alt.success) return refuse(alt.error.issues[0]?.message ?? "Add a description.")
  const problem = imageProblem(input.bytes, input)
  if (problem) return refuse(problem)

  const { drafts, failed } = await loadImageDrafts(service)
  if (failed) throw new Error("read image drafts failed")
  const src = uniqueImageSrc(input.guideSlug, imageNameFrom(input.fileName), new Set([...PUBLISHED_IMAGES.map((entry) => entry.src), ...drafts.keys()]))
  const entry: MediaEntry = { src, alt: alt.data, width: input.width, height: input.height }
  const value: ImageDraftValue = { entry, data: bytesToBase64(input.bytes) }
  const { error } = await service
    .from("content_drafts")
    .insert({ kind: "image", key: imageDraftKey(src), value, base_sha: null, updated_at: new Date().toISOString(), updated_by: session.user.id })
  if (error) throw new Error("save image draft failed")
  await service.from("content_draft_revisions").insert({ kind: "image", key: imageDraftKey(src), value: { entry }, saved_by: session.user.id })
  return { result: { ok: true, image: entry }, audit: { targetType: "content_image", targetId: src, summary: { bytes: input.bytes.length, width: input.width, height: input.height } } }
}

/**
 * Removes an image: an upload not yet published is simply dropped; a published
 * one comes off with the next publish. Refused while a guide, live or draft,
 * still shows it.
 */
export async function deleteImageDraft(service: ServiceClient, session: Pick<AdminSession, "user">, src: string): Outcome<{ ok: true } | { ok: false; message: string }> {
  const [{ drafts, failed }, guideDrafts] = await Promise.all([loadImageDrafts(service), loadGuideDrafts(service)])
  if (failed || guideDrafts.failed) throw new Error("read drafts failed")
  const draft = drafts.get(src)
  if (draft?.publishing) return refuse("This image is being published. Try again once it's live.")
  const guides = [
    ...GUIDES.map((guide) => guideDrafts.drafts.get(guide.slug)?.value.guide ?? guide),
    ...[...guideDrafts.drafts.values()].flatMap((value) => (value.value.guide && !GUIDES.some((guide) => guide.slug === value.value.guide?.slug) ? [value.value.guide] : [])),
  ]
  const using = guidesUsingImage(src, guides)
  if (using.length > 0) return refuse(`Remove it from ${using.map((guide) => guide.title).join(", ")} first.`)

  const live = PUBLISHED_IMAGES.find((entry) => entry.src === src)
  const key = imageDraftKey(src)
  if (!live) {
    if (!draft) return { result: { ok: true }, audit: null }
    const { error } = await service.from("content_drafts").delete().eq("kind", "image").eq("key", key).is("publish_id", null)
    if (error) throw new Error("delete image draft failed")
    return { result: { ok: true }, audit: { targetType: "content_image", targetId: src, summary: { discarded: true } } }
  }
  const value: ImageDraftValue = { entry: live, delete: true }
  const { error } = await service
    .from("content_drafts")
    .upsert({ kind: "image", key, value, base_sha: null, updated_at: new Date().toISOString(), updated_by: session.user.id }, { onConflict: "kind,key" })
  if (error) throw new Error("save image draft failed")
  return { result: { ok: true }, audit: { targetType: "content_image", targetId: src, summary: { remove: true } } }
}

function refuse(message: string) {
  return Promise.resolve({ result: { ok: false as const, message }, audit: null })
}

/** Unpublished uploads among these addresses, as data URLs for the editor and preview. */
export async function draftImageUrls(service: ServiceClient, srcs: readonly string[]): Promise<Record<string, string>> {
  const unpublished = [...new Set(srcs)].filter((src) => !PUBLISHED_IMAGES.some((entry) => entry.src === src))
  if (unpublished.length === 0) return {}
  const { data } = await service.from("content_drafts").select("key, value->data").eq("kind", "image").in("key", unpublished.map(imageDraftKey))
  const urls: Record<string, string> = {}
  for (const row of (data ?? []) as unknown as Array<{ key: string; data: unknown }>)
    if (typeof row.data === "string" && /^[A-Za-z0-9+/]+=*$/.test(row.data)) urls[imageSrcFromKey(row.key)] = `data:image/webp;base64,${row.data}`
  return urls
}
