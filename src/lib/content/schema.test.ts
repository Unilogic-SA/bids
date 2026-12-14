import assert from "node:assert/strict"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { test } from "node:test"

import { isPublishablePath } from "./paths"
import { schemaForContentPath } from "./schema"

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
  const files = await Promise.all(entries.map(async (entry) => (entry.isDirectory() ? listFiles(join(dir, entry.name)) : [join(dir, entry.name).replaceAll("\\", "/")])))
  return files.flat()
}

test("every file in content/ is publishable and every JSON file matches its schema", async () => {
  const files = await listFiles("content")
  assert.ok(files.includes("content/README.md"))
  for (const file of files) {
    assert.ok(isPublishablePath(file), `${file} has a name admin can't publish`)
    if (!file.endsWith(".json")) continue
    const schema = schemaForContentPath(file)
    assert.ok(schema, `${file} has no schema in src/lib/content/schema.ts`)
    const parsed = schema.safeParse(JSON.parse(await readFile(file, "utf8")))
    assert.ok(parsed.success, `${file} doesn't match its schema: ${parsed.success ? "" : parsed.error.issues[0]?.message}`)
  }
})

test("every file in public/media/ is a publishable image", async () => {
  for (const file of await listFiles("public/media")) assert.ok(isPublishablePath(file), `${file} has a name admin can't publish`)
})
