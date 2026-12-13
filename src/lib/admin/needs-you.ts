/**
 * Which rows Home's "Needs a look" list shows. A row appears only when something
 * needs action, and each has one action. People waiting for a reply have their
 * own list. Pure, so the rules are tested.
 */

export type NeedsYouFacts = {
  feed: { needsLook: boolean; title: string; detail: string }
  failedInvitations: number | null
  lastPublish: { status: "committed" | "checking" | "merged" | "live" | "failed"; error: string | null } | null
  /** Saved drafts, not part of a publish, last saved more than a day ago. */
  staleDrafts: number
}

export type NeedsYouRow = {
  id: "feed" | "invitations" | "publish-failed" | "drafts"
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
      action: { label: "Open Tenders", href: "/admin/tenders" },
    })
  }

  if (facts.failedInvitations && facts.failedInvitations > 0) {
    rows.push({
      id: "invitations",
      title: facts.failedInvitations === 1 ? "1 invitation email didn't send" : `${facts.failedInvitations} invitation emails didn't send`,
      detail: "The people invited haven't received them.",
      action: { label: "See workspaces", href: "/admin/workspaces" },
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

export type WeekCounts = { requests: number; signUps: number; workspaces: number; bidsSaved: number; quotesSent: number }

/** The last 7 days, in the order they matter. */
export function weekFacts(counts: WeekCounts) {
  return [
    { label: "Service requests", value: counts.requests },
    { label: "Sign-ups", value: counts.signUps },
    { label: "New workspaces", value: counts.workspaces },
    { label: "Bids saved", value: counts.bidsSaved },
    { label: "Quotes customers sent", value: counts.quotesSent },
  ]
}

/** Supabase's log page for the sync function, from the project URL. */
export function syncLogsUrl(supabaseUrl: string | undefined): string | null {
  const ref = supabaseUrl?.match(/^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/)?.[1]
  return ref ? `https://supabase.com/dashboard/project/${ref}/functions/sync-tenders/logs` : null
}
