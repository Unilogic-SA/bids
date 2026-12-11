import type { NextRequest } from "next/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

const ALLOWED_DOCUMENT_HOSTS = new Set(["etenders.gov.za", "www.etenders.gov.za"])
const FETCH_TIMEOUT_MS = 15_000
const ETENDERS_UNAVAILABLE =
  "eTenders isn’t responding right now, so this preview can’t load. Try again later, or use Download above."

export async function GET(request: NextRequest) {
  const url = new URL(request.url)
  const sourceUrl = parseSourceUrl(url.searchParams.get("url"))

  if (!sourceUrl || !isAllowedDocumentUrl(sourceUrl)) {
    return previewErrorResponse(
      "This file can’t be previewed here. Use Download above to open it.",
      400
    )
  }

  if (!isLikelyPdf(sourceUrl)) {
    return previewErrorResponse(
      "This file can’t be previewed here. Use Download above to open it.",
      415
    )
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)

  try {
    const upstreamResponse = await fetch(sourceUrl, {
      headers: getUpstreamHeaders(request),
      signal: controller.signal,
    })

    if (!upstreamResponse.ok && upstreamResponse.status !== 206) {
      return previewErrorResponse(ETENDERS_UNAVAILABLE, 502)
    }

    return new Response(upstreamResponse.body, {
      headers: getPreviewHeaders(sourceUrl, upstreamResponse),
      status: upstreamResponse.status === 206 ? 206 : 200,
    })
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError"

    return previewErrorResponse(ETENDERS_UNAVAILABLE, aborted ? 504 : 502)
  } finally {
    clearTimeout(timeout)
  }
}

function parseSourceUrl(value: string | null) {
  if (!value) return null

  try {
    return new URL(value)
  } catch {
    return null
  }
}

function isAllowedDocumentUrl(url: URL) {
  return (
    url.protocol === "https:" &&
    ALLOWED_DOCUMENT_HOSTS.has(url.hostname.toLowerCase()) &&
    url.pathname.toLowerCase() === "/home/download"
  )
}

function isLikelyPdf(url: URL) {
  const candidates = [
    url.pathname,
    url.searchParams.get("blobName"),
    url.searchParams.get("downloadedFileName"),
  ]

  return candidates.some((value) => value?.toLowerCase().includes(".pdf"))
}

function getUpstreamHeaders(request: NextRequest) {
  const headers = new Headers({
    "User-Agent": "Bids ZA document preview",
  })
  const range = request.headers.get("range")

  if (range) {
    headers.set("Range", range)
  }

  return headers
}

function getPreviewHeaders(sourceUrl: URL, upstreamResponse: Response) {
  const headers = new Headers({
    "Cache-Control": "public, max-age=3600, s-maxage=86400",
    "Content-Disposition": `inline; filename="${getPdfFileName(sourceUrl)}"`,
    "Content-Type": "application/pdf",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  })

  copyHeader(upstreamResponse, headers, "accept-ranges")
  copyHeader(upstreamResponse, headers, "content-length")
  copyHeader(upstreamResponse, headers, "content-range")

  return headers
}

function copyHeader(source: Response, target: Headers, name: string) {
  const value = source.headers.get(name)

  if (value) {
    target.set(name, value)
  }
}

function getPdfFileName(url: URL) {
  const fileName =
    url.searchParams.get("downloadedFileName") ||
    url.searchParams.get("blobName") ||
    "document.pdf"

  return fileName.replace(/["\r\n]/g, "").replace(/\s+/g, " ")
}

// The preview opens in an iframe, which can't read the status code, so a
// failure is a small readable page instead of JSON. No scripts, no styles
// beyond inline ones.
function previewErrorResponse(message: string, status: number) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Preview unavailable</title></head><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font:14px/1.5 system-ui,sans-serif;color:#525252;background:#fafafa"><div style="max-width:22rem;padding:1.5rem;text-align:center"><p style="margin:0 0 .25rem;font-weight:600;color:#171717">Preview unavailable</p><p style="margin:0">${message}</p></div></body></html>`

  return new Response(html, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
