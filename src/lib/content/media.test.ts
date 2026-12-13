import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { guideSchema } from "./guide-schema"
import { GUIDES } from "./guides"
import { imageDraftKey, imageHandler, parseImageDraftValue, type ImageDraftValue } from "./image-handler"
import {
  guidesUsingImage,
  imageNameFrom,
  imageProblem,
  MAX_IMAGE_BYTES,
  MEDIA_PATH,
  mediaSchema,
  serializeMedia,
  uniqueImageSrc,
  webpDimensions,
  type MediaEntry,
} from "./media"
import { planPublish, type ContentDraft, type MainFile } from "./publish-plan"

function riff(chunk: string, body: number[]) {
  const payload = [..."WEBP"].map((c) => c.charCodeAt(0)).concat([...chunk].map((c) => c.charCodeAt(0)), [body.length, 0, 0, 0], body)
  while (payload.length < 30) payload.push(0)
  const size = payload.length
  return new Uint8Array([..."RIFF"].map((c) => c.charCodeAt(0)).concat([size & 255, (size >> 8) & 255, (size >> 16) & 255, size >>> 24], payload))
}

const vp8x = (width: number, height: number) => riff("VP8X", [0, 0, 0, 0, (width - 1) & 255, ((width - 1) >> 8) & 255, (width - 1) >> 16, (height - 1) & 255, ((height - 1) >> 8) & 255, (height - 1) >> 16])
const vp8 = (width: number, height: number) => riff("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, width & 255, width >> 8, height & 255, height >> 8])
const vp8l = (width: number, height: number) => {
  const bits = (width - 1) | ((height - 1) << 14)
  return riff("VP8L", [0x2f, bits & 255, (bits >> 8) & 255, (bits >> 16) & 255, (bits >>> 24) & 255])
}

test("reads the size of lossy, lossless and extended WebP files", () => {
  assert.deepEqual(webpDimensions(vp8x(1600, 900)), { width: 1600, height: 900 })
  assert.deepEqual(webpDimensions(vp8(640, 480)), { width: 640, height: 480 })
  assert.deepEqual(webpDimensions(vp8l(321, 123)), { width: 321, height: 123 })
})

test("anything that isn't a whole WebP file is refused", () => {
  const png = new Uint8Array(64)
  png.set([0x89, 0x50, 0x4e, 0x47])
  assert.equal(webpDimensions(png), null)
  assert.equal(webpDimensions(vp8x(10, 10).subarray(0, 28)), null)
  const cut = vp8x(10, 10).slice(0, -1)
  assert.equal(webpDimensions(cut), null)
  assert.match(imageProblem(png, { width: 1, height: 1 }) ?? "", /Only WebP/)
})

test("the server checks size and type again before keeping an upload", () => {
  assert.equal(imageProblem(vp8x(1200, 800), { width: 1200, height: 800 }), null)
  assert.match(imageProblem(new Uint8Array(0), { width: 1, height: 1 }) ?? "", /empty/)
  const big = new Uint8Array(MAX_IMAGE_BYTES + 1)
  big.set(vp8x(10, 10))
  assert.match(imageProblem(big, { width: 10, height: 10 }) ?? "", /900 KB/)
  assert.match(imageProblem(vp8x(2000, 800), { width: 2000, height: 800 }) ?? "", /too large/)
  assert.match(imageProblem(vp8x(1200, 800), { width: 1200, height: 799 }) ?? "", /doesn't match/)
})

test("upload names become short, unique addresses in the guide's folder", () => {
  assert.equal(imageNameFrom("Portal screen (1).PNG"), "portal-screen-1")
  assert.equal(imageNameFrom("....jpg"), "image")
  const taken = new Set(["/media/guides/csd-registration/portal.webp"])
  assert.equal(uniqueImageSrc("csd-registration", "portal", taken), "/media/guides/csd-registration/portal-2.webp")
  assert.equal(imageDraftKey("/media/guides/csd-registration/portal.webp"), "guides/csd-registration/portal")
})

const entry = (name: string): MediaEntry => ({ src: `/media/guides/csd-registration/${name}.webp`, alt: `Picture ${name}`, width: 800, height: 600 })
const imageDraft = (value: ImageDraftValue): ContentDraft => ({ id: value.entry.src, kind: "image", key: imageDraftKey(value.entry.src), value, baseSha: null, updatedAt: "2026-12-12T08:00:00Z" })
const mainWith = (entries: MediaEntry[]) =>
  new Map<string, MainFile>([[MEDIA_PATH, { sha: "m", text: serializeMedia({ images: entries }) }], ...entries.map((e) => [`public${e.src}`, { sha: e.src, text: null }] as [string, MainFile])])

test("publishing an upload adds the file and its media.json entry", () => {
  const plan = planPublish([imageDraft({ entry: entry("portal"), data: "UklGRg==" })], [imageHandler], mainWith([entry("older")]))
  assert.ok(plan.ok)
  const byPath = new Map(plan.changes.map((change) => [change.path, change]))
  assert.deepEqual([...byPath.keys()].sort(), [MEDIA_PATH, "public/media/guides/csd-registration/portal.webp"])
  assert.equal((byPath.get("public/media/guides/csd-registration/portal.webp") as { encoding: string }).encoding, "base64")
  const media = mediaSchema.parse(JSON.parse((byPath.get(MEDIA_PATH) as { content: string }).content))
  assert.deepEqual(media.images.map((image) => image.src), [entry("older").src, entry("portal").src])
})

test("deleting removes the file and its entry; an upload over a live file is a conflict", () => {
  const removed = planPublish([imageDraft({ entry: entry("older"), delete: true })], [imageHandler], mainWith([entry("older")]))
  assert.ok(removed.ok)
  assert.deepEqual(removed.changes, [
    { path: MEDIA_PATH, encoding: "utf-8", content: serializeMedia({ images: [] }) },
    { path: "public/media/guides/csd-registration/older.webp", delete: true },
  ])
  const clash = planPublish([imageDraft({ entry: entry("older"), data: "UklGRg==" })], [imageHandler], mainWith([entry("older")]))
  assert.equal(clash.ok, false)
  assert.equal(parseImageDraftValue({ entry: entry("a"), data: "not base64!" }), null)
})

test("an image a guide uses can't be deleted", () => {
  const guides = [
    { slug: "a", title: "A", sections: [{ image: { src: entry("portal").src } }] },
    { slug: "b", title: "B", sections: [{}] },
  ]
  assert.deepEqual(guidesUsingImage(entry("portal").src, guides).map((g) => g.slug), ["a"])
  assert.deepEqual(guidesUsingImage(entry("other").src, guides), [])
})

function filesUnder(dir: string): string[] {
  try {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name).replaceAll("\\", "/")
      return statSync(path).isDirectory() ? filesUnder(path) : [path]
    })
  } catch {
    return []
  }
}

test("media.json lists exactly the image files in public/media", () => {
  const media = mediaSchema.parse(JSON.parse(readFileSync(MEDIA_PATH, "utf8")))
  assert.equal(readFileSync(MEDIA_PATH, "utf8"), serializeMedia(media))
  const listed = media.images.map((image) => `public${image.src}`).sort()
  assert.deepEqual(filesUnder("public/media").sort(), listed)
  for (const image of media.images) {
    const size = webpDimensions(new Uint8Array(readFileSync(`public${image.src}`)))
    assert.deepEqual(size, { width: image.width, height: image.height }, image.src)
  }
})

test("every image a guide shows is listed in media.json with the same details", () => {
  const media = new Map(mediaSchema.parse(JSON.parse(readFileSync(MEDIA_PATH, "utf8"))).images.map((image) => [image.src, image]))
  for (const guide of GUIDES) {
    guideSchema.parse(guide)
    for (const section of guide.sections) {
      if (!section.image) continue
      const listed = media.get(section.image.src)
      assert.ok(listed, `${guide.slug} shows ${section.image.src}, which media.json doesn't list`)
      assert.equal(section.image.width, listed.width)
      assert.equal(section.image.height, listed.height)
    }
  }
})
