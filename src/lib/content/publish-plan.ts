/**
 * Turns saved drafts into the file changes of one commit, refusing any draft
 * whose file changed on main since the draft started. Pure: GitHub reads are
 * passed in, so the rules are unit tested without the network.
 */

import { assertPublishablePaths } from "./paths"

export type ContentKind = "copy" | "guide" | "image"

export type ContentDraft = {
  id: string
  kind: ContentKind
  key: string
  value: unknown
  /** Git blob sha of the file on main when the draft started; null for a new file. */
  baseSha: string | null
  updatedAt: string
}

/** A file on main as publish found it: its blob sha and, for text files, its text. */
export type MainFile = { sha: string | null; text: string | null }

export type FileChange =
  | { path: string; encoding: "utf-8"; content: string }
  | { path: string; encoding: "base64"; content: string }
  | { path: string; delete: true }

/** A draft that would overwrite a newer version on main. Both versions are shown. */
export type DraftConflict = {
  kind: ContentKind
  key: string
  path: string
  mainText: string | null
  draftText: string
}

/** How one kind of content becomes files. Slices 4, 7 and 8 add copy, guides and images. */
export type ContentKindHandler = {
  kind: ContentKind
  /** Every file these drafts read or write, so publish can fetch them from main first. */
  paths(drafts: ContentDraft[]): string[]
  /**
   * The new files for these drafts, given main. A handler that can merge
   * safely (copy keys in one file) may accept a moved base; otherwise a moved
   * base is a conflict.
   */
  build(
    drafts: ContentDraft[],
    main: ReadonlyMap<string, MainFile>,
    readBase: (sha: string) => string | null
  ): { changes: FileChange[]; conflicts: DraftConflict[] }
  /** Short words for the commit and PR, like "Home hero heading". Never names or emails. */
  describe(draft: ContentDraft): string
}

export type PublishPlan =
  | { ok: true; changes: FileChange[]; lines: string[] }
  | { ok: false; reason: "nothing" }
  | { ok: false; reason: "conflict"; conflicts: DraftConflict[] }
  | { ok: false; reason: "too-large" }

/** Keeps one publish well under the Worker's 50 subrequests. */
export const MAX_FILES_PER_PUBLISH = 25

export function planPublish(
  drafts: ContentDraft[],
  handlers: readonly ContentKindHandler[],
  main: ReadonlyMap<string, MainFile>,
  readBase: (sha: string) => string | null = () => null
): PublishPlan {
  if (drafts.length === 0) return { ok: false, reason: "nothing" }

  const changes: FileChange[] = []
  const conflicts: DraftConflict[] = []
  const lines: string[] = []

  for (const handler of handlers) {
    const own = drafts.filter((draft) => draft.kind === handler.kind)
    if (own.length === 0) continue
    const built = handler.build(own, main, readBase)
    changes.push(...built.changes)
    conflicts.push(...built.conflicts)
    for (const draft of own) lines.push(`${kindLabel(handler.kind)}: ${handler.describe(draft)}`)
  }

  const unhandled = drafts.filter((draft) => !handlers.some((handler) => handler.kind === draft.kind))
  if (unhandled.length > 0) throw new Error(`No publisher for ${unhandled.length} draft(s)`)

  if (conflicts.length > 0) return { ok: false, reason: "conflict", conflicts }

  const byPath = new Map<string, FileChange>()
  for (const change of changes) {
    if (byPath.has(change.path)) throw new Error("Two drafts wrote the same file")
    byPath.set(change.path, change)
  }
  assertPublishablePaths([...byPath.keys()])
  if (byPath.size === 0) return { ok: false, reason: "nothing" }
  if (byPath.size > MAX_FILES_PER_PUBLISH) return { ok: false, reason: "too-large" }

  return { ok: true, changes: [...byPath.values()].sort((a, b) => a.path.localeCompare(b.path)), lines }
}

/** A draft for a whole file conflicts when that file moved on main since it started. */
export function fileMoved(draft: Pick<ContentDraft, "baseSha">, file: MainFile | undefined): boolean {
  const current = file?.sha ?? null
  return current !== draft.baseSha
}

function kindLabel(kind: ContentKind) {
  return kind === "copy" ? "Copy" : kind === "guide" ? "Guide" : "Image"
}

/** content/2026-12-11-2215: one branch per publish, in Johannesburg time. */
export function publishBranchName(now: Date) {
  const parts = new Intl.DateTimeFormat("en-ZA", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00"
  return `content/${get("year")}-${get("month")}-${get("day")}-${get("hour")}${get("minute")}${get("second")}`
}

/** "Content: Home hero heading and 2 more", plus every changed item in the body. */
export function publishTitleAndBody(lines: string[]) {
  const first = lines[0]?.replace(/^[A-Za-z]+: /, "") ?? "update"
  const more = lines.length > 1 ? ` and ${lines.length - 1} more` : ""
  const title = clip(`Content: ${first}${more}`, 120)
  const body = [
    "Published from /admin. These files are content only (content/ and public/media/).",
    "",
    ...lines.map((line) => `- ${clip(line, 160)}`),
    "",
    "This pull request merges itself once the Quality check passes.",
  ].join("\n")
  return { title, commitMessage: `${title}\n\n${lines.map((line) => `- ${clip(line, 160)}`).join("\n")}`, body }
}

function clip(text: string, max: number) {
  const single = text.replace(/\s+/g, " ").trim()
  return single.length > max ? `${single.slice(0, max - 1)}…` : single
}
