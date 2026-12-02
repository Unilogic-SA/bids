import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const LINE = "11111111-1111-4111-8111-111111111111"
const MIGRATIONS = [
  "20261008153243_customer_accounts.sql", "20261012112923_bid_workspace.sql", "20261015124223_shared_workspaces.sql",
  "20261201120000_workspace_quotes.sql", "20261201170000_stop_conflict_retry_loop.sql", "20261202090000_quotes_phase_two.sql",
  "20261202180000_quotes_guard_rails.sql"
]

test("sent quotes are locked and quotes from a bid take the tender's description and contact", async t => {
  const db = new PGlite(); t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,contact_email text,address_line text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text);
    grant select on public.tenders to authenticated;
    insert into public.tenders(ocid,tender_no,title,bid_description,buyer_name,contact_email,address_line,closing_at) values
      ('ocds-1','RFQ/522/2026','RFQ/522/2026','SUPPLY OF 365 MICROSOFT   LICENCES','Transport','buyer@dot.example','159 Forum Building, Pretoria',now()+interval '10 days'),
      ('ocds-2','RFQ 9/2026','RFQ 9/2026',null,'Health',null,null,now()+interval '10 days');`)
  for (const file of MIGRATIONS) await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"))
  const login = (id: string) => db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${id}'`)
  const scalar = async <T>(sql: string, args: unknown[] = []) => (await db.query<{ value: T }>(`select ${sql} as value`, args)).rows[0].value
  type Quote = { id: string; version: number; status: string; subject: string; client_name: string; client_email: string; client_address: string; notes: string; workspace_bid_id: string | null; sent_at: string | null; lines: unknown[] }
  const create = (company: string, bid: string | null = null) =>
    scalar<Quote>("to_jsonb(public.create_workspace_quote($1::uuid,null,$2::uuid))", [company, bid])
  const update = (company: string, id: string, version: number, patch: unknown) =>
    scalar<Quote>("to_jsonb(public.update_workspace_quote($1::uuid,$2::uuid,$3::int,$4::jsonb))", [company, id, version, JSON.stringify(patch)])

  await db.exec("reset role;set role service_role")
  const company = await scalar<string>("public.bootstrap_customer_workspace($1)", [A])
  await login(A)
  const bid = await scalar<{ id: string }>("to_jsonb(public.save_workspace_bid($1::uuid,'ocds-1'))", [company])
  const bare = await scalar<{ id: string }>("to_jsonb(public.save_workspace_bid($1::uuid,'ocds-2'))", [company])

  await t.test("a quote from a bid uses the description, not the reference twice, and the buyer's contact", async () => {
    const quote = await create(company, bid.id)
    assert.equal(quote.subject, "RFQ/522/2026 – SUPPLY OF 365 MICROSOFT LICENCES")
    assert.equal(quote.client_name, "Transport")
    assert.equal(quote.client_email, "buyer@dot.example")
    assert.equal(quote.client_address, "159 Forum Building, Pretoria")
    const plain = await create(company, bare.id)
    assert.equal(plain.subject, "RFQ 9/2026")
    assert.equal(plain.client_email, "")
  })

  await t.test("a sent quote is locked until it moves back to draft", async () => {
    let quote = await create(company)
    const lines = [{ id: LINE, item: "Laptop", description: "", quantity: 1, unit_cost_cents: 1000000, unit_price_cents: 1250000, markup_percent: 25, pricing: "tier" }]
    quote = await update(company, quote.id, quote.version, { lines, client_name: "Health" })
    quote = await update(company, quote.id, quote.version, { status: "sent" })
    assert.ok(quote.sent_at)
    await assert.rejects(update(company, quote.id, quote.version, { lines: [{ ...lines[0], quantity: 2 }] }), /Quote is locked/)
    await assert.rejects(update(company, quote.id, quote.version, { client_name: "Other" }), /Quote is locked/)
    await assert.rejects(update(company, quote.id, quote.version, { status: "accepted", notes: "x" }), /Quote is locked/)
    // Status and the bid link still change.
    quote = await update(company, quote.id, quote.version, { workspace_bid_id: bid.id })
    quote = await update(company, quote.id, quote.version, { status: "accepted" })
    assert.equal(quote.status, "accepted")
    // Back to draft unlocks, in the same save or later.
    quote = await update(company, quote.id, quote.version, { status: "draft", notes: "Reopened" })
    assert.equal(quote.notes, "Reopened")
    assert.equal(quote.sent_at, null)
    quote = await update(company, quote.id, quote.version, { lines: [{ ...lines[0], quantity: 2 }] })
    assert.equal((quote.lines as Array<{ quantity: number }>)[0].quantity, 2)
  })
})
