import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"
import type { ActivityPage } from "@/lib/activity/types"
import { DEFAULT_BID_STATUSES, DEFAULT_TODO_STATUSES, replacementFor, type Status } from "./statuses"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"

type Row = { id: string; stage: string; status: string | null; version: number; submitted_at: string | null }
type TodoRow = { id: string; label: string; status: string | null; completed_at: string | null; due_on: string | null; assignee_id: string | null }
type Listed = { solo: boolean; mine: number; total: number; items: (TodoRow & { bid_title: string })[] }

test("editable statuses, people on bids and to-do statuses", async (t) => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now()),('${B}','b@example.test',now()),('${C}','c@example.test',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text,status text default 'active',listing_type text default 'ocds',captured_at timestamptz default now());
    grant select on public.tenders to authenticated;
    insert into public.tenders(ocid,title,closing_at) select 't'||n,'Tender '||n,now()+n*interval '10 days' from generate_series(1,6) n;`)
  const migrate = async (file: string) => db.exec(await readFile("supabase/migrations/" + file, "utf8"))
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
    "20261211233000_briefing_reminders_ready_bids.sql"
  ])
    await migrate(file)

  const scalar = async <T>(sql: string, args: unknown[] = []) => (await db.query<{ value: T }>("select " + sql + " as value", args)).rows[0].value
  const login = (user: string) => db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${user}'`)
  await db.exec("set role service_role")
  const company = await scalar<string>("public.bootstrap_customer_workspace($1)", [A])
  const other = await scalar<string>("public.bootstrap_customer_workspace($1)", [B])
  await db.exec("reset role")
  await db.query("insert into public.company_memberships(company_id,user_id,role) values ($1,$2,'member')", [company, C])
  await login(A)
  const save = async (ocid: string, to = company) => (await scalar<{ id: string }>("to_jsonb(public.save_workspace_bid($1,$2))", [to, ocid])).id
  const get = (id: string) => scalar<Row>("(select to_jsonb(b) from public.workspace_bids b where id=$1)", [id])
  const patch = async (id: string, change: object) => scalar<Row>("to_jsonb(public.update_workspace_bid($1,$2,$3,$4::jsonb))", [company, id, (await get(id)).version, JSON.stringify(change)])
  const saveList = (kind: string, statuses: Status[], version: number) => scalar<{ version: number; statuses: Status[] }>("public.save_workspace_statuses($1,$2,$3::jsonb,$4)", [company, kind, JSON.stringify(statuses), version])
  const addTodo = async (bid: string, label: string, to = company) => (await scalar<{ id: string }>("to_jsonb(public.add_workspace_todo($1,$2,$3))", [to, bid, label])).id
  const todo = (id: string) => scalar<TodoRow>("(select to_jsonb(d) from public.workspace_bid_todos d where id=$1)", [id])
  const setTodos = async (ids: string[], change: object) =>
    (await db.query<TodoRow>("select * from public.update_workspace_todos($1,$2::uuid[],$3::jsonb)", [company, ids, JSON.stringify(change)])).rows
  const todos = (scope = "mine", state = "open") => scalar<Listed>("public.list_workspace_todos($1,$2,$3)", [company, scope, state])
  const counts = async (stage = "all", assignee: string | null = null) =>
    scalar<{ total: number; counts: Record<string, number>; items: { id: string; assignees: string[] }[] }>("public.list_workspace_bids($1::uuid,'','active',$2,false,'list',1,'{}',$3::uuid)", [company, stage, assignee])

  // Work from before the change, which must come through it untouched.
  const [one, two, three] = [await save("t1"), await save("t2"), await save("t3")]
  await patch(two, { stage: "reviewing" })
  await patch(three, { stage: "submitted", submitted_at: "2026-12-01T08:00:00Z" })
  const oldDone = await addTodo(one, "Old and done")
  await scalar("public.set_workspace_todo_done($1,$2,true)", [company, oldDone])
  const before = { bids: (await db.query("select * from public.workspace_bids order by id")).rows, todos: (await db.query("select * from public.workspace_bid_todos order by id")).rows }
  await db.exec("reset role")
  await migrate("20261214100000_statuses_and_assignees.sql")
  await login(A)

  await t.test("existing bids and to-dos are unchanged", async () => {
    assert.deepEqual((await db.query("select * from public.workspace_bids order by id")).rows, before.bids.map((row) => ({ ...(row as object), status: null })))
    assert.deepEqual((await db.query("select * from public.workspace_bid_todos order by id")).rows, before.todos.map((row) => ({ ...(row as object), status: null })))
  })

  await t.test("search and to-dos go by the name the list shows", async () => {
    await db.exec("reset role")
    await db.query("update public.tenders set bid_description='Repair of borehole pumps' where ocid='t1'")
    await login(A)
    const found = await scalar<{ items: { id: string }[] }>("public.list_workspace_bids($1::uuid,'borehole','active','all',false,'list',1,'{}')", [company])
    assert.deepEqual(found.items.map((item) => item.id), [one])
    const done = await scalar<{ items: { bid_title: string }[] }>("public.list_workspace_todos($1,'all','done')", [company])
    assert.deepEqual(done.items.map((item) => item.bid_title), ["Repair of borehole pumps"])
  })

  await t.test("the built-in lists match the app's", async () => {
    assert.deepEqual(await scalar("app_private.default_statuses('bid')"), DEFAULT_BID_STATUSES)
    assert.deepEqual(await scalar("app_private.default_statuses('todo')"), DEFAULT_TODO_STATUSES)
    for (const kind of ["bid", "todo"]) assert.equal(await scalar("app_private.valid_statuses($1,app_private.default_statuses($1))", [kind]), true)
  })

  const pricing: Status = { id: "s-pricing", label: "Pricing", color: "red", group: "preparing" }
  const waitingOnDocs: Status = { id: "s-docs", label: "Awaiting award", color: "teal", group: "submitted" }
  const custom = [...DEFAULT_BID_STATUSES.map((status) => (status.id === "saved" ? { ...status, label: "Shortlist" } : status)), pricing, waitingOnDocs]

  await t.test("a list is refused when it breaks a rule", async () => {
    const refused = async (statuses: unknown, pattern = /Invalid statuses/) => assert.rejects(saveList("bid", statuses as Status[], 0), pattern)
    await refused([])
    await refused(DEFAULT_BID_STATUSES.filter((status) => status.id !== "saved"))
    await refused(DEFAULT_BID_STATUSES.filter((status) => status.id !== "submitted"))
    await refused(DEFAULT_BID_STATUSES.filter((status) => ["saved", "submitted"].includes(status.id)))
    await refused([...DEFAULT_BID_STATUSES, { ...pricing, label: "saved" }])
    await refused([...DEFAULT_BID_STATUSES, { ...pricing, label: "  " }])
    await refused([...DEFAULT_BID_STATUSES, { ...pricing, color: "#ff0000" }])
    await refused([...DEFAULT_BID_STATUSES, { ...pricing, group: "won" }])
    await refused([...DEFAULT_BID_STATUSES, { ...pricing, extra: 1 }])
    await refused([...DEFAULT_BID_STATUSES, ...Array.from({ length: 16 }, (_, n) => ({ ...pricing, id: `x${n}`, label: `X${n}` }))])
    // A built-in status can't be turned into another kind.
    await refused(DEFAULT_BID_STATUSES.map((status) => (status.id === "submitted" ? { ...status, group: "ready" } : status)))
  })

  await t.test("a saved list is used, and a stale save is refused", async () => {
    const saved = await saveList("bid", custom, 0)
    assert.equal(saved.version, 1)
    assert.deepEqual(saved.statuses, custom)
    await assert.rejects(saveList("bid", DEFAULT_BID_STATUSES, 0), (error: { code?: string }) => error.code === "PT409")
    // The table itself refuses a broken list too.
    await assert.rejects(db.query("update public.workspace_statuses set statuses='[]'"), /check constraint/)
  })

  await t.test("a bid takes a status of its stage only", async () => {
    const moved = await patch(one, { stage: "preparing", status: "s-pricing" })
    assert.deepEqual([moved.stage, moved.status], ["preparing", "s-pricing"])
    await assert.rejects(patch(one, { stage: "ready", status: "s-pricing" }), /Status unavailable/)
    await assert.rejects(patch(one, { stage: "preparing", status: "nope" }), /Status unavailable/)
    // The previous release only sends the stage.
    assert.equal((await patch(one, { stage: "preparing" })).status, null)
    assert.equal((await patch(one, { stage: "preparing", status: "s-pricing" })).status, "s-pricing")
    // Other edits leave it alone, and the stage's own status is stored as null.
    assert.equal((await patch(one, { notes: "Hello" })).status, "s-pricing")
    assert.equal((await patch(one, { stage: "reviewing", status: "reviewing" })).status, null)
    await patch(one, { stage: "preparing", status: "s-pricing" })
  })

  await t.test("a submitted bid keeps its date when it moves within submitted", async () => {
    const moved = await patch(three, { stage: "submitted", status: "s-docs" })
    assert.equal(moved.status, "s-docs")
    assert.ok(moved.submitted_at)
  })

  await t.test("the list filters and counts by status", async () => {
    const all = await counts()
    assert.deepEqual(all.counts, { saved: 0, reviewing: 1, preparing: 0, ready: 0, submitted: 0, "s-pricing": 1, "s-docs": 1 })
    assert.deepEqual((await counts("s-pricing")).items.map((item) => item.id), [one])
    assert.equal((await counts("preparing")).total, 0)
  })

  await t.test("bids on a removed status move to the first one left in its part", async () => {
    const left = custom.filter((status) => !["reviewing", "s-docs"].includes(status.id))
    await saveList("bid", left, 1)
    const moved = await get(two)
    const expected = replacementFor("bid", custom, custom.find((status) => status.id === "reviewing")!)!
    assert.deepEqual([moved.stage, moved.status], [expected.group, null])
    assert.deepEqual([(await get(three)).stage, (await get(three)).status], ["submitted", null])
    // A stage that has no status any more lands on one that does.
    const back = await patch(two, { stage: "reviewing" })
    assert.deepEqual([back.stage, back.status], ["preparing", null])
  })

  await t.test("people go on and off many bids at once", async () => {
    const assign = (ids: string[], add: string[], remove: string[] = []) => scalar<Record<string, string[]>>("public.set_workspace_bid_assignees($1,$2::uuid[],$3::uuid[],$4::uuid[])", [company, ids, add, remove])
    const version = (await get(one)).version
    assert.deepEqual(await assign([one, two], [C]), { [one]: [C], [two]: [C] })
    assert.deepEqual(await assign([one], [A, C]), { [one]: [C, A] })
    assert.equal((await get(one)).version, version)
    assert.deepEqual((await counts("all", A)).items.map((item) => item.id), [one])
    assert.equal((await counts("all", C)).total, 2)
    await assert.rejects(assign([one], [B]), /Choose someone in this workspace/)
    assert.deepEqual(await assign([two], [], [C]), { [two]: [] })
    await assign([two], [C])
  })

  await t.test("the person assigned hears about it, the person assigning doesn't", async () => {
    const bell = async () => (await scalar<ActivityPage>("public.list_workspace_activity($1)", [company])).items.flatMap((item) => item.reasons.map((reason) => reason.kind as string)).filter((kind) => kind === "bid_assigned")
    assert.deepEqual(await bell(), [])
    await login(C)
    assert.equal((await bell()).length, 2)
    await login(A)
  })

  const price = await addTodo(one, "Price it")
  const visit = await addTodo(two, "Site visit")
  const loose = await addTodo(three, "Nobody has this")

  await t.test("to-do statuses follow whether the to-do is done", async () => {
    const [blocked] = await setTodos([price], { status: "blocked" })
    assert.deepEqual([blocked.status, blocked.completed_at], ["blocked", null])
    // Ticking it off in the previous release or the bid panel.
    await scalar("public.set_workspace_todo_done($1,$2,true)", [company, price])
    assert.deepEqual([(await todo(price)).status, Boolean((await todo(price)).completed_at)], [null, true])
    const rows = await setTodos([price, visit], { status: "waiting" })
    assert.deepEqual(rows.map((row) => [row.status, row.completed_at]), [["waiting", null], ["waiting", null]])
    const [done] = await setTodos([visit], { status: "done" })
    assert.deepEqual([done.status, Boolean(done.completed_at)], [null, true])
    await setTodos([visit], { status: "todo" })
    assert.equal((await todo(visit)).completed_at, null)
    await assert.rejects(setTodos([price], { status: "nope" }), /Status unavailable/)
    await assert.rejects(setTodos([price], { label: "x" }), /Invalid update/)
  })

  await t.test("many to-dos take a date or a person together", async () => {
    const rows = await setTodos([price, visit], { due_on: "2026-12-20", assignee_id: A })
    assert.deepEqual(rows.map((row) => row.assignee_id), [A, A])
    await assert.rejects(setTodos([price], { assignee_id: B }), /./)
    await setTodos([price], { assignee_id: null, due_on: null })
    assert.equal((await todo(price)).due_on, null)
  })

  await t.test("a removed to-do status moves its to-dos", async () => {
    await saveList("todo", DEFAULT_TODO_STATUSES.filter((status) => status.id !== "waiting"), 0)
    assert.equal((await todo(price)).status, "in-progress")
    await saveList("todo", DEFAULT_TODO_STATUSES.filter((status) => ["todo", "done"].includes(status.id)), 1)
    assert.equal((await todo(price)).status, null)
    assert.equal((await todo(price)).completed_at, null)
    await saveList("todo", DEFAULT_TODO_STATUSES, 2)
  })

  await t.test("mine is what I have, plus what nobody has on my bids", async () => {
    const mine = await todos()
    assert.deepEqual(mine.items.map((item) => item.label).sort(), ["Price it", "Site visit"])
    assert.equal(mine.mine, 2)
    assert.equal(mine.solo, false)
    assert.equal(mine.items[0].bid_title.startsWith("Tender"), true)
    assert.deepEqual((await todos("all")).items.map((item) => item.label).sort(), ["Nobody has this", "Price it", "Site visit"])
    assert.deepEqual((await todos("all", "done")).items.map((item) => item.label), ["Old and done"])
    assert.equal((await todos("all", "done")).mine, 2)
    assert.ok(loose)
  })

  await t.test("an outsider reads and changes nothing", async () => {
    await login(B)
    assert.deepEqual(await todos("all"), { solo: false, mine: 0, total: 0, items: [] })
    assert.equal(await scalar<number>("(select count(*)::int from public.workspace_statuses)"), 0)
    assert.equal(await scalar<number>("(select count(*)::int from public.workspace_bid_assignees)"), 0)
    await assert.rejects(saveList("bid", DEFAULT_BID_STATUSES, 2), (error: { code?: string }) => error.code === "42501")
    await assert.rejects(setTodos([price], { status: "done" }), /To-do unavailable/)
    assert.equal(await scalar<number>("public.delete_workspace_todos($1,$2::uuid[])", [company, [price]]), 0)
    await assert.rejects(scalar("public.set_workspace_bid_assignees($1,$2::uuid[],$3::uuid[])", [company, [one], [B]]), /Bid unavailable/)
    await assert.rejects(db.query("insert into public.workspace_bid_assignees(bid_id,company_id,user_id) values($1,$2,$3)", [one, company, B]), /row-level security/)
    // In a workspace of one, everything open is yours.
    const bid = await save("t1", other)
    await addTodo(bid, "Mine anyway", other)
    assert.equal((await scalar<Listed>("public.list_workspace_todos($1)", [other])).mine, 1)
    await login(A)
  })

  await t.test("signed-out visitors have no access", async () => {
    await db.exec("reset role;set role anon")
    for (const call of ["save_workspace_statuses(null,null,null,null)", "update_workspace_todos(null,null,null)", "delete_workspace_todos(null,null)", "list_workspace_todos(null)", "set_workspace_bid_assignees(null,null)"])
      await assert.rejects(db.query(`select public.${call}`), /permission denied/)
    await login(A)
  })

  await t.test("leaving the workspace takes someone off its bids", async () => {
    await db.exec("reset role;set role service_role")
    await scalar("public.remove_workspace_member($1,$2,$3)", [A, company, C])
    await login(A)
    assert.deepEqual((await counts()).items.flatMap((item) => item.assignees), [A])
  })

  await t.test("deleting works for many to-dos, and for a bid with people on it", async () => {
    assert.equal(await scalar<number>("public.delete_workspace_todos($1,$2::uuid[])", [company, [price, visit]]), 2)
    await scalar("public.delete_workspace_bid($1,$2,$3)", [company, one, (await get(one)).version])
    assert.equal(await scalar<number>("(select count(*)::int from public.workspace_bid_assignees where bid_id=$1)", [one]), 0)
  })
})
