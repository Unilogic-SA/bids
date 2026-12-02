import assert from "node:assert/strict"
import { test } from "node:test"
import { quoteExpiry } from "./expiry"

test("quoteExpiry warns only on sent quotes", () => {
  assert.deepEqual(quoteExpiry({ status: "sent", valid_until: "2026-12-02" }, "2026-12-02"), { text: "Expires today", tone: "warning" })
  assert.deepEqual(quoteExpiry({ status: "sent", valid_until: "2026-12-03" }, "2026-12-02"), { text: "Expires tomorrow", tone: "warning" })
  assert.deepEqual(quoteExpiry({ status: "sent", valid_until: "2026-12-09" }, "2026-12-02"), { text: "Expires in 7 days", tone: "warning" })
  assert.deepEqual(quoteExpiry({ status: "sent", valid_until: "2026-12-01" }, "2026-12-02"), { text: "Expired", tone: "destructive" })
  assert.deepEqual(quoteExpiry({ status: "draft", valid_until: "2026-12-01" }, "2026-12-02"), { text: "", tone: "muted" })
  assert.equal(quoteExpiry({ status: "sent", valid_until: null }, "2026-12-02"), null)
})
