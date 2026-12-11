import { z } from "zod"

/** content/media.json lists every published image with its alt text and size. */
export const MEDIA_PATH = "content/media.json"
/** What the browser may send: already shrunk to WebP, under the 1 MB server action limit. */
export const MAX_IMAGE_BYTES = 900 * 1024
export const MAX_IMAGE_WIDTH = 1600
export const MAX_IMAGE_HEIGHT = 4000

/** Site address of a guide image, like /media/guides/csd-registration/portal.webp. */
export const IMAGE_SRC = /^\/media\/guides\/([a-z0-9]+(?:-[a-z0-9]+)*)\/([a-z0-9]+(?:-[a-z0-9]+)*)\.webp$/

export const imageSrcSchema = z.string().max(160).regex(IMAGE_SRC, "Not an image admin published")

export const imageAltSchema = z
  .string()
  .trim()
  .min(1, "Describe the image for people who can't see it.")
  .max(300, "Keep the description under 300 characters.")
  .refine((value) => !/[<>]/.test(value), "Remove < and >")

export const mediaEntrySchema = z.strictObject({
  src: imageSrcSchema,
  alt: imageAltSchema,
  width: z.number().int().min(1).max(MAX_IMAGE_WIDTH),
  height: z.number().int().min(1).max(MAX_IMAGE_HEIGHT),
})
export type MediaEntry = z.infer<typeof mediaEntrySchema>

export const mediaSchema = z.strictObject({
  images: z.array(mediaEntrySchema).max(2000).refine((images) => new Set(images.map((image) => image.src)).size === images.length, "An image is listed twice"),
})
export type Media = z.infer<typeof mediaSchema>

export function serializeMedia(media: Media) {
  const images = [...media.images].sort((a, b) => a.src.localeCompare(b.src))
  return `${JSON.stringify({ images }, null, 2)}\n`
}

/** public/media/guides/a/b.webp, the file behind /media/guides/a/b.webp. */
export function imageRepoPath(src: string) {
  if (!IMAGE_SRC.test(src)) throw new Error("Not an image path")
  return `public${src}`
}

/** A short file name from what was uploaded: "Portal screen (1).PNG" → "portal-screen-1". */
export function imageNameFrom(fileName: string) {
  const base = fileName.replace(/\.[^.]*$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
  return (base || "image").slice(0, 60).replace(/-+$/, "") || "image"
}

/** The first free name in a guide's folder: portal, portal-2, portal-3… */
export function uniqueImageSrc(guideSlug: string, name: string, taken: ReadonlySet<string>) {
  for (let n = 1; n < 1000; n++) {
    const src = `/media/guides/${guideSlug}/${n === 1 ? name : `${name}-${n}`}.webp`
    if (!taken.has(src)) return src
  }
  throw new Error("Too many images with one name")
}

/**
 * Width and height of a WebP file, read from its header, or null when the
 * bytes are not a WebP image. Covers lossy (VP8), lossless (VP8L) and
 * extended (VP8X) files.
 */
export function webpDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 30) return null
  const ascii = (start: number, length: number) => String.fromCharCode(...bytes.subarray(start, start + length))
  if (ascii(0, 4) !== "RIFF" || ascii(8, 4) !== "WEBP") return null
  const riffSize = bytes[4] | (bytes[5] << 8) | (bytes[6] << 16) | (bytes[7] << 24)
  if (riffSize + 8 !== bytes.length) return null
  const chunk = ascii(12, 4)
  if (chunk === "VP8X") {
    const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16))
    const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16))
    return { width, height }
  }
  if (chunk === "VP8 ") {
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return null
    return { width: (bytes[26] | (bytes[27] << 8)) & 0x3fff, height: (bytes[28] | (bytes[29] << 8)) & 0x3fff }
  }
  if (chunk === "VP8L") {
    if (bytes[20] !== 0x2f) return null
    const bits = bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24)
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
  }
  return null
}

/** Why these bytes can't be a guide image, or null when they can. */
export function imageProblem(bytes: Uint8Array, declared: { width: number; height: number }): string | null {
  if (bytes.length === 0) return "The image is empty."
  if (bytes.length > MAX_IMAGE_BYTES) return "The image is over 900 KB even after shrinking. Try a smaller one."
  const size = webpDimensions(bytes)
  if (!size) return "Only WebP images can be uploaded. Your browser should convert it; try another browser."
  if (size.width > MAX_IMAGE_WIDTH || size.height > MAX_IMAGE_HEIGHT) return "The image is too large. It should be at most 1,600 pixels wide."
  if (size.width !== declared.width || size.height !== declared.height) return "The image size doesn't match. Try uploading it again."
  return null
}

/** Guides whose sections show this image. An image in use can't be deleted. */
export function guidesUsingImage(src: string, guides: ReadonlyArray<{ slug: string; title: string; sections: ReadonlyArray<{ image?: { src: string } }> }>) {
  return guides.filter((guide) => guide.sections.some((section) => section.image?.src === src))
}
