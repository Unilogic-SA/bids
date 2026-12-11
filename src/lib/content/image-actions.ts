"use server"

import { z } from "zod"

import { adminAction } from "@/lib/admin/guard"

import { deleteImageDraft, saveImageDraft, type UploadImageResult } from "./image-drafts"
import { IMAGE_SRC, MAX_IMAGE_BYTES, MAX_IMAGE_HEIGHT, MAX_IMAGE_WIDTH } from "./media"

const uploadInput = z.object({
  guideSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80),
  fileName: z.string().max(200),
  alt: z.string().max(1000),
  width: z.number().int().min(1).max(MAX_IMAGE_WIDTH),
  height: z.number().int().min(1).max(MAX_IMAGE_HEIGHT),
  file: z.instanceof(Blob).refine((file) => file.size <= MAX_IMAGE_BYTES, "The image is over 900 KB even after shrinking. Try a smaller one.").refine((file) => file.type === "image/webp", "Only WebP images can be uploaded."),
})

/** Keeps an uploaded guide image as a draft; it is committed with the next publish. */
export const uploadGuideImage = adminAction<typeof uploadInput, UploadImageResult>("content.image_upload", uploadInput, async (input, { service, session }) =>
  saveImageDraft(service, session, { ...input, bytes: new Uint8Array(await input.file.arrayBuffer()) })
)

const deleteInput = z.object({ src: z.string().regex(IMAGE_SRC).max(160) })

/** Takes an image off the site with the next publish, unless a guide uses it. */
export const deleteGuideImage = adminAction<typeof deleteInput, { ok: true } | { ok: false; message: string }>("content.image_delete", deleteInput, async ({ src }, { service, session }) =>
  deleteImageDraft(service, session, src)
)
