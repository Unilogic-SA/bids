import "server-only"

import type { ServiceClient } from "@/lib/admin/guard"
import { countFailedInvitations, countServiceRequests } from "@/lib/services/admin"

import type { NeedsYouFacts, WeekCounts } from "./needs-you"

const DAY_MS = 24 * 60 * 60 * 1000

/** Home's counts, read with the service role. Counts only (head: true), never rows of customer content. */
export async function loadAdminOverview(service: ServiceClient, now = new Date()) {
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS).toISOString()
  const dayAgo = new Date(now.getTime() - DAY_MS).toISOString()

  // Same queries as the Requests page, so the counts match its rows.
  const [newRequests, failedInvitations, staleDrafts, lastPublish, signUps, workspaces, bidsSaved, quotesSent] = await Promise.all([
    countServiceRequests(service, { status: "new", service: null }),
    countFailedInvitations(service, now),
    service.from("content_drafts").select("id", { count: "exact", head: true }).is("publish_id", null).lt("updated_at", dayAgo),
    service.from("content_publishes").select("status, error").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    service.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", weekAgo),
    service.from("companies").select("id", { count: "exact", head: true }).gte("created_at", weekAgo),
    service.from("workspace_bids").select("id", { count: "exact", head: true }).gte("created_at", weekAgo),
    service.from("workspace_quotes").select("id", { count: "exact", head: true }).gte("sent_at", weekAgo),
  ])

  const facts: Omit<NeedsYouFacts, "feed"> = {
    newRequests: newRequests ?? 0,
    failedInvitations,
    staleDrafts: staleDrafts.error ? 0 : (staleDrafts.count ?? 0),
    lastPublish: lastPublish.error || !lastPublish.data ? null : (lastPublish.data as NeedsYouFacts["lastPublish"]),
  }
  const weekFailed = [signUps, workspaces, bidsSaved, quotesSent].some((result) => result.error)
  const week: WeekCounts | null = weekFailed
    ? null
    : { signUps: signUps.count ?? 0, workspaces: workspaces.count ?? 0, bidsSaved: bidsSaved.count ?? 0, quotesSent: quotesSent.count ?? 0 }

  return { facts, week, requestsFailed: newRequests === null }
}
