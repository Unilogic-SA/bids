import { BID_STAGES } from "./types"

/** Generation gate prevents delayed requests from a previous identity entering private UI state. */
export class WorkspaceGeneration {
  private generation = 0
  private identity: string | null = null
  scope(identity: string | null) {
    if (identity !== this.identity) {
      this.identity = identity
      this.generation++
    }
    return this.generation
  }
  current(generation: number, identity: string | null) {
    return (
      generation === this.generation &&
      identity === this.identity &&
      identity !== null
    )
  }
  token() {
    return this.generation
  }
  invalidate() {
    this.generation++
  }
}

/**
 * Sheet selection is presentation state, not a new list/filter request.
 * Board links from before the list-only workspace keep working as list links.
 */
export function workspaceListQuery(query: string) {
  const params = new URLSearchParams(query)
  params.delete("bid")
  params.delete("tab")
  params.delete("view")
  for (const stage of BID_STAGES) params.delete(`offset_${stage}`)
  return params.toString()
}

/** One state at a time; a stage chosen in another state starts over. */
export function workspaceStateQuery(
  query: string,
  state: import("./types").WorkspaceFilters["state"]
) {
  const params = new URLSearchParams(workspaceListQuery(query))
  if (state === "active") params.delete("state")
  else params.set("state", state)
  params.delete("stage")
  params.delete("page")
  return params.toString()
}
export function workspacePagination(
  total: number,
  page: number,
  itemCount: number,
  size = 50
) {
  const pages = Math.max(1, Math.ceil(total / size))
  const start = itemCount ? (page - 1) * size + 1 : 0
  return {
    start,
    end: itemCount ? Math.min(total, start + itemCount - 1) : 0,
    pages
  }
}
export function clearWorkspaceFilters(query: string) {
  const params = new URLSearchParams(query)
  for (const name of ["q", "stage", "week", "assignee", "page", "view"]) params.delete(name)
  for (const stage of BID_STAGES) params.delete(`offset_${stage}`)
  return params.toString()
}
