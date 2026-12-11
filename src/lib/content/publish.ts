import "server-only"

import type { AdminSession } from "@/lib/admin/auth"
import type { AdminAuditEntry, ServiceClient } from "@/lib/admin/guard"

import { GitHubError } from "./github-app"
import { GitHubContentClient, previewUrlFor, pullUrlFor } from "./github"
import { CONTENT_HANDLERS } from "./handlers"
import { type ContentDraft, type DraftConflict, type MainFile, planPublish, publishBranchName, publishTitleAndBody } from "./publish-plan"
import { decidePublishStep, isPublishInFlight, type PublishStatus } from "./publish-status"

export type PublishRow = {
  id: string
  createdAt: string
  status: PublishStatus
  prNumber: number | null
  prUrl: string | null
  previewUrl: string | null
  lines: string[]
  error: string | null
}

export type PendingDraft = { kind: ContentDraft["kind"]; key: string; updatedAt: string }

type DraftRecord = { id: string; kind: ContentDraft["kind"]; key: string; value: unknown; base_sha: string | null; updated_at: string; publish_id: string | null }
type PublishRecord = {
  id: string
  created_at: string
  status: PublishStatus
  branch: string
  pr_number: number | null
  commit_sha: string | null
  merge_commit_sha: string | null
  lines: string[]
  error: string | null
  auto_merge: boolean
  branch_updated_at: string | null
}

const PUBLISH_COLUMNS = "id, created_at, status, branch, pr_number, commit_sha, merge_commit_sha, lines, error, auto_merge, branch_updated_at"

export function isPublishingConfigured() {
  return GitHubContentClient.fromEnv() !== null
}

export async function loadPublishOverview(service: ServiceClient): Promise<{ pending: PendingDraft[]; publishes: PublishRow[]; failed: boolean }> {
  const [drafts, publishes] = await Promise.all([
    service.from("content_drafts").select("kind, key, updated_at").is("publish_id", null).order("updated_at", { ascending: false }).limit(200),
    service.from("content_publishes").select(PUBLISH_COLUMNS).order("created_at", { ascending: false }).limit(20),
  ])
  if (drafts.error || publishes.error) return { pending: [], publishes: [], failed: true }
  return {
    pending: (drafts.data ?? []).map((row) => ({ kind: row.kind as ContentDraft["kind"], key: row.key, updatedAt: row.updated_at })),
    publishes: ((publishes.data ?? []) as PublishRecord[]).map(toPublishRow),
    failed: false,
  }
}

function toPublishRow(row: PublishRecord): PublishRow {
  return {
    id: row.id,
    createdAt: row.created_at,
    status: row.status,
    prNumber: row.pr_number,
    prUrl: row.pr_number ? pullUrlFor(row.pr_number) : null,
    previewUrl: row.pr_number && row.status !== "live" ? previewUrlFor(row.pr_number) : null,
    lines: row.lines ?? [],
    error: row.error,
  }
}

export type PublishOutcome =
  | { ok: true; publishId: string; prNumber: number }
  | { ok: false; message: string; conflicts?: DraftConflict[] }

/** Collects every saved draft into one commit and pull request. */
export async function publishDrafts(service: ServiceClient, session: Pick<AdminSession, "user">): Promise<{ result: PublishOutcome; audit: AdminAuditEntry | null }> {
  const github = GitHubContentClient.fromEnv()
  if (!github) return { result: { ok: false, message: "Publishing isn't set up yet. The GitHub App's secrets are missing on the Worker." }, audit: null }

  const inFlight = await service.from("content_publishes").select("id").in("status", ["committed", "checking", "merged"]).limit(1)
  if (inFlight.error) throw new Error("read publishes failed")
  if ((inFlight.data ?? []).length > 0) return { result: { ok: false, message: "A publish is already on its way. Wait until it's live." }, audit: null }

  const { data: draftRows, error: draftError } = await service
    .from("content_drafts")
    .select("id, kind, key, value, base_sha, updated_at, publish_id")
    .is("publish_id", null)
  if (draftError) throw new Error("read drafts failed")
  const drafts: ContentDraft[] = ((draftRows ?? []) as DraftRecord[]).map((row) => ({
    id: row.id,
    kind: row.kind,
    key: row.key,
    value: row.value,
    baseSha: row.base_sha,
    updatedAt: row.updated_at,
  }))
  if (drafts.length === 0) return { result: { ok: false, message: "There's nothing to publish." }, audit: null }

  // Read every file the drafts touch on main, and the older versions they started from.
  const base = await github.mainHead()
  const paths = [...new Set(CONTENT_HANDLERS.flatMap((handler) => handler.paths(drafts.filter((draft) => draft.kind === handler.kind))))]
  const main = new Map<string, MainFile>()
  for (const path of paths) main.set(path, await github.readFile(path, base.commitSha))
  // Text by blob sha: the files on main, plus the older versions drafts started from.
  const textBySha = new Map<string, string | null>()
  for (const file of main.values()) if (file.sha) textBySha.set(file.sha, file.text)
  for (const sha of new Set(drafts.map((draft) => draft.baseSha))) {
    if (sha && !textBySha.has(sha)) textBySha.set(sha, await github.readBlobText(sha))
  }

  const plan = planPublish(drafts, CONTENT_HANDLERS, main, (sha) => textBySha.get(sha) ?? null)
  if (!plan.ok) {
    if (plan.reason === "conflict") {
      return {
        result: { ok: false, message: "Some files changed on the site since you started editing. Compare both versions below.", conflicts: plan.conflicts },
        audit: { targetType: "content", outcome: "failed", summary: { reason: "changed_on_main", keys: plan.conflicts.map((conflict) => `${conflict.kind}:${conflict.key}`) } },
      }
    }
    if (plan.reason === "too-large") return { result: { ok: false, message: "That's too many files for one publish. Publish some of the changes first." }, audit: null }
    return { result: { ok: false, message: "There's nothing to publish." }, audit: null }
  }

  const branch = publishBranchName(new Date())
  const text = publishTitleAndBody(plan.lines)
  const { data: created, error: createError } = await service
    .from("content_publishes")
    .insert({ created_by: session.user.id, branch, status: "committed", paths: plan.changes.map((change) => change.path), lines: plan.lines })
    .select("id")
    .single()
  if (createError || !created) return { result: { ok: false, message: "A publish is already on its way. Wait until it's live." }, audit: null }

  try {
    const commit = await github.commitToNewBranch({ branch, message: text.commitMessage, changes: plan.changes, base })
    const pull = await github.openPullRequest({ branch, title: text.title, body: text.body })
    const autoMerge = await github.enableAutoMerge(pull.nodeId)
    const record = () =>
      service
        .from("content_publishes")
        .update({ pr_number: pull.number, commit_sha: commit.commitSha, auto_merge: autoMerge, updated_at: new Date().toISOString() })
        .eq("id", created.id)
    const recorded = (await record()).error ? await record() : { error: null }
    if (recorded.error) {
      // Without the PR number this row would stay "on its way" forever and block every later publish.
      const message = `The pull request (#${pull.number}) was opened but couldn't be recorded. Check it on GitHub before publishing again.`
      await service.from("content_publishes").update({ status: "failed", error: message, updated_at: new Date().toISOString() }).eq("id", created.id)
      return { result: { ok: false, message }, audit: { targetType: "content_publish", targetId: created.id, outcome: "failed", summary: { pr: pull.number, error: "record_failed" } } }
    }
    await service.from("content_drafts").update({ publish_id: created.id }).in("id", drafts.map((draft) => draft.id))
    return {
      result: { ok: true, publishId: created.id, prNumber: pull.number },
      audit: { targetType: "content_publish", targetId: created.id, summary: { pr: pull.number, files: plan.changes.length, items: plan.lines.length, autoMerge } },
    }
  } catch (error) {
    const message = error instanceof GitHubError ? `GitHub refused the publish at "${error.step}" (${error.status}).` : "The publish couldn't be written to GitHub."
    await service.from("content_publishes").update({ status: "failed", error: message, updated_at: new Date().toISOString() }).eq("id", created.id)
    return { result: { ok: false, message }, audit: { targetType: "content_publish", targetId: created.id, outcome: "failed", summary: { error: message } } }
  }
}

/**
 * Moves one publish on: reads the pull request, Quality and the deploy, updates
 * the branch once if main moved, merges when auto-merge is off, and records the
 * status. Writes an audit row only when something changed.
 */
export async function refreshPublish(service: ServiceClient, publishId: string): Promise<{ result: PublishRow | null; audit: AdminAuditEntry | null }> {
  const { data, error } = await service.from("content_publishes").select(PUBLISH_COLUMNS).eq("id", publishId).maybeSingle()
  if (error) throw new Error("read publish failed")
  const row = data as PublishRecord | null
  if (!row) return { result: null, audit: null }
  if (!isPublishInFlight(row.status) || !row.pr_number) return { result: toPublishRow(row), audit: null }

  const github = GitHubContentClient.fromEnv()
  if (!github) return { result: toPublishRow(row), audit: null }

  const pull = await github.pullFacts(row.pr_number)
  const quality = pull.merged ? "success" : await github.qualityState(pull.headSha)
  const deploy = pull.mergeCommitSha ? await github.deployState(pull.mergeCommitSha) : "missing"
  const step = decidePublishStep({ pullState: pull.state, merged: pull.merged, mergeableState: pull.mergeableState, quality, deploy, autoMergeOn: pull.autoMergeOn })

  const now = new Date().toISOString()
  const update: Record<string, unknown> = { status: step.status, error: step.error, updated_at: now, merge_commit_sha: pull.mergeCommitSha }
  let action: string | null = null

  if (step.next === "update-branch") {
    if (row.branch_updated_at) {
      update.status = "failed"
      update.error = "The site changed twice while this publish was checking. Publish again."
    } else {
      await github.updateBranch(row.pr_number, pull.headSha)
      update.branch_updated_at = now
      action = "branch_updated"
    }
  } else if (step.next === "merge") {
    await github.merge(row.pr_number, pull.headSha)
    update.status = "merged"
    action = "merged"
  }

  const status = update.status as PublishStatus
  await service.from("content_publishes").update(update).eq("id", row.id)
  if (status === "live") await service.from("content_drafts").delete().eq("publish_id", row.id)
  if (status === "failed") await service.from("content_drafts").update({ publish_id: null }).eq("publish_id", row.id)

  const changed = status !== row.status || action !== null
  return {
    result: toPublishRow({ ...row, status, error: (update.error as string | null) ?? null, merge_commit_sha: pull.mergeCommitSha }),
    audit: changed
      ? { targetType: "content_publish", targetId: row.id, outcome: status === "failed" ? "failed" : "ok", summary: { status: { before: row.status, after: status }, ...(action ? { step: action } : {}) } }
      : null,
  }
}
