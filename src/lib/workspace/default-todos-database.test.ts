import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"
import type { ActivityPage } from "../activity/types"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
type Bid = {
  id: string
  version: number
  stage: string
  checklist: { id: string; label: string; completed: boolean; kind?: string }[]
  checklist_initialized: boolean
  briefing_attended_at: string | null
  updated_at: string
}

// #141: moving a bid to Preparing no longer seeds a to-do list, and attending a
// compulsory briefing is its own field. Old ticked items are copied into it once.
test("to-do lists start empty and briefing attendance moves to its own field", async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text,status text default 'active',listing_type text default 'ocds',captured_at timestamptz default now());
    grant select on public.tenders to authenticated;
    insert into public.tenders(ocid,title,closing_at,compulsory_briefing,briefing_datetime) values
      ('seeded','Seeded before',now()+interval '20 days',true,now()+interval '12 hours'),
      ('ticked','Ticked briefing',now()+interval '20 days',true,now()+interval '12 hours'),
      ('fresh','After the change',now()+interval '20 days',true,now()+interval '12 hours'),
      ('plain','No briefing',now()+interval '20 days',false,null);`)
  for (const file of [
    "20261008153243_customer_accounts.sql",
    "20261012112923_bid_workspace.sql",
    "20261015124223_shared_workspaces.sql",
    "20261020184000_activity_inbox.sql",
    "20261201170000_stop_conflict_retry_loop.sql",
    "20261206090000_notification_preferences.sql"
  ])
    await db.exec(await readFile("supabase/migrations/" + file, "utf8"))

  const scalar = async <T>(sql: string, args: unknown[] = []) =>
    (await db.query<{ value: T }>("select " + sql + " as value", args)).rows[0].value
  const login = () => db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${A}'`)
  const bid = (ocid: string) => scalar<Bid>("(select to_jsonb(b) from workspace_bids b where tender_ocid=$1)", [ocid])
  await db.exec("set role service_role")
  const company = await scalar<string>("public.bootstrap_customer_workspace($1)", [A])
  await login()
  const save = (ocid: string) => scalar<Bid>("to_jsonb(public.save_workspace_bid($1,$2))", [company, ocid])
  const update = async (ocid: string, patch: unknown) => {
    const current = await bid(ocid)
    return scalar<Bid>("to_jsonb(public.update_workspace_bid($1,$2,$3,$4::jsonb))", [company, current.id, current.version, JSON.stringify(patch)])
  }
  const tickBriefingItem = (ocid: string) =>
    db.query(`update workspace_bids set checklist=(select jsonb_agg(case when x->>'kind'='compulsory_briefing'
      then x||'{"completed":true}' else x end) from jsonb_array_elements(checklist) x) where tender_ocid=$1`, [ocid])
  const bell = async () =>
    (await scalar<ActivityPage>("public.list_workspace_activity($1)", [company])).items
      .filter(item => item.reasons.some(reason => reason.kind === "briefing"))
      .map(item => item.title)
      .sort()

  // Before the migration: the old trigger seeds six items plus the briefing item.
  await save("seeded")
  await save("ticked")
  await update("seeded", { stage: "preparing" })
  await update("ticked", { stage: "preparing" })
  await tickBriefingItem("ticked")
  await db.exec("reset role")
  const before = (await db.query<{ bid: Bid }>("select to_jsonb(b) as bid from workspace_bids b order by id")).rows
  assert.equal(before[0].bid.checklist.length, 7)
  await db.exec(await readFile("supabase/migrations/20261211120000_stop_default_todo_lists.sql", "utf8"))
  await login()

  await t.test("existing lists stay exactly as they were, and ticked briefings are backfilled", async () => {
    await db.exec("reset role")
    const after = (await db.query<{ bid: Bid }>("select to_jsonb(b) as bid from workspace_bids b order by id")).rows
    assert.equal(after.length, before.length)
    for (const [index, row] of after.entries()) {
      const old = before[index].bid
      assert.deepEqual(row.bid.checklist, old.checklist)
      assert.equal(row.bid.version, old.version)
      assert.equal(row.bid.updated_at, old.updated_at)
      const ticked = old.checklist.some(item => item.kind === "compulsory_briefing" && item.completed)
      assert.equal(row.bid.briefing_attended_at, ticked ? old.updated_at : null)
    }
    await login()
  })

  await t.test("moving a new bid to Preparing leaves its to-do list empty", async () => {
    await save("fresh")
    await save("plain")
    for (const ocid of ["fresh", "plain"]) {
      const moved = await update(ocid, { stage: "preparing" })
      assert.deepEqual(moved.checklist, [])
      // Still counts as work in progress, as before.
      assert.equal(moved.checklist_initialized, true)
    }
    // A person's own items save as before.
    const own = { id: "00000000-0000-4000-8000-000000000001", label: "Get the tax clearance", completed: false }
    assert.deepEqual((await update("plain", { checklist: [own] })).checklist, [own])
  })

  await t.test("marking attended stops the briefing reminder; undo brings it back", async () => {
    assert.deepEqual(await bell(), ["After the change", "Seeded before"])
    const marked = await update("fresh", { briefing_attended_at: new Date().toISOString() })
    assert.ok(marked.briefing_attended_at)
    assert.equal(
      await scalar<boolean>("(select briefing_attended_at is not null from workspace_bid_entries where id=$1)", [marked.id]),
      true
    )
    assert.deepEqual(await bell(), ["Seeded before"])
    assert.equal((await update("fresh", { briefing_attended_at: null })).briefing_attended_at, null)
    assert.deepEqual(await bell(), ["After the change", "Seeded before"])
  })

  await t.test("undo works on a backfilled bid, and old items are only to-dos now", async () => {
    // "Ticked briefing" was backfilled, so it starts out attended.
    assert.deepEqual(await bell(), ["After the change", "Seeded before"])
    assert.equal((await update("ticked", { briefing_attended_at: null })).briefing_attended_at, null)
    assert.deepEqual(await bell(), ["After the change", "Seeded before", "Ticked briefing"])
    // Ticking an old item after the migration no longer counts as attendance.
    await tickBriefingItem("seeded")
    assert.deepEqual(await bell(), ["After the change", "Seeded before", "Ticked briefing"])
  })

  await t.test("updates keep their validation and non-retryable conflict code", async () => {
    const current = await bid("fresh")
    await assert.rejects(
      scalar("public.update_workspace_bid($1,$2,$3,$4::jsonb)", [company, current.id, current.version, JSON.stringify({ briefing_attended_at: "not a date" })]),
      /invalid input syntax/
    )
    await assert.rejects(
      scalar("public.update_workspace_bid($1,$2,$3,$4::jsonb)", [company, current.id, current.version, JSON.stringify({ unknown: true })]),
      /Invalid update/
    )
    await assert.rejects(
      db.query("select public.update_workspace_bid($1,$2,1,'{\"notes\":\"x\"}')", [company, current.id]),
      (error: { code?: string }) => error.code === "PT409"
    )
  })
})
