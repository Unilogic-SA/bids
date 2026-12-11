"use server"

import { z } from "zod"

import { adminAction } from "@/lib/admin/guard"

import { discardGuideDraftRow, saveGuideDraft, unpublishGuideDraft, type SaveGuideResult } from "./guide-drafts"
import { guideFormSchema } from "./guide-form"

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80)

const saveInput = z.object({ originalSlug: slug.nullable(), form: guideFormSchema })

/** Saves a guide as a draft; Publish puts it live. */
export const saveGuide = adminAction<typeof saveInput, SaveGuideResult>("content.guide_save", saveInput, async (input, { service, session }) =>
  saveGuideDraft(service, session, input)
)

const slugInput = z.object({ slug })

/** Marks a live guide to come off the site with the next publish. */
export const unpublishGuide = adminAction<typeof slugInput, { ok: true } | { ok: false; message: string }>(
  "content.guide_unpublish",
  slugInput,
  async ({ slug }, { service, session }) => unpublishGuideDraft(service, session, slug)
)

/** Throws away a guide's saved changes. */
export const discardGuideDraft = adminAction<typeof slugInput, { ok: true } | { ok: false; message: string }>(
  "content.guide_discard",
  slugInput,
  async ({ slug }, { service }) => discardGuideDraftRow(service, slug)
)
