import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"

type Mine = { solo: boolean; items: { id: string; label: string; due_on: string | null; bid_title: string | null; bid_id: string }[] }

// #145: each person's open to-dos across a workspace's active bids.
test("my to-dos lists the caller's open to-dos on active bids", async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now()),('${B}','b@example.test',now()),('${C}','c@example.test',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text,status text default 'active',listing_type text default 'ocds',captured_at timestamptz default now());
    grant select on public.tenders to authenticated;
    insert into public.tenders(ocid,title,closing_at) values ('t1','Road repairs',now()+interval '20 days'),('t2','School fencing',now()+interval '5 days'),('t3','Old tender',now()+interval '9 days'),('t4','Won tender',now()+interval '9 days');`)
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
    "20261211170000_my_workspace_todos.sql"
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

  await login(A)
  const save = async (company: string, ocid: string) =>
    (await scalar<{ id: string }>("to_jsonb(public.save_workspace_bid($1,$2))", [company, ocid])).id
  const add = async (company: string, bid: string, label: string, assignee: string | null, due: string | null) => {
    const id = (await scalar<{ id: string }>("to_jsonb(public.add_workspace_todo($1,$2,$3))", [company, bid, label])).id
    if (assignee) await scalar("public.set_workspace_todo_assignee($1,$2,$3)", [company, id, assignee])
    if (due) await scalar("public.set_workspace_todo_due($1,$2,$3::date)", [company, id, due])
    return id
  }
  const roads = await save(companyA, "t1")
  const fence = await save(companyA, "t2")
  const archived = await save(companyA, "t3")
  const won = await save(companyA, "t4")
  await add(companyA, roads, "Price the BOQ", A, "2026-12-20")
  await add(companyA, fence, "Site visit", A, "2026-12-14")
  await add(companyA, roads, "Get the tax pin", A, null)
  const ticked = await add(companyA, fence, "Already done", A, "2026-12-01")
  await scalar("public.set_workspace_todo_done($1,$2,true)", [companyA, ticked])
  await add(companyA, roads, "Unassigned", null, "2026-12-12")
  await add(companyA, fence, "For C", C, "2026-12-12")
  await add(companyA, archived, "On an archived bid", A, "2026-12-12")
  await add(companyA, won, "On a won bid", A, "2026-12-12")
  await db.exec("reset role")
  await db.query("update public.workspace_bids set archived_at=now() where id=$1", [archived])
  await db.query("update public.workspace_bids set stage='submitted',submitted_at=now(),outcome='won' where id=$1", [won])

  const mine = async (company: string) => scalar<Mine>("public.list_my_workspace_todos($1)", [company])

  await t.test("a member sees only their own open to-dos on active bids, soonest first", async () => {
    await login(A)
    const result = await mine(companyA)
    assert.equal(result.solo, false)
    assert.deepEqual(result.items.map(item => item.label), ["Site visit", "Price the BOQ", "Get the tax pin"])
    assert.equal(result.items[0].bid_title, "School fencing")
    await login(C)
    assert.deepEqual((await mine(companyA)).items.map(item => item.label), ["For C"])
  })

  await t.test("an outsider gets nothing", async () => {
    await login(B)
    assert.deepEqual(await mine(companyA), { solo: false, items: [] })
  })

  await t.test("in a one-person workspace unassigned to-dos count too", async () => {
    await login(B)
    const bid = await save(companyB, "t1")
    await add(companyB, bid, "Unassigned in B", null, null)
    await add(companyB, bid, "Mine in B", B, "2026-12-15")
    const result = await mine(companyB)
    assert.equal(result.solo, true)
    assert.deepEqual(result.items.map(item => item.label), ["Mine in B", "Unassigned in B"])
  })

  await t.test("the list stops at 200", async () => {
    await login(A)
    const bids = [roads, fence]
    for (const bid of bids) {
      const existing = await scalar<number>("(select count(*)::int from public.workspace_bid_todos where bid_id=$1)", [bid])
      for (let i = existing; i < 50; i++) await add(companyA, bid, `Bulk ${i}`, A, null)
    }
    for (const ocid of ["t2", "t3", "t4"]) {
      await db.exec("reset role")
      await db.query("insert into public.tenders(ocid,title,closing_at) values ($1,$2,now()+interval '30 days') on conflict do nothing", [ocid + "x", ocid])
      await login(A)
      const bid = await save(companyA, ocid + "x")
      for (let i = 0; i < 50; i++) await add(companyA, bid, `More ${i}`, A, null)
    }
    assert.equal((await mine(companyA)).items.length, 200)
  })
})
