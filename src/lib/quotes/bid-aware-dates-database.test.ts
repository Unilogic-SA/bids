import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"
import type { ActivityPage } from "@/lib/activity/types"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const MIGRATIONS = [
  "20261008153243_customer_accounts.sql", "20261012112923_bid_workspace.sql", "20261015124223_shared_workspaces.sql",
  "20261020184000_activity_inbox.sql", "20261201120000_workspace_quotes.sql", "20261201170000_stop_conflict_retry_loop.sql",
  "20261202090000_quotes_phase_two.sql", "20261202180000_quotes_guard_rails.sql", "20261206090000_notification_preferences.sql",
  "20261211120000_stop_default_todo_lists.sql", "20261211140000_workspace_bid_todos.sql", "20261211160000_workspace_todo_assignee_due.sql",
  "20261211170000_quotes_safer_records.sql", "20261211200000_my_workspace_todos.sql", "20261211220000_todo_reminders.sql",
  "20261211230000_quotes_bid_aware_dates.sql"
]

const ymd = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg" }).format(date)
const TODAY = ymd(new Date())
const shift = (days: number) => {
  const date = new Date(TODAY + "T12:00:00Z")
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}
const LINE = { id: "11111111-1111-4111-8111-111111111111", item: "Laptop", description: "", quantity: 1, unit_cost_cents: 1000000, unit_price_cents: 1250000, markup_percent: 25, pricing: "tier" }

// #161: a quote for a bid is valid when the buyer evaluates it, and the closing
// reminder mentions a quote still in draft.
test("quotes for a bid count from closing, and the closing reminder names a draft quote", async t => {
  const db = new PGlite(); t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,contact_email text,address_line text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text,status text default 'active',listing_type text default 'ocds',captured_at timestamptz default now());
    grant select on public.tenders to authenticated;
    insert into public.tenders(ocid,tender_no,title,closing_at) values
      ('future','RFQ 1','Road repairs','${shift(10)}T10:00:00+02:00'),
      ('past','RFQ 2','School fencing',now()-interval '2 days'),
      ('open','RFQ 3','No closing date',null),
      ('soon','RFQ 4','Laptops',now()+interval '6 hours'),
      ('gone','RFQ 5','Left the catalog','${shift(20)}T10:00:00+02:00'),
      ('cleared','RFQ 6','Closing date withdrawn','${shift(15)}T10:00:00+02:00');`)
  for (const file of MIGRATIONS) await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"))
  const login = (id: string) => db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${id}'`)
  const scalar = async <T>(sql: string, args: unknown[] = []) => (await db.query<{ value: T }>(`select ${sql} as value`, args)).rows[0].value
  type Quote = { id: string; number: number; revision: number; version: number; status: string; issue_date: string; valid_until: string; workspace_bid_id: string | null }
  const create = (source: string | null, bid: string | null) =>
    scalar<Quote>("to_jsonb(public.create_workspace_quote($1::uuid,$2::uuid,$3::uuid))", [company, source, bid])
  const revise = (source: string) => scalar<Quote>("to_jsonb(public.revise_workspace_quote($1::uuid,$2::uuid))", [company, source])
  const update = (id: string, version: number, patch: unknown) =>
    scalar<Quote>("to_jsonb(public.update_workspace_quote($1::uuid,$2::uuid,$3::int,$4::jsonb))", [company, id, version, JSON.stringify(patch)])

  await db.exec("set role service_role")
  const company = await scalar<string>("public.bootstrap_customer_workspace($1)", [A])
  await login(A)
  const save = async (ocid: string) => (await scalar<{ id: string }>("to_jsonb(public.save_workspace_bid($1::uuid,$2))", [company, ocid])).id
  const future = await save("future"), past = await save("past"), open = await save("open"), soon = await save("soon"), gone = await save("gone")
  const cleared = await save("cleared")
  // The tender leaves the catalog: the saved snapshot keeps the closing date.
  // Another tender stays listed but loses its closing date.
  await db.exec("reset role;delete from public.tenders where ocid='gone';update public.tenders set closing_at=null where ocid='cleared'")
  await login(A)

  await t.test("validity counts from a future closing date, otherwise from today", async () => {
    const days = 30
    assert.equal((await create(null, future)).valid_until, shift(10 + days))
    assert.equal((await create(null, gone)).valid_until, shift(20 + days), "the snapshot's closing date when the tender is gone")
    assert.equal((await create(null, cleared)).valid_until, shift(days), "a listed tender with no closing date ignores the snapshot")
    assert.equal((await create(null, past)).valid_until, shift(days))
    assert.equal((await create(null, open)).valid_until, shift(days))
    const plain = await create(null, null)
    assert.equal(plain.issue_date, TODAY)
    assert.equal(plain.valid_until, shift(days))
    // A copy or a new revision of a quote for a bid counts from that bid's closing too.
    const first = await create(null, future)
    assert.equal((await create(first.id, null)).valid_until, shift(10 + days))
    assert.equal((await revise(first.id)).valid_until, shift(10 + days))
    assert.equal((await revise((await create(null, past)).id)).valid_until, shift(days))
  })

  await t.test("existing quotes keep their dates", async () => {
    await db.exec("reset role")
    const before = (await db.query("select id,issue_date,valid_until from public.workspace_quotes order by id")).rows
    await db.exec(await readFile("supabase/migrations/20261211230000_quotes_bid_aware_dates.sql", "utf8"))
    assert.deepEqual((await db.query("select id,issue_date,valid_until from public.workspace_quotes order by id")).rows, before)
    await login(A)
  })

  await t.test("the closing reminder carries the latest quote while it is a draft and none is sent", async () => {
    await db.exec("reset role")
    await db.query("update public.workspace_bids set stage='preparing' where id=$1", [soon])
    await login(A)
    const closing = async () => {
      const page = await scalar<ActivityPage>("public.list_workspace_activity($1,1,'inbox')", [company])
      return page.items.find(item => item.bidId === soon)?.reasons.find(reason => reason.kind === "closing")
    }
    const plain = await closing()
    assert.ok(plain, "the bid closing in 6 hours has a closing reminder")
    assert.equal(plain.payload.draftQuote, undefined, "no quote, no sentence")

    let quote = await create(null, soon)
    assert.equal((await closing())?.payload.draftQuote, String(quote.number))
    assert.equal((await closing())?.key, plain.key, "same reminder, so it doesn't show as new")

    quote = await update(quote.id, quote.version, { lines: [LINE], client_name: "Health" })
    quote = await update(quote.id, quote.version, { status: "sent" })
    assert.equal((await closing())?.payload.draftQuote, undefined, "dropped once the quote is sent")

    // A new draft revision of a sent quote: one quote for the bid has gone out.
    const revision = await revise(quote.id)
    assert.equal(revision.workspace_bid_id, soon)
    assert.equal((await closing())?.payload.draftQuote, undefined)

    // Back to draft, the newest revision is named.
    quote = await update(quote.id, quote.version, { status: "draft" })
    assert.equal(revision.revision, 2)
    assert.equal((await closing())?.payload.draftQuote, `${revision.number} Rev 2`)
  })
})
