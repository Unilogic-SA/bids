import assert from "node:assert/strict"
import { test } from "node:test"

import { assertPublishablePaths, isPublishablePath } from "./paths"

test("content files and site media can be published", () => {
  for (const path of ["content/site-copy.json", "content/guides/index.json", "content/guides/how-to-bid.json", "content/README.md", "public/media/guides/how-to-bid/step-1.webp"]) {
    assert.equal(isPublishablePath(path), true, path)
  }
})

test("everything else is refused", () => {
  for (const path of [
    "src/app/page.tsx",
    ".github/workflows/ci.yml",
    "supabase/migrations/1.sql",
    "package.json",
    "content/../src/app/page.tsx",
    "/content/site-copy.json",
    "content//site-copy.json",
    "content/site-copy.js",
    "content/Site Copy.json",
    "public/media/a.svg",
    "public/media/../../wrangler.jsonc",
    "public/robots.txt",
    "content\\site-copy.json",
    "",
  ]) {
    assert.equal(isPublishablePath(path), false, path)
  }
  assert.throws(() => assertPublishablePaths(["content/site-copy.json", "src/proxy.ts"]), /outside content/)
})
