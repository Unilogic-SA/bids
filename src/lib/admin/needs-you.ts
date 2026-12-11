/**
 * Which rows Home's "Needs you" list shows. A row appears only when something
 * needs action, and each has one action. Pure, so the rules are tested.
 */

export type NeedsYouFacts = {
  feed: { needsLook: boolean; title: string; detail: string; logsUrl: string | null }
  newRequests: number
  failedInvitations: number | null
  lastPublish: { status: "committed" | "checking" | "merged" | "live" | "failed"; error: string | null } | null
  /** Saved drafts, not part of a publish, last saved more than a day ago. */
  staleDrafts: number
}

export type NeedsYouRow = {
  id: "feed" | "requests" | "invitations" | "publish-failed" | "drafts"
  title: string
  detail: string
  action: { label: string; href: string; external?: boolean }
}

export function needsYouRows(facts: NeedsYouFacts): NeedsYouRow[] {
  const rows: NeedsYouRow[] = []

  if (facts.feed.needsLook) {
    rows.push({
      id: "feed",
      title: facts.feed.title,
      detail: facts.feed.detail,
      action: facts.feed.logsUrl
        ? { label: "Open sync logs", href: facts.feed.logsUrl, external: true }
        : { label: "See data checks", href: "/admin#catalog-quality" },
    })
  }

  if (facts.newRequests > 0) {
    rows.push({
      id: "requests",
      title: facts.newRequests === 1 ? "1 service request is new" : `${facts.newRequests} service requests are new`,
      detail: "Nobody has picked these up yet.",
      action: { label: "Open requests", href: "/admin/requests" },
    })
  }

  if (facts.failedInvitations && facts.failedInvitations > 0) {
    rows.push({
      id: "invitations",
      title: facts.failedInvitations === 1 ? "1 invitation email didn't send" : `${facts.failedInvitations} invitation emails didn't send`,
      detail: "The people invited haven't received them.",
      action: { label: "See failed emails", href: "/admin/requests#emails" },
    })
  }

  if (facts.lastPublish?.status === "failed") {
    rows.push({
      id: "publish-failed",
      title: "The last publish isn't live",
      detail: facts.lastPublish.error ?? "A check failed before it went live.",
      action: { label: "Open Publish", href: "/admin/content/publish" },
    })
  }

  if (facts.staleDrafts > 0) {
    rows.push({
      id: "drafts",
      title: facts.staleDrafts === 1 ? "1 saved change isn't published" : `${facts.staleDrafts} saved changes aren't published`,
      detail: "Saved more than a day ago and not on the site yet.",
      action: { label: "Publish", href: "/admin/content/publish" },
    })
  }

  return rows
}

export type WeekCounts = { signUps: number; workspaces: number; bidsSaved: number; quotesSent: number }

/** One plain sentence for the last 7 days. */
export function weekSentence(counts: WeekCounts | null): string {
  if (!counts) return "This week's numbers couldn't be loaded."
  const part = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
  return `In the last 7 days: ${part(counts.signUps, "sign-up", "sign-ups")}, ${part(counts.workspaces, "new workspace", "new workspaces")}, ${part(
    counts.bidsSaved,
    "bid saved",
    "bids saved"
  )} and ${part(counts.quotesSent, "quote sent", "quotes sent")}.`
}

/** Supabase's log page for the sync function, from the project URL. */
export function syncLogsUrl(supabaseUrl: string | undefined): string | null {
  const ref = supabaseUrl?.match(/^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/)?.[1]
  return ref ? `https://supabase.com/dashboard/project/${ref}/functions/sync-tenders/logs` : null
}
