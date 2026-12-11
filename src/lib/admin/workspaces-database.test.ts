import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"

test("admin workspace functions show team and counts but no workspace content", async t => {
  const db = new PGlite(); t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','owner@acme.example',now()),('${B}','member@acme.example',now()),('${C}','solo@other.example',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text,status text default 'active',listing_type text default 'ocds',captured_at timestamptz default now());
    grant select on public.tenders to authenticated, service_role;
    insert into public.tenders(ocid,title,closing_at) values('t-1','Tender one',now()+interval '20 days');`)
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
    "20261212120000_admin_workspaces.sql",
  ])
    await db.exec(await readFile("supabase/migrations/" + file, "utf8"))

  await db.exec("set role service_role")
  const scalar = async <T>(sql: string, args: unknown[] = []) => (await db.query<{ value: T }>(`select ${sql} as value`, args)).rows[0].value
  const acme = await scalar<string>("public.bootstrap_customer_workspace($1)", [A])
  await scalar<string>("public.bootstrap_customer_workspace($1)", [C])
  await db.query("update public.companies set name='Acme Trading' where id=$1", [acme])
  await db.query("insert into public.company_memberships(company_id,user_id,role) values($1,$2,'member')", [acme, B])
  const bid = (await db.query<{ id: string }>("insert into public.workspace_bids(company_id,tender_ocid,notes) values($1,'t-1','Private strategy note') returning id", [acme])).rows[0].id
  await db.query("insert into public.workspace_activity_events(company_id,bid_id,kind,payload) values($1,$2,'deadline','{\"title\":\"Secret tender title\"}')", [acme, bid])
  await db.query(
    "insert into public.workspace_invitations(company_id,email_normalized,token_hash,invited_by,send_status,send_error_code) values($1,'new@acme.example',$2,$3,'failed','rejected')",
    [acme, "a".repeat(64), A]
  )

  await t.test("searching the owner's email or the name finds the workspace", async () => {
    const find = async (q: string) => (await db.query<{ id: string; member_count: number; bid_count: number; failed_invitation_count: number; total_count: number }>("select * from public.admin_list_workspaces($1)", [q])).rows
    assert.deepEqual((await find("owner@acme")).map((r) => r.id), [acme])
    assert.deepEqual((await find("ACME TRAD")).map((r) => r.id), [acme])
    const [row] = await find("owner@acme")
    assert.equal(row.member_count, 2)
    assert.equal(row.bid_count, 1)
    assert.equal(row.failed_invitation_count, 1)
    assert.equal(Number(row.total_count), 1)
    assert.equal((await find("")).length, 2)
    assert.equal((await find("%")).length, 0)
  })

  await t.test("a workspace's page shows members, invitations with error codes, counts and event kinds only", async () => {
    const w = await scalar<Record<string, unknown>>("public.admin_workspace($1)", [acme])
    assert.deepEqual((w.members as Array<{ email: string; role: string }>).map((m) => [m.email, m.role]), [["owner@acme.example", "owner"], ["member@acme.example", "member"]])
    const [invite] = w.invitations as Array<{ send_status: string; send_error_code: string }>
    assert.equal(invite.send_status, "failed")
    assert.equal(invite.send_error_code, "rejected")
    assert.deepEqual(w.counts, { bids_active: 1, bids_archived: 0, bids_submitted: 0, todos_open: 0, todos_done: 0, quotes: 0, quotes_sent: 0 })
    assert.deepEqual((w.events as Array<Record<string, unknown>>).map((e) => Object.keys(e).sort()), [["detected_at", "kind"]])
    const text = JSON.stringify(w)
    assert.ok(!text.includes("Private strategy note"))
    assert.ok(!text.includes("Secret tender title"))
    assert.ok(!text.includes("a".repeat(64)))
  })

  await t.test("signed-in customers and anonymous callers can't call either function", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`reset role;set role ${role};set request.jwt.claim.sub='${A}'`)
      await assert.rejects(db.query("select * from public.admin_list_workspaces('')"), /permission denied/)
      await assert.rejects(db.query("select public.admin_workspace($1)", [acme]), /permission denied/)
    }
    await db.exec("reset role")
  })
})
