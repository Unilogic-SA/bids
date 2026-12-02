import assert from "node:assert/strict"
import { test } from "node:test"
import { quoteExpiry, quoteStats, type QuoteStatRow } from "./stats"

const row = (o: Partial<QuoteStatRow>): QuoteStatRow => ({ number: 1, revision: 1, status: "draft", valid_until: "2026-12-31", total_cents: 100_00, updated_at: "2026-12-02T08:00:00Z", ...o })

test("quoteStats counts only the latest revision of each quote", () => {
  const stats = quoteStats([row({ number: 1, revision: 1, status: "sent" }), row({ number: 1, revision: 2, status: "draft" })], "2026-12-02")
  assert.equal(stats.openCount, 0)
})

test("quoteStats sums open, expiring, accepted this month and win rate", () => {
  const stats = quoteStats(
    [
      row({ number: 1, status: "sent", total_cents: 500_00, valid_until: "2026-12-05" }),
      row({ number: 2, status: "sent", total_cents: 300_00, valid_until: "2027-01-31" }),
      row({ number: 3, status: "sent", total_cents: 900_00, valid_until: "2026-11-30" }),
      row({ number: 4, status: "accepted", total_cents: 1000_00, updated_at: "2026-12-01T10:00:00Z" }),
      row({ number: 5, status: "accepted", total_cents: 2000_00, updated_at: "2026-11-30T22:30:00Z" }),
      row({ number: 6, status: "declined" })
    ],
    "2026-12-02"
  )
  assert.equal(stats.openCents, 800_00)
  assert.equal(stats.openCount, 2)
  assert.equal(stats.expiringCount, 1)
  // 30 Nov 22:30 UTC is 1 Dec in South Africa.
  assert.equal(stats.acceptedMonthCount, 2)
  assert.equal(stats.acceptedMonthCents, 3000_00)
  assert.equal(Math.round(stats.winRate ?? 0), 67)
})

test("quoteStats has no win rate before any decision", () => {
  assert.equal(quoteStats([row({ status: "sent" })], "2026-12-02").winRate, null)
})

test("quoteExpiry warns only on sent quotes", () => {
  assert.deepEqual(quoteExpiry({ status: "sent", valid_until: "2026-12-02" }, "2026-12-02"), { text: "Expires today", tone: "warning" })
  assert.deepEqual(quoteExpiry({ status: "sent", valid_until: "2026-12-03" }, "2026-12-02"), { text: "Expires tomorrow", tone: "warning" })
  assert.deepEqual(quoteExpiry({ status: "sent", valid_until: "2026-12-09" }, "2026-12-02"), { text: "Expires in 7 days", tone: "warning" })
  assert.deepEqual(quoteExpiry({ status: "sent", valid_until: "2026-12-01" }, "2026-12-02"), { text: "Expired", tone: "destructive" })
  assert.deepEqual(quoteExpiry({ status: "draft", valid_until: "2026-12-01" }, "2026-12-02"), { text: "", tone: "muted" })
  assert.equal(quoteExpiry({ status: "sent", valid_until: null }, "2026-12-02"), null)
})
