import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
type Item = { id: string; label: string; completed: boolean; kind?: string }
type Todo = {
  id: string
  company_id: string
  bid_id: string
  label: string
  completed_at: string | null
  position: number
  assignee_id: string | null
  due_on: string | null
  created_by: string
  created_at: string
  updated_at: string
}
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`

// #143: each to-do is its own row, copied once from the old checklist array.
test("to-dos move into their own table and save one at a time", async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now()),('${B}','b@example.test',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text,status text default 'active',listing_type text default 'ocds',captured_at timestamptz default now());
    grant select on public.tenders to authenticated;
    insert into public.tenders(ocid,title,closing_at) values
      ('empty','Empty list',now()+interval '20 days'),
      ('mixed','Mixed list',now()+interval '21 days'),
      ('full','Full list',now()+interval '22 days'),
      ('other','Other workspace',now()+interval '23 days');`)
  for (const file of [
    "20261008153243_customer_accounts.sql",
    "20261012112923_bid_workspace.sql",
    "20261015124223_shared_workspaces.sql",
    "20261020184000_activity_inbox.sql",
    "20261201170000_stop_conflict_retry_loop.sql",
    "20261206090000_notification_preferences.sql",
    "20261211120000_stop_default_todo_lists.sql"
  ])
    await db.exec(await readFile("supabase/migrations/" + file, "utf8"))

  const scalar = async <T>(sql: string, args: unknown[] = []) =>
    (await db.query<{ value: T }>("select " + sql + " as value", args)).rows[0].value
  const login = (user: string) => db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${user}'`)
  await db.exec("set role service_role")
  const companyA = await scalar<string>("public.bootstrap_customer_workspace($1)", [A])
  const companyB = await scalar<string>("public.bootstrap_customer_workspace($1)", [B])
  await login(A)
  const bidId: Record<string, string> = {}
  for (const ocid of ["empty", "mixed", "full"])
    bidId[ocid] = (await scalar<{ id: string }>("to_jsonb(public.save_workspace_bid($1,$2))", [companyA, ocid])).id
  await login(B)
  bidId.other = (await scalar<{ id: string }>("to_jsonb(public.save_workspace_bid($1,$2))", [companyB, "other"])).id

  // Old-style lists, written the way the app wrote them.
  const mixed: Item[] = [
    { id: uuid(1), label: "Get the tax clearance", completed: true },
    { id: uuid(2), label: "Attend compulsory briefing", completed: true, kind: "compulsory_briefing" },
    { id: uuid(3), label: "Price the BOQ", completed: false },
    { id: uuid(4), label: "Sign the forms", completed: true }
  ]
  const full: Item[] = Array.from({ length: 50 }, (_, i) => ({ id: uuid(100 + i), label: `Item ${i + 1}`, completed: i % 3 === 0 }))
  const other: Item[] = [{ id: uuid(900), label: "Other team's item", completed: false }]
  await db.exec("reset role")
  for (const [ocid, items] of [["mixed", mixed], ["full", full], ["other", other]] as const)
    await db.query("update workspace_bids set checklist=$2::jsonb where id=$1", [bidId[ocid], JSON.stringify(items)])
  const bidsBefore = (await db.query<{ bid: Record<string, unknown> }>("select to_jsonb(b) as bid from workspace_bids b order by id")).rows
  await db.exec(await readFile("supabase/migrations/20261211140000_workspace_bid_todos.sql", "utf8"))

  const rows = async (bid: string) =>
    (await db.query<Todo>("select * from workspace_bid_todos where bid_id=$1 order by position", [bid])).rows

  await t.test("every list is copied with the same ids, labels, order and ticks", async () => {
    await db.exec("reset role")
    const bidsAfter = (await db.query<{ bid: Record<string, unknown> }>("select to_jsonb(b) as bid from workspace_bids b order by id")).rows
    assert.deepEqual(bidsAfter, bidsBefore, "bids, their checklist and versions are untouched")
    for (const [ocid, items] of [["empty", []], ["mixed", mixed], ["full", full], ["other", other]] as const) {
      const bid = bidsBefore.find(row => row.bid.id === bidId[ocid])!.bid
      const copied = await rows(bidId[ocid])
      const expected = items.filter(item => item.kind !== "compulsory_briefing")
      assert.deepEqual(
        copied.map(todo => ({ id: todo.id, label: todo.label, completed: todo.completed_at !== null })),
        expected.map(({ id, label, completed }) => ({ id, label, completed }))
      )
      assert.deepEqual(copied.map(todo => todo.position), expected.map((_, index) => index))
      for (const todo of copied) {
        assert.equal(todo.company_id, bid.company_id)
        assert.equal(new Date(todo.created_at).toISOString(), new Date(bid.created_at as string).toISOString())
        if (todo.completed_at)
          assert.equal(new Date(todo.completed_at).toISOString(), new Date(bid.updated_at as string).toISOString())
      }
    }
    assert.equal((await rows(bidId.full)).length, 50)
    assert.equal((await rows(bidId.mixed))[0].created_by, A)
  })

  await t.test("members add, rename, tick and delete each to-do on its own", async () => {
    await login(A)
    const add = (bid: string, label: string, id: string | null = null) =>
      scalar<Todo>("to_jsonb(public.add_workspace_todo($1,$2,$3,$4))", [companyA, bid, label, id])
    const first = await add(bidId.empty, "  Book the courier  ")
    assert.equal(first.label, "Book the courier")
    assert.equal(first.position, 0)
    assert.equal(first.created_by, A)
    assert.equal(first.completed_at, null)
    const chosen = await add(bidId.empty, "Print two copies", uuid(500))
    assert.equal(chosen.id, uuid(500))
    assert.equal(chosen.position, 1)
    await assert.rejects(add(bidId.empty, "   "), /Enter a to-do name/)
    await assert.rejects(add(bidId.empty, "x".repeat(201)), /Enter a to-do name/)

    // Two members' edits to different to-dos on the same bid both stay.
    const [one, , three] = await rows(bidId.mixed)
    await scalar("public.update_workspace_todo($1,$2,$3)", [companyA, one.id, "Get the tax clearance pin"])
    await scalar("public.set_workspace_todo_done($1,$2,$3)", [companyA, three.id, false])
    const after = await rows(bidId.mixed)
    assert.equal(after[0].label, "Get the tax clearance pin")
    assert.equal(after[0].completed_at !== null, true)
    assert.equal(after[2].completed_at, null)
    assert.equal(after[1].completed_at, null)

    const done = await scalar<Todo>("to_jsonb(public.set_workspace_todo_done($1,$2,$3))", [companyA, first.id, true])
    assert.ok(done.completed_at)
    const again = await scalar<Todo>("to_jsonb(public.set_workspace_todo_done($1,$2,$3))", [companyA, first.id, true])
    assert.equal(again.completed_at, done.completed_at, "ticking twice keeps the first time")
    assert.equal(await scalar("public.delete_workspace_todo($1,$2)", [companyA, chosen.id]), true)
    assert.equal(await scalar("public.delete_workspace_todo($1,$2)", [companyA, chosen.id]), false)
    await assert.rejects(scalar("public.update_workspace_todo($1,$2,$3)", [companyA, chosen.id, "Gone"]), /To-do unavailable/)
    const next = await add(bidId.empty, "Next one")
    assert.equal(next.position, 2, "positions keep counting up after a delete")
  })

  await t.test("the 51st to-do is refused with a clear message", async () => {
    await login(A)
    await assert.rejects(
      scalar("public.add_workspace_todo($1,$2,$3)", [companyA, bidId.full, "One more"]),
      (error: { code?: string; message?: string }) => error.code === "PT422" && /50 to-dos/.test(error.message ?? "")
    )
    await assert.rejects(
      db.query("insert into workspace_bid_todos(company_id,bid_id,label) values($1,$2,'Direct')", [companyA, bidId.full]),
      /50 to-dos/
    )
    assert.equal((await rows(bidId.full)).length, 50)
  })

  await t.test("another workspace can't read or change the rows", async () => {
    await login(B)
    const [target] = (await db.query<Todo>("select * from workspace_bid_todos where bid_id=$1", [bidId.mixed])).rows
    assert.equal(target, undefined, "RLS hides another workspace's to-dos")
    assert.equal((await db.query("select * from workspace_bid_todos")).rows.length, 1)
    const victim = uuid(1)
    for (const company of [companyA, companyB]) {
      await assert.rejects(scalar("public.update_workspace_todo($1,$2,$3)", [company, victim, "Hijacked"]), /To-do unavailable/)
      await assert.rejects(scalar("public.set_workspace_todo_done($1,$2,$3)", [company, victim, false]), /To-do unavailable/)
      assert.equal(await scalar("public.delete_workspace_todo($1,$2)", [company, victim]), false)
      await assert.rejects(scalar("public.add_workspace_todo($1,$2,$3)", [company, bidId.mixed, "Sneaky"]), /Bid unavailable|row-level security/)
    }
    await assert.rejects(
      db.query("insert into workspace_bid_todos(company_id,bid_id,label) values($1,$2,'Direct')", [companyA, bidId.mixed]),
      /row-level security/
    )
    // A row in your own workspace can't point at another workspace's bid.
    await assert.rejects(
      db.query("insert into workspace_bid_todos(company_id,bid_id,label) values($1,$2,'Crossed')", [companyB, bidId.mixed]),
      /foreign key/
    )
    assert.equal((await db.query("update workspace_bid_todos set label='Hijacked' where id=$1", [victim])).affectedRows, 0)
    assert.equal((await db.query("delete from workspace_bid_todos where id=$1", [victim])).affectedRows, 0)
    await db.exec("reset role")
    assert.equal((await rows(bidId.mixed))[0].label, "Get the tax clearance pin")
  })

  await t.test("identity, order and authorship can't be changed directly", async () => {
    await login(A)
    const [todo] = await rows(bidId.mixed)
    for (const column of ["position", "created_by", "assignee_id", "due_on", "bid_id", "company_id"])
      await assert.rejects(db.query(`update workspace_bid_todos set ${column}=${column} where id=$1`, [todo.id]), /permission denied/)
    await assert.rejects(
      db.query("insert into workspace_bid_todos(company_id,bid_id,label,created_by) values($1,$2,'X',$3)", [companyA, bidId.empty, B]),
      /permission denied/
    )
  })

  await t.test("the list returns to-do counts per bid", async () => {
    await login(A)
    const list = await scalar<{ items: { tender_ocid: string; todo_total: number; todo_open: number }[] }>(
      "public.list_workspace_bids($1::uuid)",
      [companyA]
    )
    const counts = Object.fromEntries(list.items.map(item => [item.tender_ocid, [item.todo_total, item.todo_open]]))
    assert.deepEqual(counts, { empty: [2, 1], mixed: [3, 2], full: [50, 33] })
  })

  await t.test("deleting a bid deletes its to-dos", async () => {
    await login(A)
    const bid = await scalar<{ id: string; version: number }>("(select to_jsonb(b) from workspace_bids b where id=$1)", [bidId.mixed])
    assert.equal(await scalar("public.delete_workspace_bid($1,$2,$3)", [companyA, bid.id, bid.version]), true)
    await db.exec("reset role")
    assert.equal((await rows(bidId.mixed)).length, 0)
    assert.equal((await rows(bidId.full)).length, 50)
  })
})
