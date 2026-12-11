"use server"

import { z } from "zod"

import { adminAction } from "@/lib/admin/guard"

import { saveCopyDrafts, type SaveCopyResult } from "./copy-drafts"

const input = z.object({ values: z.record(z.string().max(80), z.string().max(2000).nullable()) })

/** Saves edited site copy as drafts; Publish puts them live. */
export const saveCopy = adminAction<typeof input, SaveCopyResult>("content.copy_save", input, async ({ values }, { service, session }) =>
  saveCopyDrafts(service, session, values)
)
