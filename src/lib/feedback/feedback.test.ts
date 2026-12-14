import assert from "node:assert/strict"
import { test } from "node:test"

import { feedbackPage, feedbackSchema } from "./feedback"

const input = { message: "  More filters please ", page: "/workspace?bid=1#top", companyId: null, clientId: "00000000-0000-4000-8000-000000000001" }

test("feedback is trimmed and keeps only the page's path", () => {
  const parsed = feedbackSchema.parse(input)
  assert.equal(parsed.message, "More filters please")
  assert.equal(parsed.page, "/workspace")
})

test("empty and very long feedback is refused with a reason", () => {
  assert.equal(feedbackSchema.safeParse({ ...input, message: "   " }).error?.issues[0].message, "Write something first.")
  assert.equal(feedbackSchema.safeParse({ ...input, message: "x".repeat(2001) }).error?.issues[0].message, "Keep it under 2,000 characters.")
})

test("only a path on this site is kept", () => {
  assert.equal(feedbackPage("//evil.example/x"), null)
  assert.equal(feedbackPage("https://evil.example"), null)
  assert.equal(feedbackPage(null), null)
  assert.equal(feedbackPage("/" + "x".repeat(400))?.length, 300)
})
