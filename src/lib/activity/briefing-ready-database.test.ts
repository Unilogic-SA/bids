import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"
import type { ActivityPage } from "./types"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"

// Compulsory briefing reminders cover bids in Ready too, until the team marks
// the briefing attended.
test("bids in Ready still get compulsory briefing reminders", async t => {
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
      ('ready','Ready bid',now()+interval '20 days',true,now()+interval '12 hours'),
      ('submitted','Submitted bid',now()+interval '20 days',true,now()+interval '12 hours');`)
  for (const file of [
    "20261008153243_customer_accounts.sql",
    "20261012112923_bid_workspace.sql",
    "20261015124223_shared_workspaces.sql",
    "20261020184000_activity_inbox.sql",
    "20261201120000_workspace_quotes.sql",
    "20261201170000_stop_conflict_retry_loop.sql",
    "20261202090000_quotes_phase_two.sql",
    "20261202180000_quotes_guard_rails.sql",
    "20261206090000_notification_preferences.sql",
    "20261211120000_stop_default_todo_lists.sql",
    "20261211140000_workspace_bid_todos.sql",
    "20261211160000_workspace_todo_assignee_due.sql",
    "20261211170000_quotes_safer_records.sql",
    "20261211200000_my_workspace_todos.sql",
    "20261211221500_todo_reminders.sql",
  ])
    await db.exec(await readFile("supabase/migrations/" + file, "utf8"))

  const scalar = async <T>(sql: string, args: unknown[] = []) =>
    (await db.query<{ value: T }>("select " + sql + " as value", args)).rows[0].value
  await db.exec("set role service_role")
  const company = await scalar<string>("public.bootstrap_customer_workspace($1)", [A])
  await db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${A}'`)
  const save = (ocid: string) => scalar<{ id: string }>("to_jsonb(public.save_workspace_bid($1,$2))", [company, ocid])
  const update = async (ocid: string, patch: unknown) => {
    const current = await scalar<{ id: string; version: number }>("(select to_jsonb(b) from workspace_bids b where tender_ocid=$1)", [ocid])
    return scalar("to_jsonb(public.update_workspace_bid($1,$2,$3,$4::jsonb))", [company, current.id, current.version, JSON.stringify(patch)])
  }
  const bell = async () =>
    (await scalar<ActivityPage>("public.list_workspace_activity($1)", [company])).items
      .filter(item => item.reasons.some(reason => reason.kind === "briefing"))
      .map(item => item.title)
      .sort()

  await save("ready")
  await save("submitted")
  await update("ready", { stage: "ready" })
  await update("submitted", { stage: "submitted", submitted_at: new Date().toISOString() })
  // Before this change a Ready bid went quiet.
  assert.deepEqual(await bell(), [])

  await db.exec("reset role")
  await db.exec(await readFile("supabase/migrations/20261211233000_briefing_reminders_ready_bids.sql", "utf8"))
  await db.exec(`set role authenticated;set request.jwt.claim.sub='${A}'`)
  assert.deepEqual(await bell(), ["Ready bid"])
  // The draft quote line on closing reminders (#189) stays.
  assert.match(await scalar<string>("(select prosrc from pg_proc where proname='workspace_activity_candidates')"), /draftQuote/)

  // Marking the briefing attended clears it, and submitted bids stay quiet.
  await update("ready", { briefing_attended_at: new Date().toISOString() })
  assert.deepEqual(await bell(), [])
  await update("ready", { briefing_attended_at: null })
  assert.deepEqual(await bell(), ["Ready bid"])
})
