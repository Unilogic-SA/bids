import { INDUSTRY_FILTERS, REGION_OPTIONS } from "./filters"

// Aggregates over the open catalogue for Browse and the directory fact panels.
// Only facts the feed already carries: province, buyer, category and dates.

export type MarketRow = {
  province: string | null
  buyer_name: string | null
  industry: string | null
  closing_at: string | null
  published_at: string | null
}

export type MarketCount = { open: number; closingThisWeek: number }

const DAY_MS = 86_400_000
const WEEK_MS = 7 * DAY_MS

function tally<K>(map: Map<K, MarketCount>, key: K, closingSoon: boolean) {
  const entry = map.get(key) ?? { open: 0, closingThisWeek: 0 }
  entry.open += 1
  if (closingSoon) entry.closingThisWeek += 1
  map.set(key, entry)
}

function byOpenDesc<T extends MarketCount & { name: string }>(left: T, right: T) {
  return right.open - left.open || left.name.localeCompare(right.name, "en-ZA")
}

const categoryByRaw = new Map(
  INDUSTRY_FILTERS.flatMap((option) => option.rawValues.map((raw) => [raw, option] as const))
)

export function categoryFor(industry?: string | null) {
  return industry ? categoryByRaw.get(industry.trim()) ?? null : null
}

function isClosingThisWeek(row: MarketRow, now: number) {
  const closing = row.closing_at ? Date.parse(row.closing_at) : Number.NaN
  return Number.isFinite(closing) && closing > now && closing - now <= WEEK_MS
}

export function summarizeMarket(rows: MarketRow[], now = Date.now()) {
  const provinces = new Map<string, MarketCount>()
  const categories = new Map<string, MarketCount>()
  const buyers = new Map<string, MarketCount>()
  let closingThisWeek = 0

  for (const row of rows) {
    const soon = isClosingThisWeek(row, now)
    if (soon) closingThisWeek += 1
    const province = row.province?.trim()
    if (province) tally(provinces, province, soon)
    const category = categoryFor(row.industry)
    if (category) tally(categories, category.value, soon)
    const buyer = row.buyer_name?.trim()
    if (buyer) tally(buyers, buyer, soon)
  }

  const empty = { open: 0, closingThisWeek: 0 }
  return {
    total: rows.length,
    closingThisWeek,
    buyerCount: buyers.size,
    provinces: REGION_OPTIONS.map((option) => ({
      name: option.label,
      ...(provinces.get(option.value) ?? empty),
    })).sort(byOpenDesc),
    categories: INDUSTRY_FILTERS.map((option) => ({
      name: option.label,
      value: option.value,
      ...(categories.get(option.value) ?? empty),
    })).sort(byOpenDesc),
    buyers: [...buyers].map(([name, count]) => ({ name, ...count })).sort(byOpenDesc),
  }
}

export type MarketSummary = ReturnType<typeof summarizeMarket>

/** Facts for one province or buyer page. */
export function summarizeCollection(rows: MarketRow[], now = Date.now()) {
  const market = summarizeMarket(rows, now)
  const publishedThisWeek = rows.filter((row) => {
    const published = row.published_at ? Date.parse(row.published_at) : Number.NaN
    return Number.isFinite(published) && published <= now && now - published <= WEEK_MS
  }).length
  const responseDays = rows
    .map((row) => {
      const published = row.published_at ? Date.parse(row.published_at) : Number.NaN
      const closing = row.closing_at ? Date.parse(row.closing_at) : Number.NaN
      return Number.isFinite(published) && Number.isFinite(closing) && closing > published
        ? Math.round((closing - published) / DAY_MS)
        : null
    })
    .filter((days): days is number => days !== null)
    .sort((left, right) => left - right)

  return {
    open: market.total,
    closingThisWeek: market.closingThisWeek,
    publishedThisWeek,
    buyerCount: market.buyerCount,
    medianResponseDays: responseDays.length ? responseDays[Math.floor(responseDays.length / 2)] : null,
    topCategories: market.categories.filter((item) => item.open > 0).slice(0, 4),
    topBuyers: market.buyers.slice(0, 4),
  }
}

export type CollectionSummary = ReturnType<typeof summarizeCollection>
