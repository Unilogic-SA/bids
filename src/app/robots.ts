import type { MetadataRoute } from "next"
import { absoluteUrl } from "@/lib/seo"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Account and admin pages have nothing to index; crawlers following
        // sign-in/sign-up links (with ?next=) were a source of CPU-limit failures.
        // Previews never reach this file: the Worker answers their robots.txt
        // with Disallow: / (src/lib/preview-noindex.ts).
        disallow: ["/api/", "/auth/", "/join/", "/sign-in", "/sign-up", "/forgot-password", "/account/", "/workspace", "/admin", "/invitations/"],
      },
      // OpenAI's training crawler made ~40% of all requests and ~79% of
      // CPU-limit failures (30 Nov 2026). ChatGPT search (OAI-SearchBot) and
      // user-initiated fetches (ChatGPT-User) are separate agents and stay allowed.
      { userAgent: "GPTBot", disallow: "/" },
      // Meta's AI training crawler: from 5 December 2026 about 60% of all Worker
      // requests and half of CPU-limit failures. Link previews
      // (facebookexternalhit) and Meta's search indexer are separate agents.
      { userAgent: "meta-externalagent", disallow: "/" },
      // Anthropic's AI training crawler: nearly all CPU-limit failures on 9 and
      // 10 December 2026, in bursts that began within an hour of a deploy, while
      // the edge cache was empty. Claude's search and user fetches
      // (Claude-SearchBot, Claude-User) are separate agents and stay allowed.
      { userAgent: "ClaudeBot", disallow: "/" },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  }
}
