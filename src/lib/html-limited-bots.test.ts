import assert from "node:assert/strict"
import { test } from "node:test"
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots"

import { HTML_LIMITED_BOTS, isHtmlLimitedBot } from "./html-limited-bots"

test("Next's default crawlers stay on the list", () => {
  assert.ok(HTML_LIMITED_BOTS.source.startsWith(HTML_LIMITED_BOT_UA_RE.source))
  for (const ua of ["Mozilla/5.0 (compatible; bingbot/2.0)", "AdsBot-Google", "Google-InspectionTool/1.0", "facebookexternalhit/1.1"]) {
    assert.ok(isHtmlLimitedBot(ua), ua)
  }
})

test("plain Googlebot and the AI search agents are added", () => {
  for (const ua of [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Googlebot-Image/1.0",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; OAI-SearchBot/1.3; +https://openai.com/searchbot)",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +Claude-SearchBot@anthropic.com)",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)",
  ]) {
    assert.ok(isHtmlLimitedBot(ua), ua)
  }
})

test("people and training crawlers keep streamed metadata", () => {
  for (const ua of [
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    "",
  ]) {
    assert.equal(isHtmlLimitedBot(ua), false, ua)
  }
  assert.equal(isHtmlLimitedBot(null), false)
})
