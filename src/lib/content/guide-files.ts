import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

/**
 * The raw JSON of every file in content/guides, keyed by file name without
 * ".json". In the build, webpack bundles the whole folder, so a guide that a
 * publish adds is picked up with no code change and the Worker never reads the
 * disk. Outside webpack (tests, scripts) the folder is read from disk.
 */
type WebpackContext = { keys(): string[]; (key: string): unknown }
type WebpackRequire = { context(dir: string, deep: boolean, filter: RegExp): WebpackContext }
declare const __webpack_require__: unknown

export function readGuideFiles(): Record<string, unknown> {
  if (typeof __webpack_require__ === "function") {
    const context = (require as unknown as WebpackRequire).context("../../../content/guides", false, /^\.\/[a-z0-9-]+\.json$/)
    return Object.fromEntries(context.keys().map((key) => [key.slice(2, -".json".length), context(key)]))
  }
  const dir = join(process.cwd(), "content", "guides")
  return Object.fromEntries(
    readdirSync(dir)
      .filter((name) => name.endsWith(".json"))
      .map((name) => [name.slice(0, -".json".length), JSON.parse(readFileSync(join(dir, name), "utf8"))])
  )
}
