import "server-only"

import type { AdminSession } from "@/lib/admin/auth"
import type { AdminAuditEntry, ServiceClient } from "@/lib/admin/guard"
import { SERVICES } from "@/lib/services/catalogue"
import { FOOTER_GUIDES } from "@/lib/tenders/guides"

import { guideFromForm, slugProblem, type GuideForm } from "./guide-form"
import { johannesburgDate, parseGuideDraftValue, sameGuide, type GuideDraftValue } from "./guide-handler"
import type { Guide } from "./guide-schema"
import { GUIDES } from "./guides"
import { loadImageDrafts, usableImageSrcs } from "./image-drafts"

export type GuideDraftState = { value: GuideDraftValue; publishing: boolean; updatedAt: string }

export type GuideStatus = "live" | "changed" | "new" | "removing"
export type GuideRow = { slug: string; title: string; status: GuideStatus; publishing: boolean; updatedAt: string }

export async function loadGuideDrafts(service: ServiceClient): Promise<{ drafts: Map<string, GuideDraftState>; failed: boolean }> {
  const { data, error } = await service.from("content_drafts").select("key, value, publish_id, updated_at").eq("kind", "guide")
  if (error) return { drafts: new Map(), failed: true }
  const drafts = new Map<string, GuideDraftState>()
  for (const row of data ?? []) {
    const value = parseGuideDraftValue(row.value)
    if (value) drafts.set(row.key, { value, publishing: row.publish_id !== null, updatedAt: row.updated_at })
  }
  return { drafts, failed: false }
}

/** Live guides in their published order, then guides that exist only as drafts. */
export function guideRows(live: readonly Guide[], drafts: ReadonlyMap<string, GuideDraftState>): GuideRow[] {
  const rows: GuideRow[] = live.map((guide) => {
    const draft = drafts.get(guide.slug)
    const status: GuideStatus = !draft ? "live" : draft.value.guide ? "changed" : "removing"
    return { slug: guide.slug, title: draft?.value.guide?.title ?? guide.title, status, publishing: draft?.publishing ?? false, updatedAt: draft?.updatedAt ?? guide.updated }
  })
  for (const [slug, draft] of drafts) {
    if (live.some((guide) => guide.slug === slug) || !draft.value.guide) continue
    rows.push({ slug, title: draft.value.guide.title, status: "new", publishing: draft.publishing, updatedAt: draft.updatedAt })
  }
  return rows
}

export type GuideEditState = { guide: Guide; isLive: boolean; draft: GuideDraftState | null }

export function guideForEdit(slug: string, drafts: ReadonlyMap<string, GuideDraftState>): GuideEditState | null {
  const live = GUIDES.find((guide) => guide.slug === slug) ?? null
  const draft = drafts.get(slug) ?? null
  const guide = draft?.value.guide ?? live
  if (!guide) return null
  return { guide, isLive: live !== null, draft }
}

export type SaveGuideResult = { ok: true; slug: string; changed: boolean } | { ok: false; message: string; problems?: Record<string, string> }
type Outcome<R> = Promise<{ result: R; audit: AdminAuditEntry | null }>

/** Saves a guide as a draft. A live guide keeps its slug; a draft-only guide may change it. */
export async function saveGuideDraft(
  service: ServiceClient,
  session: Pick<AdminSession, "user">,
  input: { originalSlug: string | null; form: GuideForm }
): Outcome<SaveGuideResult> {
  const { drafts } = await loadGuideDraftsOrThrow(service)
  const original = input.originalSlug
  const live = original ? (GUIDES.find((guide) => guide.slug === original) ?? null) : null
  const originalDraft = original ? drafts.get(original) : undefined
  if (original && !live && !originalDraft) return refuse("That guide no longer exists. Refresh the list.")
  if (originalDraft?.publishing) return refuse("This guide is being published. You can change it again once it's live.")

  const base = live ?? null
  const today = johannesburgDate(new Date())
  const images = await loadImageDrafts(service)
  if (images.failed) throw new Error("read image drafts failed")
  const known = {
    images: usableImageSrcs(images.drafts),
    guides: new Set([...GUIDES.map((guide) => guide.slug), ...[...drafts].filter(([, draft]) => draft.value.guide).map(([slug]) => slug)]),
    services: new Set(SERVICES.map((service) => service.slug)),
  }
  const parsed = guideFromForm(input.form, { published: base?.published ?? today, updated: base?.updated ?? today }, known)
  if (!parsed.ok) return { result: { ok: false, message: "Some fields need a fix before this can be saved.", problems: parsed.problems }, audit: null }
  const guide = parsed.guide

  const addressProblem = slugProblem({ originalSlug: original, slug: guide.slug, live: new Set(GUIDES.map((item) => item.slug)), drafts: new Set(drafts.keys()) })
  if (addressProblem) return { result: { ok: false, message: "The address needs a fix.", problems: { slug: addressProblem } }, audit: null }

  const previous = originalDraft?.value.guide ?? live
  if (previous && sameGuide(previous, guide) && guide.slug === original) return { result: { ok: true, slug: guide.slug, changed: false }, audit: null }

  if (live && sameGuide(live, guide)) {
    await service.from("content_drafts").delete().eq("kind", "guide").eq("key", guide.slug).is("publish_id", null)
  } else {
    if (original && original !== guide.slug) await service.from("content_drafts").delete().eq("kind", "guide").eq("key", original).is("publish_id", null)
    const value: GuideDraftValue = { guide, base }
    const { error } = await service
      .from("content_drafts")
      .upsert({ kind: "guide", key: guide.slug, value, base_sha: null, updated_at: new Date().toISOString(), updated_by: session.user.id }, { onConflict: "kind,key" })
    if (error) throw new Error("save guide draft failed")
  }
  await service.from("content_draft_revisions").insert({ kind: "guide", key: guide.slug, value: { guide }, saved_by: session.user.id })

  return {
    result: { ok: true, slug: guide.slug, changed: true },
    audit: { targetType: "content_guide", targetId: guide.slug, summary: { fields: changedFields(previous, guide), ...(original && original !== guide.slug ? { renamedFrom: original } : {}), new: !live } },
  }
}

/**
 * Asks for a live guide to come off the site with the next publish. Refused
 * while another guide links to it or the footer does, since the build would
 * fail with a broken link.
 */
export async function unpublishGuideDraft(service: ServiceClient, session: Pick<AdminSession, "user">, slug: string): Outcome<{ ok: true } | { ok: false; message: string }> {
  const { drafts } = await loadGuideDraftsOrThrow(service)
  const live = GUIDES.find((guide) => guide.slug === slug)
  if (!live) return refuse("Only a live guide can be taken off the site. Discard a draft instead.")
  if (drafts.get(slug)?.publishing) return refuse("This guide is being published. Try again once it's live.")
  if (FOOTER_GUIDES.some(([footer]) => footer === slug)) return refuse("The site footer links to this guide, so it needs a code change before it can come off.")
  const linking = GUIDES.filter((guide) => guide.slug !== slug)
    .map((guide) => drafts.get(guide.slug)?.value ?? { guide, base: guide })
    .filter((value) => value.guide?.related.includes(slug))
    .map((value) => value.guide?.title)
  if (linking.length > 0) return refuse(`Remove it from the related guides of ${linking.join(", ")} first.`)

  const value: GuideDraftValue = { guide: null, base: live }
  const { error } = await service
    .from("content_drafts")
    .upsert({ kind: "guide", key: slug, value, base_sha: null, updated_at: new Date().toISOString(), updated_by: session.user.id }, { onConflict: "kind,key" })
  if (error) throw new Error("save guide draft failed")
  await service.from("content_draft_revisions").insert({ kind: "guide", key: slug, value: { guide: null }, saved_by: session.user.id })
  return { result: { ok: true }, audit: { targetType: "content_guide", targetId: slug, summary: { unpublish: true } } }
}

/** Throws away a guide's saved changes; a live guide stays as it is. */
export async function discardGuideDraftRow(service: ServiceClient, slug: string): Outcome<{ ok: true } | { ok: false; message: string }> {
  const { drafts } = await loadGuideDraftsOrThrow(service)
  const draft = drafts.get(slug)
  if (!draft) return { result: { ok: true }, audit: null }
  if (draft.publishing) return refuse("This guide is being published, so its changes can't be discarded now.")
  const { error } = await service.from("content_drafts").delete().eq("kind", "guide").eq("key", slug).is("publish_id", null)
  if (error) throw new Error("discard guide draft failed")
  return { result: { ok: true }, audit: { targetType: "content_guide", targetId: slug, summary: { discarded: true, new: !draft.value.base } } }
}

async function loadGuideDraftsOrThrow(service: ServiceClient) {
  const loaded = await loadGuideDrafts(service)
  if (loaded.failed) throw new Error("read guide drafts failed")
  return loaded
}

function refuse(message: string) {
  return Promise.resolve({ result: { ok: false as const, message }, audit: null })
}

/** Which top-level fields changed, for the log. Never the text itself. */
export function changedFields(before: Guide | null, after: Guide): string[] {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after)]) as Set<keyof Guide>
  return [...keys].filter((key) => JSON.stringify(before?.[key]) !== JSON.stringify(after[key])).sort()
}
