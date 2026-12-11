import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"
import type { ActivityPage } from "./types"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"

const ymd = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg" }).format(date)
const TODAY = ymd(new Date())
const shift = (days: number) => {
  const date = new Date(TODAY + "T12:00:00Z")
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

// #147: to-dos assigned to you and to-dos that are due show in the bell.
test("the bell tells people about to-dos assigned to them and due", async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now()),('${B}','b@example.test',now()),('${C}','c@example.test',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text,status text default 'active',listing_type text default 'ocds',captured_at timestamptz default now());
    grant select on public.tenders to authenticated;
    insert into public.tenders(ocid,tender_no,title,closing_at) values ('t1','RFQ 1','Road repairs',now()+interval '20 days'),('t2','RFQ 2','School fencing',now()+interval '25 days'),('t3','RFQ 3','Old tender',now()+interval '30 days');`)
  for (const file of [
    "20261008153243_customer_accounts.sql",
    "20261012112923_bid_workspace.sql",
    "20261015124223_shared_workspaces.sql",
    "20261020184000_activity_inbox.sql",
    "20261201170000_stop_conflict_retry_loop.sql",
    "20261206090000_notification_preferences.sql",
    "20261211120000_stop_default_todo_lists.sql",
    "20261211140000_workspace_bid_todos.sql",
    "20261211160000_workspace_todo_assignee_due.sql",
    "20261211200000_my_workspace_todos.sql",
  ])
    await db.exec(await readFile("supabase/migrations/" + file, "utf8"))

  const scalar = async <T>(sql: string, args: unknown[] = []) =>
    (await db.query<{ value: T }>("select " + sql + " as value", args)).rows[0].value
  const login = (user: string) => db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${user}'`)
  await db.exec("set role service_role")
  const companyA = await scalar<string>("public.bootstrap_customer_workspace($1)", [A])
  const companyB = await scalar<string>("public.bootstrap_customer_workspace($1)", [B])
  await db.exec("reset role")
  await db.query("insert into public.company_memberships(company_id,user_id,role) values ($1,$2,'member')", [companyA, C])
  await db.query("insert into public.profiles(user_id,display_name) values ($1,'Thandi'),($2,'Sipho') on conflict (user_id) do update set display_name=excluded.display_name", [A, C])

  await login(A)
  const save = async (company: string, ocid: string) =>
    (await scalar<{ id: string }>("to_jsonb(public.save_workspace_bid($1,$2))", [company, ocid])).id
  const add = async (company: string, bid: string, label: string) =>
    (await scalar<{ id: string }>("to_jsonb(public.add_workspace_todo($1,$2,$3))", [company, bid, label])).id
  const assign = (company: string, id: string, who: string | null) => scalar("public.set_workspace_todo_assignee($1,$2,$3)", [company, id, who])
  const due = (company: string, id: string, on: string | null) => scalar("public.set_workspace_todo_due($1,$2,$3::date)", [company, id, on])
  const roads = await save(companyA, "t1")
  const fence = await save(companyA, "t2")
  // Assigned before the migration: no assigner on record, so never news.
  const older = await add(companyA, roads, "Assigned before")
  await assign(companyA, older, C)

  await db.exec("reset role")
  const before = (await db.query("select id,assignee_id,due_on,label,completed_at,position from public.workspace_bid_todos order by id")).rows
  await db.exec(await readFile("supabase/migrations/20261211221500_todo_reminders.sql", "utf8"))
  assert.deepEqual((await db.query("select id,assignee_id,due_on,label,completed_at,position from public.workspace_bid_todos order by id")).rows, before)
  assert.deepEqual((await db.query("select assigned_by,assigned_at from public.workspace_bid_todos")).rows, [{ assigned_by: null, assigned_at: null }])

  const feed = async (company: string) => scalar<ActivityPage>("public.list_workspace_activity($1,1,'inbox')", [company])
  const reasons = async (company: string) => (await feed(company)).items.flatMap(item => item.reasons.map(reason => ({ bid: item.bidId, ...reason })))

  await login(A)
  const price = await add(companyA, roads, "Price the BOQ")
  const visit = await add(companyA, fence, "Site visit")
  const late = await add(companyA, fence, "Get the tax pin")
  const ownTask = await add(companyA, fence, "A keeps this")
  await assign(companyA, price, C)
  await due(companyA, price, shift(3))
  await assign(companyA, visit, C)
  await due(companyA, visit, TODAY)
  await assign(companyA, late, C)
  await due(companyA, late, shift(-2))
  await assign(companyA, ownTask, A)
  await due(companyA, ownTask, TODAY)

  await t.test("someone assigned a to-do hears who gave it to them; nobody hears about their own", async () => {
    await login(C)
    const assigned = (await reasons(companyA)).filter(reason => reason.kind === "todo_assigned")
    assert.deepEqual(assigned.map(reason => reason.payload.label).sort(), ["Get the tax pin", "Price the BOQ", "Site visit"])
    const first = assigned.find(reason => reason.payload.label === "Price the BOQ")!
    assert.equal(first.payload.by, "Thandi")
    assert.equal(first.payload.dueOn, shift(3))
    assert.equal(first.bid, roads)
    await login(A)
    assert.equal((await reasons(companyA)).filter(reason => reason.kind === "todo_assigned").length, 0)
  })

  await t.test("to-dos due today or earlier show until ticked off; future ones don't", async () => {
    await login(C)
    const dueNow = (await reasons(companyA)).filter(reason => reason.kind === "todo_due")
    assert.deepEqual(dueNow.map(reason => [reason.payload.label, reason.payload.overdue]).sort(), [["Get the tax pin", true], ["Site visit", false]])
    assert.equal(dueNow.find(reason => reason.payload.label === "Site visit")!.key, `todo_due:${visit}:${TODAY}`)
    await login(A)
    assert.deepEqual((await reasons(companyA)).filter(reason => reason.kind === "todo_due").map(reason => reason.payload.label), ["A keeps this"])
    await login(C)
    await scalar("public.set_workspace_todo_done($1,$2,true)", [companyA, late])
    assert.deepEqual((await reasons(companyA)).filter(reason => reason.kind === "todo_due").map(reason => reason.payload.label), ["Site visit"])
    assert.equal((await reasons(companyA)).some(reason => reason.payload.label === "Get the tax pin"), false)
  })

  await t.test("reading a bell row marks every to-do reason on it, past the old limit of five", async () => {
    await login(A)
    const many: string[] = []
    for (let i = 0; i < 8; i++) {
      const id = await add(companyA, fence, `Bulk ${i}`)
      await assign(companyA, id, C)
      await due(companyA, id, TODAY)
      many.push(id)
    }
    await login(C)
    const row = (await feed(companyA)).items.find(item => item.bidId === fence)!
    assert.ok(row.reasons.length > 5)
    await scalar("public.update_workspace_activity($1,$2,$3,'read')", [companyA, fence, row.reasons.map(reason => reason.key)])
    assert.equal((await feed(companyA)).items.find(item => item.bidId === fence)!.unread, false)
    await assert.rejects(scalar("public.update_workspace_activity($1,$2,$3,'read')", [companyA, fence, Array.from({ length: 121 }, (_, i) => "k" + i)]), /Invalid activity action/)
  })

  await t.test("a new assignment or due date is news again; taking the to-do back clears it", async () => {
    await login(C)
    const key = (await reasons(companyA)).find(reason => reason.kind === "todo_assigned" && reason.payload.label === "Price the BOQ")!.key
    await login(A)
    await assign(companyA, price, A)
    await login(C)
    assert.equal((await reasons(companyA)).some(reason => reason.payload.label === "Price the BOQ"), false)
    await login(A)
    await assign(companyA, price, C)
    await login(C)
    const again = (await reasons(companyA)).find(reason => reason.kind === "todo_assigned" && reason.payload.label === "Price the BOQ")!
    assert.notEqual(again.key, key)
    assert.equal(again.unread, true)
    // The assignee can't fake who assigned it.
    await assert.rejects(db.query("update public.workspace_bid_todos set assigned_by=$1 where id=$2", [B, price]), /permission denied/)
  })

  await t.test("the setting turns to-do reasons off; the older settings call keeps it", async () => {
    await login(C)
    await scalar("public.set_workspace_activity_preferences($1,true,true,true,true,24,false)", [companyA])
    assert.equal((await reasons(companyA)).some(reason => reason.kind.startsWith("todo_")), false)
    assert.equal((await feed(companyA)).preferences.todos, false)
    await scalar("public.set_workspace_activity_preferences($1,true,true,true,true,72)", [companyA])
    assert.equal((await feed(companyA)).preferences.todos, false)
    await scalar("public.set_workspace_activity_preferences($1,true,true,true,true,24,true)", [companyA])
    assert.equal((await reasons(companyA)).some(reason => reason.kind.startsWith("todo_")), true)
  })

  await t.test("archived bids and other workspaces stay quiet", async () => {
    await db.exec("reset role")
    await db.query("update public.workspace_bids set archived_at=now() where id=$1", [roads])
    await login(C)
    assert.equal((await reasons(companyA)).some(reason => reason.bid === roads), false)
    await login(B)
    await assert.rejects(feed(companyA), /Workspace unavailable/)
    assert.equal(await scalar("app_private.workspace_member_name($1,$2)", [companyA, A]), null)
  })

  await t.test("in a one-person workspace unassigned to-dos count as yours", async () => {
    await login(B)
    const bid = await save(companyB, "t3")
    const open = await add(companyB, bid, "Unassigned and due")
    await due(companyB, open, TODAY)
    assert.deepEqual((await reasons(companyB)).map(reason => [reason.kind, reason.payload.label]), [["todo_due", "Unassigned and due"]])
  })

  await t.test("removing a member clears their assignments and who made them", async () => {
    await db.exec("set role service_role")
    await scalar("public.remove_workspace_member($1,$2,$3)", [A, companyA, C])
    await db.exec("reset role")
    assert.equal(await scalar<number>("(select count(*)::int from public.workspace_bid_todos where assignee_id=$1 or (assignee_id is null and assigned_by is not null))", [C]), 0)
  })
})
