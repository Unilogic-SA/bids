import assert from "node:assert/strict"
import test from "node:test"

import { inboxHref, isLate, parseInboxFilter, waited } from "./admin-inbox"
import { fileProblem, fileSizeText, fileType, newFilePath } from "./files"
import { SERVICE_STATUSES, stageIndex, statusLabel } from "./status"
import { mergeMessages, pollDelay, threadRows, type ServiceMessage } from "./thread"

const message = (id: string, at: string, extra: Partial<ServiceMessage> = {}): ServiceMessage => ({
  id, clientId: null, at, sender: "customer", kind: "text", body: id, quoteId: null, status: null, files: [], ...extra,
})

test("new and older messages join the list once each, in order", () => {
  const a = message("a", "2026-12-13T08:00:00.000001+00:00"), b = message("b", "2026-12-13T08:00:00.000002+00:00"), c = message("c", "2026-12-13T08:05:00+00:00")
  const list = mergeMessages([b], [a, b, c])
  assert.deepEqual(list.map((item) => item.id), ["a", "b", "c"])
  assert.equal(mergeMessages(list, [b, c]), list, "nothing new keeps the same list")
})

test("a conversation reads as days, runs and status lines", () => {
  const rows = threadRows([
    message("1", "2026-12-12T21:00:00+00:00"),
    message("2", "2026-12-12T21:01:00+00:00"),
    // After midnight in Johannesburg, still the 12th in UTC.
    message("3", "2026-12-12T22:30:00+00:00"),
    message("4", "2026-12-12T22:31:00+00:00", { sender: "system", kind: "status", status: "contacted" }),
    message("5", "2026-12-12T22:32:00+00:00", { sender: "team" }),
    message("6", "2026-12-12T22:50:00+00:00", { sender: "team" }),
    message("7", "2026-12-12T22:51:00+00:00", { sender: "system", kind: "status", status: "quoted" }),
  ])
  assert.deepEqual(rows.map((row) => (row.type === "group" ? row.messages.map((item) => item.id).join("+") : row.type)), ["day", "1+2", "day", "3", "event", "5", "6"])
})

test("polling slows down as a conversation goes quiet", () => {
  assert.ok(pollDelay(0) < pollDelay(5 * 60_000) && pollDelay(5 * 60_000) < pollDelay(60 * 60_000))
})

test("files are checked by name and size, and stored under a random name", () => {
  assert.equal(fileType("Certificate.PDF"), "application/pdf")
  assert.equal(fileType("page.html"), null)
  assert.equal(fileProblem({ name: "a.pdf", size: 10 }), null)
  assert.match(fileProblem({ name: "a.exe", size: 10 }) ?? "", /can’t be sent/)
  assert.match(fileProblem({ name: "a.pdf", size: 11 * 1024 * 1024 }) ?? "", /larger than 10 MB/)
  assert.match(fileProblem({ name: "a.pdf", size: 0 }) ?? "", /empty/)
  assert.equal(newFilePath("req", "My photo.JPEG", "id"), "req/id.jpg")
  assert.equal(fileSizeText(1536 * 1024), "1.5 MB")
})

test("both sides' wording covers every status the database allows", async () => {
  const { readFile } = await import("node:fs/promises")
  const migration = await readFile("supabase/migrations/20261213090000_service_space.sql", "utf8")
  const allowed = migration.match(/check \(status in \(([^)]+)\)\)/)![1].match(/'([a-z_]+)'/g)!.map((item) => item.slice(1, -1))
  assert.deepEqual([...allowed].sort(), [...SERVICE_STATUSES].sort())
  for (const status of SERVICE_STATUSES) assert.ok(statusLabel(status, "customer") && statusLabel(status, "team"))
  assert.equal(stageIndex("waiting_on_customer", false), 1)
  assert.equal(stageIndex("waiting_on_customer", true), 3)
})

test("the inbox address round-trips and waits read plainly", () => {
  assert.equal(inboxHref({}), "/admin/requests")
  const filter = { view: "reply" as const, query: "a&b", page: 2 }
  assert.deepEqual(parseInboxFilter(Object.fromEntries(new URL(inboxHref(filter), "https://x.test").searchParams)), filter)
  assert.deepEqual(parseInboxFilter({ view: "nope", page: "-1" }), { view: "open", query: "", page: 1 })
  const now = Date.parse("2026-12-13T12:00:00Z")
  assert.equal(waited("2026-12-13T11:59:50Z", now), "just now")
  assert.equal(waited("2026-12-13T10:30:00Z", now), "1 hour")
  assert.equal(waited("2026-12-11T10:30:00Z", now), "2 days")
  assert.equal(isLate("2026-12-12T11:00:00Z", now), true)
})
