import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
const LINE = "11111111-1111-4111-8111-111111111111", LINE2 = "22222222-2222-4222-8222-222222222222"
const line = (overrides: Record<string, unknown> = {}) => ({
  id: LINE, item: "GoDaddy Standard SSL Wildcard Certificate Renewal", description: "Annual subscription",
  quantity: 1, unit_cost_cents: 750000, unit_price_cents: 937500, markup_percent: 25, pricing: "tier", ...overrides
})

test("workspace quotes are gated, member-scoped, numbered atomically and totalled by the database", async t => {
  const db = new PGlite(); t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now()),('${B}','b@example.test',now()),('${C}','c@example.test',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text);
    grant select on public.tenders to authenticated;`)
  for (const file of ["20261008153243_customer_accounts.sql", "20261012112923_bid_workspace.sql", "20261015124223_shared_workspaces.sql", "20261201120000_workspace_quotes.sql", "20261201170000_stop_conflict_retry_loop.sql"])
    await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"))
  const login = (id: string) => db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${id}'`)
  const service = () => db.exec("reset role;set role service_role")
  const scalar = async <T>(sql: string, args: unknown[] = []) => (await db.query<{ value: T }>(`select ${sql} as value`, args)).rows[0].value
  type Quote = { id: string; number: number; version: number; status: string; cost_cents: number; subtotal_cents: number; vat_cents: number; total_cents: number; vat_rate: string | null; valid_until: string | null; issue_date: string; sent_at: string | null; notes: string; lines: unknown[] }
  const create = (company: string, source: string | null = null) => scalar<Quote>("to_jsonb(public.create_workspace_quote($1::uuid,$2::uuid))", [company, source])
  const update = (company: string, id: string, version: number, patch: unknown) => scalar<Quote>("to_jsonb(public.update_workspace_quote($1::uuid,$2::uuid,$3::int,$4::jsonb))", [company, id, version, JSON.stringify(patch)])
  const saveProfile = (company: string, profile: unknown) => scalar<{ next_number: number }>("to_jsonb(public.save_workspace_quote_profile($1::uuid,$2::jsonb))", [company, JSON.stringify(profile)])

  await service()
  const companyA = await scalar<string>("public.bootstrap_customer_workspace($1)", [A])
  const companyC = await scalar<string>("public.bootstrap_customer_workspace($1)", [C])
  await db.exec("reset role")
  await db.query("insert into company_memberships(company_id,user_id,role) values($1,$2,'member')", [companyA, B])

  await t.test("quotes stay off until the workspace is enabled", async () => {
    await login(A)
    await assert.rejects(create(companyA), /Quotes unavailable/)
    await assert.rejects(saveProfile(companyA, { business_name: "Unilogic" }), /Only the workspace owner/)
    assert.equal((await db.query("select * from workspace_quote_profiles")).rows.length, 0)
    await assert.rejects(db.exec("update companies set quotes_enabled=true"), /permission denied/)
    await db.exec("reset role"); await db.query("update companies set quotes_enabled=true where id=$1", [companyA])
  })

  let quote: Quote
  await t.test("owner sets the profile; members read it but cannot change it", async () => {
    await login(A)
    const profile = await saveProfile(companyA, { business_name: "Unilogic (Pty) Ltd", next_number: 110958, validity_days: 30 })
    assert.equal(profile.next_number, 110958)
    await assert.rejects(saveProfile(companyA, { business_name: "x", markup_tiers: [{ up_to: 100, percent: 10 }] }), /check constraint/)
    await assert.rejects(saveProfile(companyA, { unknown: true }), /Invalid profile/)
    await login(B)
    assert.equal((await db.query("select business_name from workspace_quote_profiles where company_id=$1", [companyA])).rows.length, 1)
    await assert.rejects(saveProfile(companyA, { business_name: "forged" }), /Only the workspace owner/)
    assert.equal((await db.query("update workspace_quote_profiles set business_name='forged' returning company_id")).rows.length, 0)
  })

  await t.test("numbers continue the profile sequence and skip numbers already used", async () => {
    await login(B)
    quote = await create(companyA)
    assert.equal(quote.number, 110958)
    assert.equal(quote.version, 1)
    assert.equal(quote.status, "draft")
    assert.equal(quote.vat_rate, null)
    const second = await create(companyA)
    assert.equal(second.number, 110959)
    await login(A)
    await saveProfile(companyA, { business_name: "Unilogic (Pty) Ltd", next_number: 110958 })
    assert.equal((await create(companyA)).number, 110960)
    await assert.rejects(db.query("insert into workspace_quotes(company_id,number) values($1,110958)", [companyA]), /duplicate key/)
  })

  await t.test("lines are validated and totals are computed by the database", async () => {
    await login(B)
    quote = await update(companyA, quote.id, 1, { lines: [line(), line({ id: LINE2, item: "Installation", quantity: 1.5, unit_cost_cents: 100000, unit_price_cents: 110001, markup_percent: 10, pricing: "markup" })] })
    assert.equal(quote.version, 2)
    assert.equal(quote.cost_cents, 750000 + 150000)
    assert.equal(quote.subtotal_cents, 937500 + 165002)
    assert.equal(quote.vat_cents, 0)
    assert.equal(quote.total_cents, 937500 + 165002)
    quote = await update(companyA, quote.id, 2, { vat_rate: 15 })
    assert.equal(quote.vat_cents, Math.round(1102502 * 0.15))
    assert.equal(quote.total_cents, 1102502 + Math.round(1102502 * 0.15))
    for (const bad of [
      [line({ quantity: 0 })], [line({ quantity: 1.005 })], [line({ unit_cost_cents: 1.5 })], [line({ pricing: "guess" })],
      [line(), line()], [line({ extra: 1 })], [line({ id: "nope" })], Array.from({ length: 101 }, () => line())
    ]) await assert.rejects(update(companyA, quote.id, quote.version, { lines: bad }), /Invalid quote lines|check constraint/)
    await assert.rejects(update(companyA, quote.id, quote.version, { number: 1 }), /Invalid update/)
    await assert.rejects(update(companyA, quote.id, quote.version, { valid_until: "2000-01-01" }), /check constraint/)
  })

  await t.test("stale versions conflict and sending records when it was sent", async () => {
    await login(A)
    // PT409, never 40001: PostgREST retries 40001 without limit (1 Dec 2026 outage).
    await assert.rejects(update(companyA, quote.id, 1, { subject: "stale" }), (error: { code?: string; message: string }) =>
      error.code === "PT409" && /Quote changed/.test(error.message))
    quote = await update(companyA, quote.id, quote.version, { status: "sent" })
    assert.ok(quote.sent_at)
    const sentAt = quote.sent_at
    quote = await update(companyA, quote.id, quote.version, { status: "accepted" })
    assert.equal(quote.sent_at, sentAt)
    quote = await update(companyA, quote.id, quote.version, { status: "draft" })
    assert.equal(quote.sent_at, null)
    await assert.rejects(db.exec(`update workspace_quotes set number=1 where id='${quote.id}'`), /permission denied/)
  })

  await t.test("duplicating copies the client and lines into a new number", async () => {
    await login(B)
    const copy = await create(companyA, quote.id)
    assert.equal(copy.number, 110961)
    assert.equal(copy.lines.length, 2)
    assert.equal(copy.total_cents, quote.total_cents)
    assert.equal(copy.status, "draft")
  })

  await t.test("other workspaces and removed members see nothing", async () => {
    await login(C)
    assert.equal((await db.query("select * from workspace_quotes")).rows.length, 0)
    assert.equal((await scalar<{ total: number }>("public.list_workspace_quotes($1::uuid)", [companyA])).total, 0)
    await assert.rejects(create(companyA), /Quotes unavailable/)
    await assert.rejects(update(companyA, quote.id, quote.version, { subject: "x" }), /Quote changed/)
    await db.exec("reset role"); await db.query("update companies set quotes_enabled=true where id=$1", [companyC])
    await login(C)
    await assert.rejects(create(companyA, quote.id), /Quotes unavailable/)
    await assert.rejects(create(companyC, quote.id), /Quote unavailable/)
    await db.exec("reset role"); await db.query("delete from company_memberships where company_id=$1 and user_id=$2", [companyA, B])
    await login(B)
    assert.equal((await db.query("select * from workspace_quotes")).rows.length, 0)
    await assert.rejects(create(companyA), /Quotes unavailable/)
  })

  await t.test("listing searches by number, client and subject, newest first", async () => {
    await login(A)
    await update(companyA, quote.id, quote.version, { client_name: "Independent Development Trust", subject: "REQUEST FOR QUOTATION" })
    const all = await scalar<{ total: number; items: Array<{ number: number; lines?: unknown }> }>("public.list_workspace_quotes($1::uuid)", [companyA])
    assert.equal(all.total, 4)
    assert.deepEqual(all.items.map(item => item.number), [110961, 110960, 110959, 110958])
    assert.equal(all.items[0].lines, undefined)
    const found = await scalar<{ total: number }>("public.list_workspace_quotes($1::uuid,$2)", [companyA, "development"])
    assert.equal(found.total, 1)
    assert.equal((await scalar<{ total: number }>("public.list_workspace_quotes($1::uuid,$2)", [companyA, "%"])).total, 0)
    assert.equal((await scalar<{ total: number }>("public.list_workspace_quotes($1::uuid,'',$2)", [companyA, "draft"])).total, 4)
  })

  await t.test("disabling quotes hides data without deleting it", async () => {
    await db.exec("reset role"); await db.query("update companies set quotes_enabled=false where id=$1", [companyA])
    await login(A)
    assert.equal((await db.query("select * from workspace_quotes")).rows.length, 0)
    await assert.rejects(db.query("select public.delete_workspace_quote($1::uuid,$2::uuid,$3::int)", [companyA, quote.id, quote.version]), /Quote changed/)
    await db.exec("reset role")
    assert.equal((await db.query("select * from workspace_quotes where company_id=$1", [companyA])).rows.length, 4)
  })

  await t.test("no workspace function raises the retryable serialization code", async () => {
    const rows = (await db.query<{ name: string; retryable: boolean; conflict: boolean }>(`select proname as name,
      prosrc like '%40001%' as retryable, prosrc like '%PT409%' as conflict from pg_proc
      where prosrc like '%changed or unavailable%'`)).rows
    assert.ok(rows.length >= 4)
    for (const row of rows) assert.deepEqual([row.name, row.retryable, row.conflict], [row.name, false, true])
  })
})
