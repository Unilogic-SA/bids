import { SERVICES, servicePath } from "@/lib/services/catalogue"
import {
  BUYERS_INDEX_PATH,
  FEATURED_BUYERS,
  TENDER_COLLECTIONS,
  collectionPath,
} from "@/lib/tenders/directory"

const resourcePaths = new Set([
  "/tenders",
  "/guides",
  "/guides/tender-response-checklist",
  "/guides/reading-a-tender-notice",
  "/guides/rfq-vs-rfp",
  "/guides/closing-dates-and-briefings",
  "/services",
  "/about",
  "/privacy",
  "/terms",
  ...TENDER_COLLECTIONS.map(collectionPath),
  BUYERS_INDEX_PATH,
  // Buyer slugs come from the feed, so only the reviewed featured ones are allowed.
  ...FEATURED_BUYERS.map(collectionPath),
  ...SERVICES.map((service) => servicePath(service.slug)),
])

const PUBLIC_BASE = "https://public-redirect.invalid"

/** A small allowlist, rather than an open redirect with a blacklist. */
export function getSafePublicNextPath(value?: string | null) {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    /[\\\s\u0000-\u001f\u007f]/.test(value)
  )
    return "/"
  const rawPath = value.split(/[?#]/)[0]
  if (rawPath.includes("%") || rawPath.includes("//") || /(?:^|\/)\.{1,2}(?:\/|$)/.test(rawPath))
    return "/"
  try {
    const url = new URL(value, PUBLIC_BASE)
    if (url.origin !== PUBLIC_BASE) return "/"
    const path = url.pathname
    // Reject encoded path separators, dot segments, and repeated encoding.
    const decoded = decodeURIComponent(path)
    if (decoded !== path || path.includes("//")) return "/"
    if (/^\/invitations\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(path))
      return path
    if (
      resourcePaths.has(path) ||
      path === "/" ||
      path === "/workspace" ||
      path === "/workspace/calendar" ||
      path === "/workspace/fill-in" ||
      /^\/workspace\/services(?:\/[0-9a-f-]{36})?$/.test(path) ||
      path === "/account/settings" ||
      /^\/tenders\/[A-Za-z0-9_-]+$/.test(path)
    ) {
      return `${path}${url.search}${url.hash}`
    }
  } catch {
    /* Invalid URL or percent encoding. */
  }
  return "/"
}

export function authPageHref(
  path: "/sign-in" | "/sign-up" | "/forgot-password",
  next?: string | null
) {
  return `${path}?next=${encodeURIComponent(getSafePublicNextPath(next))}`
}

export function getTrustedAuthOrigin(value = process.env.CUSTOMER_AUTH_SITE_URL) {
  if (!value) throw new Error("Customer authentication origin is not configured.")
  const url = new URL(value)
  if (
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    (url.protocol !== "https:" &&
      !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))
  ) {
    throw new Error("Customer authentication requires a trusted site origin.")
  }
  return url.origin
}

export function customerCallbackUrl(
  kind: "oauth" | "signup" | "recovery" | "email_change" | "email",
  next?: string | null
) {
  const url = new URL(
    kind === "oauth" ? "/auth/customer/callback" : "/auth/confirm",
    getTrustedAuthOrigin()
  )
  url.searchParams.set("next", getSafePublicNextPath(next))
  if (kind !== "oauth") url.searchParams.set("type", kind)
  return url.toString()
}
