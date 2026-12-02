import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
const LINE = "11111111-1111-4111-8111-111111111111"
const MIGRATIONS = [
  "20261008153243_customer_accounts.sql", "20261012112923_bid_workspace.sql", "20261015124223_shared_workspaces.sql",
  "20261201120000_workspace_quotes.sql", "20261201170000_stop_conflict_retry_loop.sql", "20261202090000_quotes_phase_two.sql"
]

test("quotes link to bids, keep revisions, remember clients and ignore no-op saves", async t => {
  const db = new PGlite(); t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now()),('${C}','c@example.test',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text);
    grant select on public.tenders to authenticated;
    insert into public.tenders(ocid,tender_no,title,buyer_name,closing_at) values
      ('ocds-1','RFQ 12/2026','Supply of laptops','Department of Health',now()+interval '10 days');`)
  for (const file of MIGRATIONS) await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"))
  const login = (id: string) => db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${id}'`)
  const scalar = async <T>(sql: string, args: unknown[] = []) => (await db.query<{ value: T }>(`select ${sql} as value`, args)).rows[0].value
  type Quote = { id: string; number: number; revision: number; version: number; status: string; subject: string; client_name: string; workspace_bid_id: string | null; total_cents: number; lines: unknown[] }
  const create = (company: string, source: string | null = null, bid: string | null = null) =>
    scalar<Quote>("to_jsonb(public.create_workspace_quote($1::uuid,$2::uuid,$3::uuid))", [company, source, bid])
  const update = (company: string, id: string, version: number, patch: unknown) =>
    scalar<Quote>("to_jsonb(public.update_workspace_quote($1::uuid,$2::uuid,$3::int,$4::jsonb))", [company, id, version, JSON.stringify(patch)])
  const revise = (company: string, id: string) => scalar<Quote>("to_jsonb(public.revise_workspace_quote($1::uuid,$2::uuid))", [company, id])
  const list = (company: string) => scalar<{ total: number; items: Array<{ number: number; revision: number }> }>("public.list_workspace_quotes($1::uuid)", [company])

  await db.exec("reset role;set role service_role")
  const companyA = await scalar<string>("public.bootstrap_customer_workspace($1)", [A])
  const companyC = await scalar<string>("public.bootstrap_customer_workspace($1)", [C])
  await login(A)
  const bid = await scalar<{ id: string }>("to_jsonb(public.save_workspace_bid($1::uuid,'ocds-1'))", [companyA])
  await login(C)
  const otherBid = await scalar<{ id: string }>("to_jsonb(public.save_workspace_bid($1::uuid,'ocds-1'))", [companyC])

  await t.test("every workspace has quotes, including ones created after the change", async () => {
    await db.exec("reset role")
    assert.deepEqual((await db.query("select quotes_enabled from companies")).rows.map(row => (row as { quotes_enabled: boolean }).quotes_enabled), [true, true])
  })

  let quote: Quote
  await t.test("a quote started from a bid takes the buyer and tender as client and subject", async () => {
    await login(A)
    quote = await create(companyA, null, bid.id)
    assert.equal(quote.client_name, "Department of Health")
    assert.equal(quote.subject, "RFQ 12/2026 – Supply of laptops")
    assert.equal(quote.workspace_bid_id, bid.id)
    assert.equal(quote.revision, 1)
    await assert.rejects(create(companyA, null, otherBid.id), /Bid unavailable/)
    await assert.rejects(update(companyA, quote.id, quote.version, { workspace_bid_id: otherBid.id }), /Bid unavailable/)
    const unlinked = await update(companyA, quote.id, quote.version, { workspace_bid_id: null })
    assert.equal(unlinked.workspace_bid_id, null)
    quote = await update(companyA, quote.id, unlinked.version, { workspace_bid_id: bid.id })
    assert.equal(quote.workspace_bid_id, bid.id)
  })

  await t.test("a save that changes nothing keeps the version, even with lines in another key order", async () => {
    await login(A)
    const lines = [{ id: LINE, item: "Laptop", description: "", quantity: 2, unit_cost_cents: 1000000, unit_price_cents: 1250000, markup_percent: 25, pricing: "tier" }]
    quote = await update(companyA, quote.id, quote.version, { lines })
    const version = quote.version
    const reordered = [Object.fromEntries(Object.entries(lines[0]).reverse())]
    quote = await update(companyA, quote.id, version, { lines: reordered, subject: quote.subject })
    assert.equal(quote.version, version)
    assert.equal(quote.total_cents, 2500000)
  })

  await t.test("revisions keep the number, start as drafts and replace the original in the list", async () => {
    await login(A)
    quote = await update(companyA, quote.id, quote.version, { status: "sent" })
    const second = await revise(companyA, quote.id)
    assert.equal(second.number, quote.number)
    assert.equal(second.revision, 2)
    assert.equal(second.status, "draft")
    assert.equal(second.workspace_bid_id, bid.id)
    assert.equal(second.total_cents, quote.total_cents)
    const third = await revise(companyA, quote.id)
    assert.equal(third.revision, 3)
    const page = await list(companyA)
    assert.equal(page.total, 1)
    assert.deepEqual(page.items.map(item => [item.number, item.revision]), [[quote.number, 3]])
    const next = await create(companyA)
    assert.equal(next.number, quote.number + 1)
    await assert.rejects(db.query("update workspace_quotes set revision=5 where id=$1", [second.id]), /permission denied/)
  })

  await t.test("deleting the bid keeps its quotes and clears the link", async () => {
    await login(A)
    const current = (await db.query<{ version: number }>("select version from workspace_bids where id=$1", [bid.id])).rows[0]
    await db.query("select public.delete_workspace_bid($1::uuid,$2::uuid,$3::int)", [companyA, bid.id, current.version])
    const rows = (await db.query<{ workspace_bid_id: string | null }>("select workspace_bid_id from workspace_quotes where number=$1", [quote.number])).rows
    assert.equal(rows.length, 3)
    assert.ok(rows.every(row => row.workspace_bid_id === null))
  })

  await t.test("clients are saved per workspace by name, any case", async () => {
    await login(A)
    const save = (company: string, name: string, email = "", address = "") =>
      scalar<{ id: string; name: string; email: string }>("to_jsonb(public.save_workspace_quote_client($1::uuid,$2,$3,$4))", [company, name, email, address])
    const first = await save(companyA, " Independent Development Trust ", "q@example.test", "Pretoria")
    assert.equal(first.name, "Independent Development Trust")
    const again = await save(companyA, "independent development trust", "new@example.test")
    assert.equal(again.id, first.id)
    assert.equal(again.email, "new@example.test")
    await assert.rejects(save(companyA, "  "), /check constraint/)
    await login(C)
    assert.equal((await db.query("select * from workspace_quote_clients")).rows.length, 0)
    await assert.rejects(save(companyA, "Forged"), /Quotes unavailable/)
    await login(A)
    assert.equal((await db.query("delete from workspace_quote_clients returning id")).rows.length, 1)
  })
})
