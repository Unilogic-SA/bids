// LOOK ONLY: made-up data for a Preview. Never merge.
import type { Quote, QuoteStatus } from "@/lib/quotes/types"
import type { BidFile } from "@/lib/workspace/files"
const C = "11111111-1111-4111-8111-111111111111"
const BID = (n: number) => `22222222-2222-4222-8222-22222222222${n}`
const QID = (n: number) => `33333333-3333-4333-8333-33333333333${n}`
type Store = { quotes: Quote[]; files: (BidFile & { bid_id: string })[]; mode: string; log: string[] }
const line = (item: string, price: number) => ({ id: crypto.randomUUID(), item, description: "", quantity: 2, unit_cost_cents: price * 0.8, unit_price_cents: price, markup_percent: 25, pricing: "tier" as const })
const quote = (n: number, patch: Partial<Quote> = {}): Quote => ({
  id: QID(n), company_id: C, number: 110950 + n, status: "draft", issue_date: "2026-12-25", valid_until: "2027-02-10", subject: `RFQ ${n}/2026 – Supply of laptops`, client_name: "Example Municipality", client_email: "buyer@example.com", client_address: "", notes: "", vat_rate: 15,
  lines: [line("Laptop", 1250000)], cost_cents: 2000000, subtotal_cents: 2500000, vat_cents: 375000, total_cents: 2875000, sent_at: null, workspace_bid_id: BID(n), revision: 1, version: 1, created_at: "2026-12-25T05:00:00Z", updated_at: "2026-12-25T05:00:00Z", ...patch
})
const fresh = (): Store => ({
  quotes: [quote(1), quote(2), quote(3, { workspace_bid_id: null }), quote(4, { client_name: "" }), quote(5, { status: "accepted", sent_at: "2026-12-20T08:00:00Z" }), quote(6)],
  files: [], mode: "normal", log: []
})
const KEY = "harness"
let store: Store = fresh()
export const blobs = new Map<string, string>()
const stored = new Map<string, number>()
if (typeof window !== "undefined") {
  try { store = JSON.parse(sessionStorage.getItem(KEY)!) ?? store } catch {}
}
const keep = () => { sessionStorage.setItem(KEY, JSON.stringify(store)); draw() }
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
export const mode = () => store.mode
const profile = { company_id: C, business_name: "Example Traders", registration_number: "2020/000000/07", vat_number: "4000000000", email: "hello@example.com", phone: "", address: "", logo_data_url: null, next_number: 110960, validity_days: 30, vat_registered: true, vat_rate: 15, markup_tiers: [{ up_to: null, percent: 25 }], tier_floor: true, round_to_rand: true, low_margin_percent: 10, payment_details: "", default_notes: "" }
const say = (text: string) => { store.log.push(text); keep() }

export async function saveQuote(id: string, version: number, patch: Partial<Quote>) {
  await wait(500)
  const now = store.quotes.find((entry) => entry.id === id)
  if (!now) return { ok: false as const, code: "conflict" as const, message: "This quote was deleted." }
  if (store.mode === "offline") throw new Error("offline")
  if (now.version !== version) return { ok: false as const, code: "conflict" as const, message: "Someone else changed this quote.", quote: now }
  const status = (patch.status ?? now.status) as QuoteStatus
  const next: Quote = { ...now, ...patch, version: version + 1, sent_at: status === "draft" ? null : (now.sent_at ?? new Date().toISOString()), updated_at: new Date().toISOString() }
  const subtotal = next.lines.reduce((sum, row) => sum + Math.round(row.quantity * row.unit_price_cents), 0)
  next.subtotal_cents = subtotal; next.vat_cents = Math.round(subtotal * 0.15); next.total_cents = subtotal + next.vat_cents
  store.quotes = store.quotes.map((entry) => (entry.id === id ? next : entry))
  say(`${next.number} → ${next.status} v${next.version} total ${next.total_cents / 100}`)
  if (store.mode === "lost reply") { store.mode = "normal"; keep(); throw new Error("lost") }
  return { ok: true as const, quote: next }
}
export async function requestFile(bidId: string, file: { id: string; name: string; size: number }) {
  await wait(store.mode === "slow" ? 6000 : 300)
  if (store.mode === "full bid") return { ok: false as const, message: "A bid can hold 50 files. Delete one to add another." }
  if (stored.has(file.id)) return { ok: false as const, message: "Didn’t upload. Try again." }
  return { ok: true as const, url: file.id, type: "application/pdf" }
}
export async function put(url: string, file: File) {
  await wait(300)
  if (store.mode === "upload fails") return false
  stored.set(url, file.size); blobs.set(url, URL.createObjectURL(file))
  return true
}
export async function addFile(bidId: string, id: string, name: string) {
  await wait(300)
  const had = store.files.find((file) => file.id === id)
  if (had) { say(`same file again: ${name}`); return { ok: true as const, file: had } }
  if (!stored.has(id)) return { ok: false as const, message: "Didn’t upload. Try again." }
  const file = { id, name, extension: "pdf", size_bytes: stored.get(id)!, created_by: "u1", created_at: new Date().toISOString(), bid_id: bidId }
  store.files.unshift(file); say(`file on bid ${bidId.at(-1)}: ${name} ${file.size_bytes} bytes`)
  return { ok: true as const, file }
}
export async function removeFile(id: string) {
  await wait(200)
  const file = store.files.find((entry) => entry.id === id)
  store.files = store.files.filter((entry) => entry.id !== id); say(`removed ${file?.name}`)
  return { ok: true as const }
}
function draw() {
  let box = document.getElementById("harness")
  if (!box) {
    box = document.createElement("div"); box.id = "harness"
    box.style.cssText = "position:fixed;left:0;bottom:0;z-index:9999;background:#ffe;color:#000;font:11px monospace;padding:6px;max-width:430px;max-height:45vh;overflow:auto;border:1px solid #aa0"
    box.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement).closest("button")
      if (!button) return
      if (button.textContent === "reset") { store = fresh(); keep(); location.reload() } else { store.mode = button.textContent!; keep() }
    })
    document.body.appendChild(box)
  }
  box.innerHTML = `<b>LOOK ONLY · mode: ${store.mode}</b><br>${["normal", "slow", "full bid", "upload fails", "read fails", "offline", "lost reply", "reset"].map((name) => `<button style="border:1px solid;margin:1px;padding:0 4px">${name}</button>`).join("")}<br>FILES ${store.files.length}<br>${store.files.map((file) => `${blobs.has(file.id) ? `<a style="color:blue" target="_blank" href="${blobs.get(file.id)}">` : "<a>"}bid ${file.bid_id.at(-1)}: ${file.name}</a>`).join("<br>")}<br>LOG<br>${store.log.slice(-8).join("<br>")}`
}
if (typeof window !== "undefined") {
  const real = window.fetch.bind(window)
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
  window.fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.href)
    if (url.origin !== location.origin || !url.pathname.startsWith("/api/")) return real(input, init)
    await wait(150)
    const params = url.searchParams
    if (url.pathname === "/api/account/session") {
      const workspace = { id: C, name: "Example Traders", role: "owner", quotesEnabled: true }
      return json({ status: "signed-in", user: { id: "u1", email: "person@example.com" }, profile: { displayName: "Example Person", avatarUrl: null }, workspace, workspaces: [workspace], invitationsEnabled: false })
    }
    if (url.pathname === "/api/workspace/quotes") {
      const one = params.get("quote")
      if (one) {
        const found = store.quotes.find((entry) => entry.id === one)
        return found ? json({ quote: found, profile, clients: [], revisions: [], bid: found.workspace_bid_id ? { id: found.workspace_bid_id, title: "Supply of laptops", tender_no: "RFQ", buyer_name: "Example Municipality", closing_at: "2027-01-12T10:00:00Z", stage: "submitted", outcome: null, version: 1 } : null, owner: true }) : json({}, 404)
      }
      const ids = params.get("ids")?.split(",")
      if (ids) {
        const picked = store.quotes.filter((entry) => ids.includes(entry.id))
        return store.mode === "read fails" && picked.some((entry) => entry.status !== "draft") ? json({}, 500) : json({ quotes: picked, profile, closings: {} })
      }
      if (params.has("bids")) return json({ bids: [] })
      if (params.has("bidQuotes")) return json({ quotes: {} })
      if (params.has("settings")) return json({ profile, clients: [], owner: true })
      if (params.has("page")) return json({ items: store.quotes, total: store.quotes.length, lowMarginPercent: 10, configured: true, owner: true })
      return json({ quotes: [] })
    }
    return json({}, 404)
  }
  if (document.body) setTimeout(draw, 1500)
  else window.addEventListener("load", () => setTimeout(draw, 1500))
}
