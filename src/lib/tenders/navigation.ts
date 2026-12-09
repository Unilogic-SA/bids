import {
  DEFAULT_LISTING_SORT,
  isIndustryFilter,
  isListingSort,
  isRegion,
  isTenderTypeFilter,
  INDUSTRY_FILTERS,
  REGION_OPTIONS,
  TENDER_TYPE_FILTERS,
} from "@/lib/tenders/filters"
import type { ListingSearchParams } from "@/lib/tenders/types"

export const LISTING_PAGE_SIZE = 12

export function parseListingSearchParams(
  input: Record<string, string | string[] | undefined>
): ListingSearchParams {
  const region = readParam(input.region)
  const industry = readParam(input.industry)
  const tenderType = readParam(input.type) || readParam(input.tender_type)
  const sort = readParam(input.sort)
  const q = sanitizeFreeText(readParam(input.q))

  return {
    q,
    region: isRegion(region) ? region : undefined,
    buyer: sanitizeFreeText(readParam(input.buyer)),
    industry: isIndustryFilter(industry) ? industry : undefined,
    tenderType: isTenderTypeFilter(tenderType) ? tenderType : undefined,
    sort: isListingSort(sort) ? sort : q ? "relevance" : DEFAULT_LISTING_SORT,
    sortExplicit: isListingSort(sort),
    page: parsePage(readParam(input.page)),
  }
}

export function buildListingHref(
  params: ListingSearchParams,
  patch: Partial<ListingSearchParams> = {}
) {
  const next = new URLSearchParams()
  const merged = { ...params, ...patch }
  const sortExplicit = patch.sortExplicit ?? (
    patch.sort !== undefined ? true : params.sortExplicit ?? false
  )

  appendParam(next, "q", merged.q)
  appendParam(next, "region", merged.region)
  appendParam(next, "buyer", merged.buyer)
  appendParam(next, "industry", merged.industry)
  appendParam(next, "type", merged.tenderType)
  appendParam(
    next,
    "sort",
    sortExplicit ? merged.sort : undefined
  )
  appendParam(
    next,
    "page",
    merged.page && merged.page > 1 ? String(merged.page) : undefined
  )

  const query = next.toString()
  return query ? `/?${query}` : "/"
}

export type ActiveListingFilter = {
  key: "q" | "region" | "buyer" | "industry" | "tenderType"
  label: string
  /** Same listing without this filter, back on page 1, as the sidebar does. */
  removeHref: string
}

/** Active Discover filters, in sidebar order, each with a link that removes it. */
export function getActiveListingFilters(
  params: ListingSearchParams,
  buildHref: typeof buildListingHref = buildListingHref
): ActiveListingFilter[] {
  const active: ActiveListingFilter[] = []
  const remove = (patch: Partial<ListingSearchParams>) => buildHref(params, { ...patch, page: 1 })

  if (params.q)
    active.push({
      key: "q",
      label: `“${params.q}”`,
      // Best match only makes sense with keywords, so fall back to the default order.
      removeHref: remove(
        params.sort === "relevance" ? { q: undefined, sortExplicit: false } : { q: undefined }
      ),
    })
  if (params.region)
    active.push({
      key: "region",
      label: labelFor(REGION_OPTIONS, params.region),
      removeHref: remove({ region: undefined }),
    })
  if (params.buyer)
    active.push({
      key: "buyer",
      label: `Buyer: ${params.buyer}`,
      removeHref: remove({ buyer: undefined }),
    })
  if (params.industry)
    active.push({
      key: "industry",
      label: labelFor(INDUSTRY_FILTERS, params.industry),
      removeHref: remove({ industry: undefined }),
    })
  if (params.tenderType)
    active.push({
      key: "tenderType",
      label: labelFor(TENDER_TYPE_FILTERS, params.tenderType),
      removeHref: remove({ tenderType: undefined }),
    })

  return active
}

/** Drops every filter but keeps an explicit sort, unless it needs keywords. */
export function buildClearedListingHref(
  params: ListingSearchParams,
  buildHref: typeof buildListingHref = buildListingHref
) {
  const keepSort = params.sortExplicit && params.sort !== "relevance"
  return buildHref(
    { sort: params.sort, sortExplicit: keepSort, page: 1 },
  )
}

function labelFor(options: ReadonlyArray<{ value: string; label: string }>, value: string) {
  return options.find((option) => option.value === value)?.label || value
}

export function getDefaultListingSort(q?: string): ListingSearchParams["sort"] {
  return q ? "relevance" : DEFAULT_LISTING_SORT
}

/** Header search uses the active Discover filters, including safe detail returns. */
export function parseHeaderSearchParams(
  pathname: string,
  input: Record<string, string | string[] | undefined>
): ListingSearchParams {
  if (pathname === "/") return { ...parseListingSearchParams(input), page: 1 }
  if (pathname.startsWith("/tenders/")) {
    const returnHref = parseListingReturnHref(input.from)
    const query = returnHref.split("#", 1)[0].slice(2)
    return { ...parseListingSearchParams(Object.fromEntries(new URLSearchParams(query))), page: 1 }
  }
  return parseListingSearchParams({})
}

export function buildTenderDetailHref(
  detailPath: string,
  listingParams: ListingSearchParams,
  resultPosition: number
) {
  const returnTo = `${buildListingHref(listingParams)}#${buildTenderResultId(resultPosition)}`
  const separator = detailPath.includes("?") ? "&" : "?"

  return `${detailPath}${separator}from=${encodeURIComponent(returnTo)}`
}

export function buildTenderResultId(position: number) {
  return `tender-result-${position}`
}

export function parseListingReturnHref(value: string | string[] | undefined) {
  const returnTo = readParam(value)
  if (returnTo === "/") return returnTo
  if (!returnTo?.startsWith("/?") && !returnTo?.startsWith("/#")) return "/"

  const [pathAndQuery, hash] = returnTo.split("#", 2)
  const query = pathAndQuery === "/" ? "" : pathAndQuery.slice(2)
  const rawParams = Object.fromEntries(new URLSearchParams(query))
  const listingHref = buildListingHref(parseListingSearchParams(rawParams))

  if (!hash || !isTenderResultId(hash)) return listingHref

  return `${listingHref}#${hash}`
}

function isTenderResultId(value: string) {
  const match = /^tender-result-(\d+)$/.exec(value)
  if (!match) return false

  const position = Number(match[1])
  return position >= 1 && position <= LISTING_PAGE_SIZE
}

function readParam(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0] || undefined
  return value || undefined
}

function parsePage(value?: string) {
  const page = Number(value || "1")
  if (!Number.isFinite(page) || page < 1) return 1
  return Math.floor(page)
}

function sanitizeFreeText(value?: string) {
  return value?.replace(/[%*,()]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100) || undefined
}

function appendParam(
  params: URLSearchParams,
  key: string,
  value?: string | number
) {
  if (value === undefined || value === null || value === "") return
  params.set(key, String(value))
}
