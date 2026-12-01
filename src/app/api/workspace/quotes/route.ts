import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"
import { ACCOUNT_CACHE_HEADERS } from "@/lib/auth/session"
import { quotesClient, readQuote, readQuoteListSettings, readQuoteProfile, readQuotes } from "@/lib/quotes/query"
import { quoteListParamsSchema } from "@/lib/quotes/validation"

export const dynamic = "force-dynamic"

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: ACCOUNT_CACHE_HEADERS })

/**
 * Quotes for the selected workspace.
 * - `?company=<id>`: the list (`q`, `status`, `page`).
 * - `?company=<id>&quote=<id>`: one quote with the profile used to price and print it.
 * - `?company=<id>&settings=1`: the quote profile.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const companyId = params.get("company") || ""
  if (!z.uuid().safeParse(companyId).success) return json({ message: "Select a workspace." }, 400)
  const quoteId = params.get("quote")
  if (quoteId && !z.uuid().safeParse(quoteId).success) return json({ message: "Invalid quote." }, 400)
  try {
    const client = await quotesClient(companyId)
    if (!client) return json({ message: "Quotes are not available in this workspace." }, 403)
    if (quoteId) {
      const [quote, profile] = await Promise.all([readQuote(client, quoteId), readQuoteProfile(client)])
      return quote ? json({ quote, profile, owner: client.owner }) : json({ message: "This quote was not found." }, 404)
    }
    if (params.get("settings") === "1") return json({ profile: await readQuoteProfile(client), owner: client.owner })
    const list = quoteListParamsSchema.parse({
      q: (params.get("q") || "").trim(),
      status: params.get("status") || "all",
      page: params.get("page") || "1"
    })
    const [page, settings] = await Promise.all([readQuotes(client, list), readQuoteListSettings(client)])
    return json({ ...page, ...settings, owner: client.owner })
  } catch {
    return json({ message: "Quotes could not be loaded. Please retry." }, 503)
  }
}
