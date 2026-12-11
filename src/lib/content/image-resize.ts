import { MAX_IMAGE_BYTES, MAX_IMAGE_WIDTH } from "./media"

export type ShrunkImage = { blob: Blob; width: number; height: number }

/**
 * Shrinks an image in the browser to at most 1,600 px wide and converts it to
 * WebP, stepping the quality down until it fits under 900 KB. Returns a
 * reason when it can't, so nothing too large is ever sent.
 */
export async function shrinkToWebp(file: File): Promise<ShrunkImage | { problem: string }> {
  if (!file.type.startsWith("image/")) return { problem: "Choose an image file." }
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    return { problem: "This image couldn't be read. Try a JPEG or PNG." }
  }
  const scale = Math.min(1, MAX_IMAGE_WIDTH / bitmap.width)
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d")
  if (!context) return { problem: "Your browser can't shrink images. Try another browser." }
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  for (const quality of [0.85, 0.75, 0.65, 0.55]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality))
    if (!blob || blob.type !== "image/webp") return { problem: "Your browser can't make WebP images. Try Chrome, Edge or Firefox." }
    if (blob.size <= MAX_IMAGE_BYTES) return { blob, width, height }
  }
  return { problem: "The image is still over 900 KB after shrinking. Try a smaller one." }
}
