import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", M = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", X = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`
const MB = 1024 * 1024

// A minimal stand-in for Supabase Storage's schema (as in service-space-database.test.ts).
const STORAGE = `create schema storage;
  create table storage.buckets(id text primary key,name text not null,public boolean default false,file_size_limit bigint,allowed_mime_types text[]);
  create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text not null,owner uuid default auth.uid(),metadata jsonb,created_at timestamptz default now(),unique(bucket_id,name));
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
  grant usage on schema storage to anon,authenticated,service_role;
  grant select,insert,update,delete on storage.objects to authenticated,service_role;`

test("files on a bid: shared with its workspace and nobody else", async t => {
  const db = new PGlite(); t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now()),('${M}','m@example.test',now()),('${X}','x@example.test',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text,status text default 'active',listing_type text default 'ocds',captured_at timestamptz default now());
    insert into public.tenders(ocid,title) values('ocds-1','One'),('ocds-2','Two');
    grant select on public.tenders to authenticated,service_role;
    ${STORAGE}`)
  for (const file of ["20261008153243_customer_accounts.sql", "20261012112923_bid_workspace.sql", "20261015124223_shared_workspaces.sql", "20261020184000_activity_inbox.sql", "20261201170000_stop_conflict_retry_loop.sql", "20261206090000_notification_preferences.sql", "20261211120000_stop_default_todo_lists.sql", "20261211140000_workspace_bid_todos.sql", "20261225090000_workspace_bid_files.sql", "20261226100000_filled_copies.sql"])
    await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"))

  const login = (id: string) => db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${id}'`)
  const root = () => db.exec("reset role;set request.jwt.claim.sub=''")
  const value = async <T>(sql: string, args: unknown[] = []) => (await db.query<{ value: T }>(`select ${sql} as value`, args)).rows[0].value
  const names = async () => (await db.query<{ name: string }>("select name from public.workspace_bid_files order by name")).rows.map((row) => row.name)
  await db.exec("set role service_role")
  const company = await value<string>("public.bootstrap_customer_workspace($1)", [A])
  const other = await value<string>("public.bootstrap_customer_workspace($1)", [X])
  await root()
  await db.query("insert into public.company_memberships(company_id,user_id,role) values($1,$2,'member')", [company, M])
  await login(A)
  const bid = await value<string>("(public.save_workspace_bid($1,'ocds-1')).id", [company])
  const second = await value<string>("(public.save_workspace_bid($1,'ocds-2')).id", [company])
  await login(X)
  const otherBid = await value<string>("(public.save_workspace_bid($1,'ocds-1')).id", [other])

  const path = (n: number, b = bid, c = company) => `${c}/${b}/${uuid(n)}.pdf`
  const store = (name: string, size = 2048) => db.query("insert into storage.objects(bucket_id,name,metadata) values('bid-files',$1,$2)", [name, JSON.stringify({ size })])
  const add = (n: number, name: string, b = bid, c = company) => db.query("insert into public.workspace_bid_files(id,company_id,bid_id,name,extension) values($1,$2,$3,$4,'pdf') returning size_bytes,created_by,path", [uuid(n), c, b, name])
  const room = (size = 0, b = bid, c = company) => value<string>("public.check_bid_file_room($1,$2,$3)", [c, b, size])

  await t.test("a stored file goes on the bid with its real size and author", async () => {
    await login(A)
    await assert.rejects(add(1, "SBD 4.pdf"), /File not stored/)
    await store(path(1))
    assert.deepEqual((await add(1, "SBD 4.pdf")).rows, [{ size_bytes: 2048, created_by: A, path: path(1) }])
    await assert.rejects(add(1, "SBD 4.pdf"), /duplicate key/)
    for (const name of ["", " padded.pdf", "a".repeat(201)]) await assert.rejects(db.query("update public.workspace_bid_files set name=$1", [name]), /check constraint/)
  })

  await t.test("a teammate sees, renames and deletes it; the rest can't be changed", async () => {
    await login(M)
    assert.deepEqual(await names(), ["SBD 4.pdf"])
    await db.exec("update public.workspace_bid_files set name='SBD 4 signed.pdf'")
    assert.deepEqual(await names(), ["SBD 4 signed.pdf"])
    for (const change of ["size_bytes=1", `bid_id='${second}'`, `company_id='${other}'`, "extension='exe'", `created_by='${A}'`])
      await assert.rejects(db.exec(`update public.workspace_bid_files set ${change}`), /permission denied/)
    await assert.rejects(db.query("insert into public.workspace_bid_files(id,company_id,bid_id,name,extension,created_by) values($1,$2,$3,'x','pdf',$4)", [uuid(2), company, bid, A]), /permission denied/)
  })

  await t.test("another workspace can't see, add, change or remove anything", async () => {
    await login(X)
    assert.deepEqual(await names(), [])
    assert.equal((await db.query("select 1 from storage.objects")).rows.length, 0)
    await assert.rejects(store(path(3)), /row-level security/)
    await assert.rejects(store(path(3, bid, other)), /row-level security/)
    await assert.rejects(add(1, "Mine now.pdf"), /row-level security|duplicate key/)
    await assert.rejects(add(3, "x.pdf", bid, other), /File not stored/)
    assert.equal((await db.query("update public.workspace_bid_files set name='x.pdf' returning 1")).rows.length, 0)
    assert.equal((await db.query("delete from public.workspace_bid_files returning 1")).rows.length, 0)
    assert.equal((await db.query("delete from storage.objects returning 1")).rows.length, 0)
    assert.equal(await room(), "gone")
    assert.equal(await room(0, bid, other), "gone")
    assert.equal(await room(0, otherBid, other), "ok")
    assert.deepEqual((await db.query("select * from public.list_unused_bid_files($1)", [company])).rows, [])
    await db.exec("reset role;set role anon")
    await assert.rejects(names(), /permission denied/)
    await assert.rejects(room(), /permission denied/)
  })

  await t.test("a file can't join a bid in another workspace, even one the person belongs to", async () => {
    await root()
    await db.query("insert into public.company_memberships(company_id,user_id,role) values($1,$2,'member')", [other, M])
    // Stored under a workspace and bid that don't belong together.
    await store(path(4, bid, other))
    await login(M)
    await assert.rejects(add(4, "x.pdf", bid, other), /foreign key/)
    await root()
    await db.exec(`delete from storage.objects where name='${path(4, bid, other)}';delete from public.company_memberships where company_id='${other}' and user_id='${M}'`)
  })

  await t.test("a filled-in copy says which form it is of, for good, and only its own workspace sees it", async () => {
    await login(A)
    const form = uuid(900)
    await store(path(6))
    await db.query("insert into public.workspace_bid_files(id,company_id,bid_id,name,extension,filled_from) values($1,$2,$3,'SBD 4 (filled).pdf','pdf',$4)", [uuid(6), company, bid, form])
    const copies = async () => (await db.query<{ id: string }>("select id from public.workspace_bid_files where filled_from=$1", [form])).rows.length
    await login(M)
    assert.equal(await copies(), 1)
    await assert.rejects(db.exec("update public.workspace_bid_files set filled_from=null"), /permission denied/)
    await login(X)
    assert.equal(await copies(), 0)
    // Every other file has none.
    await login(A)
    assert.equal((await db.query("select 1 from public.workspace_bid_files where id=$1 and filled_from is null", [uuid(1)])).rows.length, 1)
    await db.query("delete from public.workspace_bid_files where id=$1", [uuid(6)])
    await db.exec("delete from storage.objects")
  })

  await t.test("storage takes only a bid's own path, never replaces, and keeps files that are on a bid", async () => {
    await login(A)
    for (const name of ["x.pdf", `${company}/${bid}/x.pdf`, `${company}/${bid}/${uuid(5)}`, `${company}/${otherBid}/${uuid(5)}.pdf`, `${company}/${bid}/../${uuid(5)}.pdf`])
      await assert.rejects(store(name), /row-level security/)
    assert.equal((await db.query("update storage.objects set metadata='{}' returning 1")).rows.length, 0)
    assert.equal((await db.query("delete from storage.objects returning 1")).rows.length, 0)
    await db.query("delete from public.workspace_bid_files where id=$1", [uuid(1)])
    assert.equal((await db.query("delete from storage.objects returning 1")).rows.length, 1)
  })

  await t.test("the limits: 50 on a bid, 250 MB in a workspace, 850 MB in all", async () => {
    await login(A)
    for (let n = 100; n < 150; n++) { await store(path(n), 1); await add(n, `${n}.pdf`) }
    assert.equal(await room(), "bid")
    await assert.rejects(store(path(150)), /row-level security/)
    await root(); await store(path(150)); await login(A)
    await assert.rejects(add(150, "One too many.pdf"), /50 files/)
    await db.exec("delete from public.workspace_bid_files")
    await db.exec("delete from storage.objects")
    await root(); await store(path(200, second), 240 * MB); await login(A)
    assert.equal(await room(10 * MB), "ok")
    assert.equal(await room(10 * MB + 1), "workspace")
    await login(X)
    assert.equal(await room(25 * MB, otherBid, other), "ok")
    await root()
    await db.exec("insert into storage.buckets(id,name) values('service-files','service-files')")
    await db.query("insert into storage.objects(bucket_id,name,metadata) values('service-files','x',$1)", [JSON.stringify({ size: 600 * MB })])
    await login(X)
    assert.equal(await room(10 * MB, otherBid, other), "ok")
    assert.equal(await room(10 * MB + 1, otherBid, other), "service")
    await root(); await db.exec("delete from storage.objects")
  })

  await t.test("deleting a bid drops its files and lists what storage still holds", async () => {
    await login(A)
    await store(path(300)); await add(300, "Pack.pdf")
    await store(path(301, second)); await add(301, "Other bid.pdf", second)
    await store(path(302, second))
    const unused = async () => (await db.query<{ name: string }>("select * from public.list_unused_bid_files($1) as name", [company])).rows.map((row) => row.name)
    assert.deepEqual(await unused(), [])
    const version = await value<number>("(select version from public.workspace_bids where id=$1)", [bid])
    assert.equal(await value("public.delete_workspace_bid($1,$2,$3)", [company, bid, version]), true)
    assert.deepEqual(await names(), ["Other bid.pdf"])
    assert.deepEqual(await unused(), [path(300)])
    // One that was uploaded but never added is left alone until its link has long run out.
    await root(); await db.query("update storage.objects set created_at=now()-interval '4 hours' where name=$1", [path(302, second)]); await login(M)
    assert.deepEqual((await unused()).sort(), [path(300), path(302, second)].sort())
    assert.equal((await db.query("delete from storage.objects returning 1")).rows.length, 2)
  })

  await t.test("someone who leaves loses access; their files stay", async () => {
    await login(M)
    await store(path(400, second)); await add(400, "From M.pdf", second)
    await root(); await db.query("delete from public.company_memberships where company_id=$1 and user_id=$2", [company, M])
    await login(M)
    assert.deepEqual(await names(), [])
    assert.equal((await db.query("select 1 from storage.objects")).rows.length, 0)
    await root(); await db.query("delete from auth.users where id=$1", [M]).catch(() => undefined); await login(A)
    assert.deepEqual(await names(), ["From M.pdf", "Other bid.pdf"])
  })
})
