/**
 * Where a publish stands, from what GitHub reports. Pure so each step is tested.
 *
 * committed: branch, commit and pull request exist.
 * checking:  Quality is running (or queued) on the pull request.
 * merged:    the pull request merged; the production deploy is running.
 * live:      the Deploy to Cloudflare run for the merge commit succeeded.
 * failed:    Quality or the deploy failed, or the pull request was closed unmerged.
 */

export type PublishStatus = "committed" | "checking" | "merged" | "live" | "failed"

export type CheckState = "missing" | "queued" | "running" | "success" | "failure"

export type PublishFacts = {
  pullState: "open" | "closed"
  merged: boolean
  /** GitHub's mergeable_state, e.g. "behind" when main moved. */
  mergeableState: string | null
  quality: CheckState
  /** The Deploy to Cloudflare run for the merge commit. */
  deploy: CheckState
  autoMergeOn: boolean
}

export type PublishStep = {
  status: PublishStatus
  /** The one thing admin should do to move the publish on, if any. */
  next: "none" | "update-branch" | "merge"
  error: string | null
}

export function decidePublishStep(facts: PublishFacts): PublishStep {
  if (facts.merged) {
    if (facts.deploy === "success") return { status: "live", next: "none", error: null }
    if (facts.deploy === "failure") return { status: "failed", next: "none", error: "The production deploy failed." }
    return { status: "merged", next: "none", error: null }
  }
  if (facts.pullState === "closed") return { status: "failed", next: "none", error: "The pull request was closed without merging." }
  if (facts.quality === "failure") return { status: "failed", next: "none", error: "The Quality check failed." }
  if (facts.mergeableState === "behind") return { status: "checking", next: "update-branch", error: null }
  if (facts.quality === "success") {
    // Auto-merge merges by itself; without it, admin merges once Quality is green.
    return { status: "checking", next: facts.autoMergeOn ? "none" : "merge", error: null }
  }
  if (facts.quality === "missing") return { status: "committed", next: "none", error: null }
  return { status: "checking", next: "none", error: null }
}

/** Collapses GitHub check runs or workflow runs into one state. */
export function checkStateFrom(runs: Array<{ status: string | null; conclusion: string | null }>): CheckState {
  if (runs.length === 0) return "missing"
  const latest = runs[0]
  if (latest.status !== "completed") return latest.status === "queued" || latest.status === "waiting" || latest.status === "pending" ? "queued" : "running"
  return latest.conclusion === "success" ? "success" : latest.conclusion === "skipped" || latest.conclusion === "neutral" ? "success" : "failure"
}

export const PUBLISH_STATUS_LABELS: Record<PublishStatus, string> = {
  committed: "Committed",
  checking: "Checks running",
  merged: "Merged, deploying",
  live: "Live",
  failed: "Not live",
}

export function isPublishInFlight(status: PublishStatus) {
  return status === "committed" || status === "checking" || status === "merged"
}
