// Pull request Previews run the production bundle on workers.dev, so pages
// cannot tell from the build or from an environment variable that they are a
// Preview (the bundle is built once in CI and only then deployed as one). The
// Worker entry (custom-worker.ts) therefore decides by hostname: workers.dev
// Preview URLs and local previews are served noindex, with a robots.txt that
// disallows everything. Production hostnames are never matched. Cloudflare also adds `X-Robots-Tag: noindex` to
// workers.dev Preview URLs; this makes the pages say so themselves.
// See docs/seo.md and docs/cloudflare-deployment.md.

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"])

export const PREVIEW_ROBOTS = "noindex, nofollow"

export function isPreviewRequest(request: Request) {
  const { hostname } = new URL(request.url)
  return hostname.endsWith(".workers.dev") || LOCAL_HOSTS.has(hostname)
}

export function previewRobotsTxtResponse() {
  return new Response("User-agent: *\nDisallow: /\n", {
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": PREVIEW_ROBOTS },
  })
}

type ElementLike = {
  remove(): void
  prepend(content: string, options: { html: boolean }): void
}
type RewriterLike = {
  on(selector: string, handlers: { element(element: ElementLike): void }): RewriterLike
  transform(response: Response): Response
}
type RewriterConstructor = new () => RewriterLike

/**
 * The response with noindex in its header and, for HTML, exactly one
 * `<meta name="robots" content="noindex, nofollow">` at the top of <head>
 * (any robots or googlebot meta the page rendered, in the head or streamed
 * into the body, is removed).
 */
export function withPreviewNoindex(
  response: Response,
  Rewriter = (globalThis as { HTMLRewriter?: RewriterConstructor }).HTMLRewriter
) {
  const marked = new Response(response.body, response)
  marked.headers.set("X-Robots-Tag", PREVIEW_ROBOTS)
  if (!Rewriter || !(marked.headers.get("content-type") ?? "").includes("text/html")) return marked
  return new Rewriter()
    .on('meta[name="robots"], meta[name="googlebot"]', { element: (element) => element.remove() })
    .on("head", {
      element: (element) =>
        element.prepend(`<meta name="robots" content="${PREVIEW_ROBOTS}">`, { html: true }),
    })
    .transform(marked)
}
