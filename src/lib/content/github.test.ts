import assert from "node:assert/strict"
import { generateKeyPairSync } from "node:crypto"
import { test } from "node:test"

import { resetInstallationTokenCache } from "./github-app"
import { GitHubContentClient } from "./github"

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs1", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } })
const config = { appId: "1", installationId: "2", privateKey }
const BASE = { commitSha: "c".repeat(40), treeSha: "d".repeat(40) }

function recorder() {
  const calls: Array<{ method: string; path: string; body: unknown }> = []
  const transport = (async (url: string, init: RequestInit = {}) => {
    const path = url.replace("https://api.github.com", "")
    calls.push({ method: init.method ?? "GET", path, body: init.body ? JSON.parse(String(init.body)) : null })
    if (path.endsWith("/access_tokens")) return new Response(JSON.stringify({ token: "ghs_x", expires_at: new Date(Date.now() + 3600_000).toISOString() }), { status: 201 })
    return new Response(JSON.stringify({ sha: "e".repeat(40) }), { status: 201 })
  }) as unknown as typeof fetch
  return { calls, transport }
}

test("one commit on a new content branch: blobs, one tree, one commit, one ref", async () => {
  resetInstallationTokenCache()
  const { calls, transport } = recorder()
  const client = new GitHubContentClient(config, transport)
  await client.commitToNewBranch({
    branch: "content/2026-12-11-221509",
    message: "Content: test",
    base: BASE,
    changes: [
      { path: "content/site-copy.json", encoding: "utf-8", content: "{}\n" },
      { path: "content/guides/old.json", delete: true },
    ],
  })
  const writes = calls.filter((call) => !call.path.endsWith("/access_tokens")).map((call) => `${call.method} ${call.path}`)
  assert.deepEqual(writes, [
    "POST /repos/Unilogic-SA/bids/git/blobs",
    "POST /repos/Unilogic-SA/bids/git/trees",
    "POST /repos/Unilogic-SA/bids/git/commits",
    "POST /repos/Unilogic-SA/bids/git/refs",
  ])
  const tree = calls.find((call) => call.path.endsWith("/git/trees"))?.body as { base_tree: string; tree: Array<{ path: string; sha: string | null }> }
  assert.equal(tree.base_tree, BASE.treeSha)
  assert.deepEqual(tree.tree.map((entry) => [entry.path, entry.sha === null]), [["content/site-copy.json", false], ["content/guides/old.json", true]])
  assert.deepEqual(calls.at(-1)?.body, { ref: "refs/heads/content/2026-12-11-221509", sha: "e".repeat(40) })
  resetInstallationTokenCache()
})

test("a path outside content/ or a branch outside content/ is refused before any call", async () => {
  const { calls, transport } = recorder()
  const client = new GitHubContentClient(config, transport)
  await assert.rejects(client.commitToNewBranch({ branch: "content/1", message: "x", base: BASE, changes: [{ path: ".github/workflows/ci.yml", encoding: "utf-8", content: "" }] }), /outside content/)
  await assert.rejects(client.commitToNewBranch({ branch: "main", message: "x", base: BASE, changes: [] }), /under content/)
  assert.equal(calls.length, 0)
})
