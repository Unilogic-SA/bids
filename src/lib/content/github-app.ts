/**
 * GitHub App authentication with WebCrypto only (no dependency): sign a short
 * RS256 JWT with the App's private key and swap it for a one-hour installation
 * token. Pure enough to unit test with a generated key and a mocked fetch.
 */

export const CONTENT_REPO = { owner: "Unilogic-SA", name: "bids" } as const
const GITHUB_API = "https://api.github.com"

export type GitHubAppConfig = { appId: string; installationId: string; privateKey: string }

export function readGitHubAppConfig(env: Record<string, string | undefined> = process.env): GitHubAppConfig | null {
  const appId = env.GITHUB_APP_ID?.trim()
  const installationId = env.GITHUB_APP_INSTALLATION_ID?.trim()
  // Secrets pasted on one line keep their line breaks as "\n".
  const privateKey = env.GITHUB_APP_PRIVATE_KEY?.replace(/\\n/g, "\n").trim()
  if (!appId || !installationId || !privateKey) return null
  return { appId, installationId, privateKey }
}

/** PEM (PKCS#1 "RSA PRIVATE KEY", as GitHub issues it, or PKCS#8) to PKCS#8 DER for WebCrypto. */
export function pemToPkcs8(pem: string): Uint8Array<ArrayBuffer> {
  const pkcs1 = pem.includes("BEGIN RSA PRIVATE KEY")
  const body = pem.replace(/-----(BEGIN|END) [A-Z ]+-----/g, "").replace(/\s+/g, "")
  const der = base64ToBytes(body)
  return pkcs1 ? wrapPkcs1(der) : der
}

// PrivateKeyInfo ::= SEQUENCE { version 0, AlgorithmIdentifier rsaEncryption, OCTET STRING pkcs1 }
function wrapPkcs1(pkcs1: Uint8Array): Uint8Array<ArrayBuffer> {
  const version = [0x02, 0x01, 0x00]
  const algorithm = [0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00]
  const octet = [0x04, ...derLength(pkcs1.length)]
  const innerLength = version.length + algorithm.length + octet.length + pkcs1.length
  const out = new Uint8Array(1 + derLength(innerLength).length + innerLength)
  out.set([0x30, ...derLength(innerLength), ...version, ...algorithm, ...octet])
  out.set(pkcs1, out.length - pkcs1.length)
  return out
}

function derLength(length: number): number[] {
  if (length < 0x80) return [length]
  const bytes: number[] = []
  for (let value = length; value > 0; value >>= 8) bytes.unshift(value & 0xff)
  return [0x80 | bytes.length, ...bytes]
}

export async function createAppJwt(config: Pick<GitHubAppConfig, "appId" | "privateKey">, nowSeconds = Math.floor(Date.now() / 1000)) {
  const key = await crypto.subtle.importKey("pkcs8", pemToPkcs8(config.privateKey), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"])
  // iat 60 s in the past allows for clock drift; GitHub accepts at most 10 minutes.
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }))
  const payload = base64Url(JSON.stringify({ iat: nowSeconds - 60, exp: nowSeconds + 540, iss: config.appId }))
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${payload}`))
  return `${header}.${payload}.${base64Url(new Uint8Array(signature))}`
}

type CachedToken = { token: string; expiresAt: number }
let cachedToken: CachedToken | null = null

/**
 * A token for this one repository with contents and pull requests write, and
 * actions and checks read. Kept in memory for its life minus five minutes.
 */
export async function getInstallationToken(config: GitHubAppConfig, transport: typeof fetch = fetch, now = Date.now()): Promise<string> {
  if (cachedToken && cachedToken.expiresAt - 5 * 60_000 > now) return cachedToken.token
  const jwt = await createAppJwt(config, Math.floor(now / 1000))
  const response = await transport(`${GITHUB_API}/app/installations/${encodeURIComponent(config.installationId)}/access_tokens`, {
    method: "POST",
    headers: githubHeaders(jwt),
    body: JSON.stringify({
      repositories: [CONTENT_REPO.name],
      permissions: { contents: "write", pull_requests: "write", actions: "read", checks: "read" },
    }),
  })
  if (!response.ok) throw new GitHubError("token", response.status)
  const data = (await response.json()) as { token?: string; expires_at?: string }
  if (!data.token) throw new GitHubError("token", response.status)
  cachedToken = { token: data.token, expiresAt: Date.parse(data.expires_at ?? "") || now + 50 * 60_000 }
  return data.token
}

export function resetInstallationTokenCache() {
  cachedToken = null
}

export function githubHeaders(token: string): Record<string, string> {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "openbid-admin",
    "X-GitHub-Api-Version": "2022-11-28",
  }
}

/** Carries only the step and HTTP status, never a token or response body. */
export class GitHubError extends Error {
  constructor(
    readonly step: string,
    readonly status: number
  ) {
    super(`GitHub ${step} failed (${status})`)
  }
}

export function base64Url(value: string | Uint8Array) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

export function bytesToBase64(bytes: Uint8Array) {
  let binary = ""
  for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000))
  return btoa(binary)
}

export function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value.replace(/\s+/g, ""))
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index)
  return bytes
}
