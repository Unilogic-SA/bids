import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"
import { ACCOUNT_CACHE_HEADERS } from "@/lib/auth/session"
import {
  quotesClient,
  readBidOptions,
  readBidQuoteMap,
  readBidQuotes,
  readQuote,
  readQuoteClients,
  readQuoteContext,
  readQuoteListSettings,
  readQuoteProfile,
  readQuoteStats,
  readQuotes
} from "@/lib/quotes/query"
import { quoteListParamsSchema } from "@/lib/quotes/validation"

export const dynamic = "force-dynamic"

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: ACCOUNT_CACHE_HEADERS })

/**
 * Quotes for the selected workspace.
 * - `?company=<id>`: the list (`q`, `status`, `page`).
 * - `?company=<id>&quote=<id>`: one quote with the profile used to price and
 *   print it, its other revisions, its bid and the saved clients.
 * - `?company=<id>&settings=1`: the quote profile and saved clients.
 * - `?company=<id>&bid=<id>`: quotes linked to one bid.
 * - `?company=<id>&bids=1`: bids a quote can be linked to.
 * - `?company=<id>&bidQuotes=1`: the latest quote on each bid.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const companyId = params.get("company") || ""
  if (!z.uuid().safeParse(companyId).success) return json({ message: "Select a workspace." }, 400)
  const quoteId = params.get("quote")
  if (quoteId && !z.uuid().safeParse(quoteId).success) return json({ message: "Invalid quote." }, 400)
  const bidId = params.get("bid")
  if (bidId && !z.uuid().safeParse(bidId).success) return json({ message: "Invalid bid." }, 400)
  try {
    const client = await quotesClient(companyId)
    if (!client) return json({ message: "Quotes are not available in this workspace." }, 403)
    if (quoteId) {
      const [quote, profile, clients] = await Promise.all([readQuote(client, quoteId), readQuoteProfile(client), readQuoteClients(client)])
      if (!quote) return json({ message: "This quote was not found." }, 404)
      return json({ quote, profile, clients, ...(await readQuoteContext(client, quote)), owner: client.owner })
    }
    if (bidId) return json({ quotes: await readBidQuotes(client, bidId) })
    if (params.get("bidQuotes") === "1") return json({ quotes: await readBidQuoteMap(client) })
    if (params.get("bids") === "1") return json({ bids: await readBidOptions(client) })
    if (params.get("settings") === "1") {
      const [profile, clients] = await Promise.all([readQuoteProfile(client), readQuoteClients(client)])
      return json({ profile, clients, owner: client.owner })
    }
    const list = quoteListParamsSchema.parse({
      q: (params.get("q") || "").trim(),
      status: params.get("status") || "all",
      page: params.get("page") || "1"
    })
    const [page, settings, stats] = await Promise.all([readQuotes(client, list), readQuoteListSettings(client), readQuoteStats(client)])
    return json({ ...page, ...settings, stats, owner: client.owner })
  } catch {
    return json({ message: "Quotes could not be loaded. Please retry." }, 503)
  }
}
