import assert from "node:assert/strict"
import { createVerify, generateKeyPairSync } from "node:crypto"
import { test } from "node:test"

import { createAppJwt, getInstallationToken, pemToPkcs8, readGitHubAppConfig, resetInstallationTokenCache } from "./github-app"

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs1", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
})

function decodePart(part: string) {
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8"))
}

test("the App JWT is RS256, signed by the App's PKCS#1 key, and short-lived", async () => {
  const now = 1_800_000_000
  const jwt = await createAppJwt({ appId: "12345", privateKey }, now)
  const [header, payload, signature] = jwt.split(".")
  assert.deepEqual(decodePart(header), { alg: "RS256", typ: "JWT" })
  assert.deepEqual(decodePart(payload), { iat: now - 60, exp: now + 540, iss: "12345" })
  const verifier = createVerify("RSA-SHA256")
  verifier.update(`${header}.${payload}`)
  assert.equal(verifier.verify(publicKey, Buffer.from(signature, "base64url")), true)
})

test("a key pasted on one line with \\n escapes still works", async () => {
  const config = readGitHubAppConfig({ GITHUB_APP_ID: "1", GITHUB_APP_INSTALLATION_ID: "2", GITHUB_APP_PRIVATE_KEY: privateKey.replace(/\n/g, "\\n") })
  assert.ok(config)
  assert.ok((await createAppJwt(config)).split(".").length === 3)
  assert.equal(pemToPkcs8(config.privateKey)[0], 0x30)
})

test("publishing is off when any of the three secrets is missing", () => {
  assert.equal(readGitHubAppConfig({ GITHUB_APP_ID: "1", GITHUB_APP_INSTALLATION_ID: "2" }), null)
  assert.equal(readGitHubAppConfig({}), null)
})

test("the installation token is asked for this repository only, then cached", async () => {
  resetInstallationTokenCache()
  const calls: Array<{ url: string; init: RequestInit }> = []
  const transport = (async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return new Response(JSON.stringify({ token: "ghs_test", expires_at: new Date(Date.now() + 3600_000).toISOString() }), { status: 201 })
  }) as unknown as typeof fetch
  const config = { appId: "1", installationId: "99", privateKey }

  assert.equal(await getInstallationToken(config, transport), "ghs_test")
  assert.equal(await getInstallationToken(config, transport), "ghs_test")
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, "https://api.github.com/app/installations/99/access_tokens")
  assert.equal(calls[0].init.method, "POST")
  assert.match(String((calls[0].init.headers as Record<string, string>).Authorization), /^Bearer [\w-]+\.[\w-]+\.[\w-]+$/)
  const body = JSON.parse(String(calls[0].init.body))
  assert.deepEqual(body.repositories, ["bids"])
  assert.deepEqual(body.permissions, { contents: "write", pull_requests: "write", actions: "read", checks: "read" })
  resetInstallationTokenCache()
})

test("a refused token exchange throws without the response body", async () => {
  resetInstallationTokenCache()
  const transport = (async () => new Response("secret detail", { status: 401 })) as unknown as typeof fetch
  await assert.rejects(getInstallationToken({ appId: "1", installationId: "2", privateKey }, transport), (error: Error) => {
    assert.equal(error.message, "GitHub token failed (401)")
    return true
  })
})
