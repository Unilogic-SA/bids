import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"

// #144: one assignee from the same workspace and one due date per to-do.
test("to-dos take one workspace member and one due date", async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now()),('${B}','b@example.test',now()),('${C}','c@example.test',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text,status text default 'active',listing_type text default 'ocds',captured_at timestamptz default now());
    grant select on public.tenders to authenticated;
    insert into public.tenders(ocid,title,closing_at) values ('t1','Tender',now()+interval '20 days');`)
  for (const file of [
    "20261008153243_customer_accounts.sql",
    "20261012112923_bid_workspace.sql",
    "20261015124223_shared_workspaces.sql",
    "20261020184000_activity_inbox.sql",
    "20261201170000_stop_conflict_retry_loop.sql",
    "20261206090000_notification_preferences.sql",
    "20261211120000_stop_default_todo_lists.sql",
    "20261211140000_workspace_bid_todos.sql",
    "20261211160000_workspace_todo_assignee_due.sql"
  ])
    await db.exec(await readFile("supabase/migrations/" + file, "utf8"))

  const scalar = async <T>(sql: string, args: unknown[] = []) =>
    (await db.query<{ value: T }>("select " + sql + " as value", args)).rows[0].value
  const login = (user: string) => db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${user}'`)
  await db.exec("set role service_role")
  const companyA = await scalar<string>("public.bootstrap_customer_workspace($1)", [A])
  await scalar<string>("public.bootstrap_customer_workspace($1)", [B])
  await db.exec("reset role")
  await db.query("insert into public.company_memberships(company_id,user_id,role) values ($1,$2,'member')", [companyA, C])
  await login(A)
  const bid = (await scalar<{ id: string }>("to_jsonb(public.save_workspace_bid($1,$2))", [companyA, "t1"])).id
  const first = (await scalar<{ id: string }>("to_jsonb(public.add_workspace_todo($1,$2,'Price the BOQ'))", [companyA, bid])).id
  const second = (await scalar<{ id: string }>("to_jsonb(public.add_workspace_todo($1,$2,'Sign the forms'))", [companyA, bid])).id
  const assign = (id: string, user: string | null) =>
    scalar<{ assignee_id: string | null }>("to_jsonb(public.set_workspace_todo_assignee($1,$2,$3))", [companyA, id, user])
  const due = (id: string, date: string | null) =>
    scalar<{ due_on: string | null }>("to_jsonb(public.set_workspace_todo_due($1,$2,$3::date))", [companyA, id, date])

  await t.test("any member assigns, changes and clears", async () => {
    await login(A)
    assert.equal((await assign(first, C)).assignee_id, C)
    await login(C)
    assert.equal((await assign(first, A)).assignee_id, A)
    assert.equal((await assign(first, null)).assignee_id, null)
    assert.equal((await assign(first, C)).assignee_id, C)
  })

  await t.test("someone outside the workspace can't be assigned, by RPC or directly", async () => {
    await login(A)
    await assert.rejects(assign(second, B), /Choose someone in this workspace/)
    await assert.rejects(db.query("update workspace_bid_todos set assignee_id=$1 where id=$2", [B, second]), /Choose someone in this workspace/)
    await login(B)
    await assert.rejects(assign(first, B), /To-do unavailable/)
    assert.equal(await scalar<boolean>("app_private.workspace_todo_assignable($1,$2)", [companyA, C]), false, "B learns nothing about A's workspace")
  })

  await t.test("due dates set, clear and stay in range", async () => {
    await login(A)
    assert.equal((await due(second, "2026-12-13")).due_on, "2026-12-13")
    assert.equal((await due(first, "2026-12-20")).due_on, "2026-12-20")
    await assert.rejects(due(first, "1999-12-31"), /Choose a valid date/)
    const list = await scalar<{ items: { todo_next_due: string | null; todo_assignees: string[] }[] }>("public.list_workspace_bids($1::uuid)", [companyA])
    assert.equal(list.items[0].todo_next_due, "2026-12-13")
    assert.deepEqual(list.items[0].todo_assignees, [C])
    assert.equal((await due(second, null)).due_on, null)
  })

  await t.test("removing a member keeps their to-dos with no assignee", async () => {
    await db.exec("reset role;set role service_role")
    assert.equal(await scalar<boolean>("public.remove_workspace_member($1,$2,$3)", [A, companyA, C]), true)
    await db.exec("reset role")
    const rows = (await db.query<{ id: string; assignee_id: string | null }>("select id, assignee_id from workspace_bid_todos where bid_id=$1 order by position", [bid])).rows
    assert.deepEqual(rows.map(row => [row.id, row.assignee_id]), [[first, null], [second, null]])
    await login(A)
    await assert.rejects(assign(first, C), /Choose someone in this workspace/)
  })
})
