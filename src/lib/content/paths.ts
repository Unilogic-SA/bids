/**
 * Publish may only write content files and site media. Everything else in the
 * repository (code, workflows, migrations) is refused here, before any call to
 * GitHub, whatever a draft or a caller asks for.
 */

const CONTENT_FILE = /^content\/(?:[a-z0-9][a-z0-9-]*\/)*[a-z0-9][a-z0-9-]*\.(?:json|md)$/
const MEDIA_FILE = /^public\/media\/(?:[a-z0-9][a-z0-9-]*\/)*[a-z0-9][a-z0-9-]*\.webp$/

export function isPublishablePath(path: unknown): path is string {
  if (typeof path !== "string" || path.length === 0 || path.length > 200) return false
  if (path.includes("..") || path.includes("//") || path.startsWith("/") || path.includes("\\")) return false
  return path === "content/README.md" || CONTENT_FILE.test(path) || MEDIA_FILE.test(path)
}

export function assertPublishablePaths(paths: readonly string[]): void {
  const refused = paths.filter((path) => !isPublishablePath(path))
  if (refused.length > 0) throw new Error(`Publish refused ${refused.length} path(s) outside content/ and public/media/`)
}
