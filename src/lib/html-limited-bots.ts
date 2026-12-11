// User agents that get metadata (<title>, description, canonical, robots) in
// the <head> of the first HTML, instead of streamed into the body later.
//
// Next.js 16 streams metadata on dynamic pages: the body is sent first and the
// tags arrive inside it, unless the user agent matches `htmlLimitedBots`.
// Next's default list covers Bingbot and Google crawlers named like
// "AdsBot-Google" or "Google-InspectionTool", but not plain Googlebot or the AI
// search agents. Search Console showed Google indexing the force-dynamic
// province pages with no declared canonical (11 December 2026), so those agents
// are added here. Next's own pattern is imported rather than copied, so it stays
// current when Next is upgraded.
//
// Never widen this to every visitor (/.*/): people would then wait for the
// collection query before the page starts to render.
//
// Used by next.config.ts (which agents Next renders blocking) and by the edge
// cache (src/lib/edge-cache.ts), which keeps a separate copy for these agents
// so a streamed copy made for a person is never served to a crawler.
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots"

const SEARCH_AGENTS = [
  "Googlebot",
  "Googlebot-Image",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "Claude-SearchBot",
  "Claude-User",
]

export const HTML_LIMITED_BOTS = new RegExp(
  `${HTML_LIMITED_BOT_UA_RE.source}|${SEARCH_AGENTS.join("|")}`,
  "i"
)

export function isHtmlLimitedBot(userAgent: string | null | undefined) {
  return Boolean(userAgent) && HTML_LIMITED_BOTS.test(userAgent as string)
}
