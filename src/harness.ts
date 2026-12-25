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
const results: string[] = []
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
  await wait(store.mode === "slow" ? 2500 : 300)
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
      if (button.textContent === "auto list") void autoList()
      else if (button.textContent === "auto editor") void autoEditor()
      else if (button.textContent === "reset") { store = fresh(); keep(); location.reload() } else { store.mode = button.textContent!; keep() }
    })
    document.body.appendChild(box)
  }
  box.innerHTML = `<b>LOOK ONLY · mode: ${store.mode}</b><br>${["normal", "slow", "full bid", "upload fails", "read fails", "offline", "lost reply", "reset", "auto list", "auto editor"].map((name) => `<button style="border:1px solid;margin:1px;padding:0 4px">${name}</button>`).join("")}<br>FILES ${store.files.length}<br>${store.files.map((file) => `${blobs.has(file.id) ? `<a style="color:blue" target="_blank" href="${blobs.get(file.id)}">` : "<a>"}bid ${file.bid_id.at(-1)}: ${file.name}</a>`).join("<br>")}<br>LOG<br>${store.log.slice(-8).join("<br>")}<br>RESULT<pre style="white-space:pre-wrap">${results.join("\n")}</pre>`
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

// Clicks through every case and writes down what the toasts said and what is on the bids.
const $ = (selector: string) => document.querySelector<HTMLElement>(selector)
const byText = (scope: string, text: string) => [...document.querySelectorAll<HTMLElement>(scope)].find((node) => node.textContent?.trim().startsWith(text) && !node.hasAttribute("disabled"))
async function until<T>(find: () => T | null | undefined | false, ms = 5000): Promise<T | null> {
  for (let left = ms; left > 0; left -= 50) { const found = find(); if (found) return found; await wait(50) }
  return null
}
const toasts = () => [...document.querySelectorAll<HTMLElement>("[data-sonner-toast]:not([data-removed=true])")].map((node) => [...node.querySelectorAll("[data-title],[data-description],button")].map((part) => part.textContent).join(" | "))
let heard: string[] = []
let last = ""
const listen = () => { const now = toasts().join(" + "); if (now !== last) { last = now; heard.push(now || "(gone)") } }
const open = (trigger: HTMLElement) => { trigger.focus(); trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })) }
async function pick(trigger: () => HTMLElement | null | undefined, status: string) {
  const button = await until(() => { const found = trigger(); return found && !found.hasAttribute("disabled") ? found : null })
  if (!button) return results.push("  !! no trigger")
  open(button)
  const item = await until(() => byText("[role=menuitem]", status))
  if (!item) return results.push(`  !! no ${status}`)
  item.click()
}
const confirm = async (text: string) => { const button = await until(() => byText("[role=dialog] button", text)); if (button) button.click(); else results.push(`  !! no ${text}`) }
const rowStatus = (n: number) => () => $(`button[aria-label="Change status for quote ${110950 + n}"]`)
const toastButton = (text: string) => until(() => byText("[data-sonner-toast] button", text), 8000)
async function run(name: string, mode: string, act: () => Promise<unknown>, settle = 2500) {
  store = { ...fresh(), mode }; stored.clear(); keep()
  byText("main button", "Refresh")?.click(); await wait(500)
  heard = []; last = toasts().join(" + ")
  const timer = setInterval(listen, 40)
  await act(); await wait(settle); clearInterval(timer)
  results.push(`# ${name} [${store.log.length} changes]`, ...heard.map((line) => `  ${line}`), `  = ${store.quotes.map((entry) => entry.status[0]).join("")} files: ${store.files.map((file) => `${file.bid_id.at(-1)}:${file.name}`).join(", ") || "none"}`)
  for (const node of document.querySelectorAll<HTMLElement>("[data-sonner-toast] button")) if (node.textContent === "Dismiss") node.click()
  await until(() => !toasts().length, 7000); keep()
}
const send = async (n: number) => { await pick(rowStatus(n), "Sent"); await confirm("Mark as sent") }
async function autoList() {
  results.length = 0
  await run("warm up", "normal", async () => { await send(2) })
  await run("undo while saving", "slow", async () => { await send(1); (await toastButton("Undo"))?.click(); await wait(3500) })
  await run("undo after saved", "normal", async () => { await send(1); await until(() => store.files.length); await wait(300); (await toastButton("Undo"))?.click() })
  await run("full bid, then try again", "full bid", async () => { await send(1); await until(() => toasts().some((text) => text.includes("Try again"))); store.mode = "normal"; (await toastButton("Try again"))?.click(); await wait(8000) })
  await run("upload fails twice, then works", "upload fails", async () => { await send(1); (await toastButton("Try again"))?.click(); await wait(2500); store.mode = "normal"; (await toastButton("Try again"))?.click() })
  await run("read fails", "read fails", async () => { await send(1); await wait(1000) })
  await run("no bid", "normal", async () => { await send(3) })
  await run("offline", "offline", async () => { await send(1) })
  await run("lost reply", "lost reply", async () => { await send(1) })
  await run("all ticked", "normal", async () => { $("[aria-label='Select all quotes on this page']")?.click(); await wait(300); await pick(() => byText("button", "Status"), "Sent"); await confirm("Mark 5 as sent"); await wait(6000) })
  $("[aria-label='Clear selection']")?.click()
  await run("draft again, sent again", "normal", async () => { await send(1); await wait(2500); await pick(rowStatus(1), "Draft"); await confirm("Move to draft"); await wait(1200); await send(1); await wait(2000) })
  results.push("DONE"); keep()
}
const typeIn = (input: HTMLTextAreaElement, value: string) => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(input, value); input.dispatchEvent(new Event("input", { bubbles: true })) }
async function pdfText(id: string) {
  try {
    const name = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs"
    const pdfjs = await (new Function("name", "return import(name)"))(name)
    pdfjs.GlobalWorkerOptions.workerSrc = name.replace("pdf.min", "pdf.worker.min")
    const worker = URL.createObjectURL(new Blob([`import "${pdfjs.GlobalWorkerOptions.workerSrc}"`], { type: "text/javascript" }))
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(worker, { type: "module" })
    const page = await (await pdfjs.getDocument({ url: blobs.get(id) }).promise).getPage(1)
    return (await page.getTextContent()).items.map((item: { str: string }) => item.str).filter(Boolean).join(" / ")
  } catch (error) { return `!! pdf not read: ${error}` }
}
async function autoEditor() {
  results.length = 0
  heard = []; last = ""
  const timer = setInterval(listen, 40)
  const subject = [...document.querySelectorAll<HTMLTextAreaElement>("main textarea")].find((area) => area.value.includes("Supply of laptops"))
  if (subject) typeIn(subject, "EDITED JUST BEFORE SENDING"); else results.push("!! no subject")
  $("main [role=checkbox]")?.click()
  await wait(30)
  byText("main button", "Mark as sent")?.click(); await confirm("Mark as sent")
  await until(() => toasts().some((text) => text.includes("marked as sent")))
  document.querySelector<HTMLElement>('a[href="/workspace"]')?.click()
  await wait(6000); clearInterval(timer)
  results.push(`now at ${location.pathname}`, ...heard.map((line) => `  ${line}`), `  = files: ${store.files.map((file) => file.name).join(", ") || "none"}`, `  PDF: ${store.files[0] ? await pdfText(store.files[0].id) : "none"}`, "DONE"); keep()
}
