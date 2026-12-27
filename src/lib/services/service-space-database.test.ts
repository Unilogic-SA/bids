import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

import { earlierThan, mergeMessages, type ServiceMessage } from "./thread"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", T = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
const FILE = "0f8fad5b-d9cb-469f-a165-70867728950e"
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`

// A minimal stand-in for Supabase Storage's schema (as in profile-photos-database.test.ts).
const STORAGE = `create schema storage;
  create table storage.buckets(id text primary key,name text not null,public boolean default false,file_size_limit bigint,allowed_mime_types text[]);
  create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text not null,owner uuid default auth.uid(),metadata jsonb,unique(bucket_id,name));
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
  create function storage.extension(name text) returns text language sql immutable as $$ select reverse(split_part(reverse(split_part(name,'/',-1)),'.',1)) $$;
  grant usage on schema storage to anon,authenticated,service_role;
  grant select,insert,delete on storage.objects to authenticated,service_role;
  grant select on storage.buckets to anon,authenticated,service_role;`

type Message = ServiceMessage
type Thread = {
  request: { status: string; lastTeamAt: string | null; tender: { title: string; reference: string } | null; person: { name: string } | null; details: Record<string, unknown> }
  messages: Message[]
  earlier: boolean
  quotes: { id: string; amountCents: number; status: string }[]
}
type Inbox = { items: { id: string; needsReply: boolean; unread: boolean; email: string; last: { body: string } | null }[]; total: number; counts: Record<string, number> }

test("the service space: requests, messages, files, quotes and the team's side", async t => {
  const db = new PGlite(); t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false,created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now()),('${B}','b@example.test',now()),('${T}','team@example.test',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text);
    insert into public.tenders(ocid,tender_no,title,bid_description,buyer_name,closing_at) values('ocds-1','RFQ 12','RFQ 12','Cleaning services','City of Test',now()+interval '9 days');
    grant select on public.tenders to authenticated,service_role;
    create table public.admin_users(email text primary key,user_id uuid,role text);
    insert into public.admin_users values('team@example.test','${T}','owner');
    ${STORAGE}`)
  for (const file of ["20261008153243_customer_accounts.sql", "20261012112923_bid_workspace.sql", "20261015124223_shared_workspaces.sql", "20261211180000_service_requests.sql", "20261211190000_service_request_rate_limit.sql", "20261212140000_profile_photos.sql"])
    await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"))

  const login = (id: string) => db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${id}'`)
  const service = () => db.exec("reset role;set request.jwt.claim.sub='';set role service_role")
  const value = async <X>(sql: string, args: unknown[] = []) => (await db.query<{ value: X }>(`select ${sql} as value`, args)).rows[0].value

  // A request from before this migration, with a retired service.
  await service()
  for (const id of [A, B, T]) await db.query("select public.bootstrap_customer_workspace($1)", [id])
  await db.query("insert into public.profiles(user_id,display_name) values($1,'Team Person') on conflict(user_id) do update set display_name=excluded.display_name", [T])
  const old = (await db.query<{ id: string }>("insert into service_requests(user_id,service_slug,contact_name,phone,admin_note) values($1,'csd-registration','Bongi','082 123 4567','private note') returning id", [B])).rows[0].id

  await db.exec("reset role")
  await db.exec(await readFile("supabase/migrations/20261213090000_service_space.sql", "utf8"))

  const thread = (id: string, after: string | null = null, before: string | null = null) => value<Thread | null>("public.service_thread($1,$2,$3)", [id, after, before])
  const inbox = (view = "open", query = "", limit = 50, offset = 0) => value<Inbox>("public.admin_list_service_requests($1,$2,$3,$4)", [view, query, limit, offset])
  const send = (id: string, n: number, body: string, files: unknown[] = []) => value<Message>("public.send_service_message($1,$2,$3,$4)", [id, uuid(n), body, JSON.stringify(files)])
  const teamSend = (id: string, n: number, body: string, files: unknown[] = []) => value<Message>("public.admin_send_service_message($1,$2,$3,$4,$5)", [T, id, uuid(n), body, JSON.stringify(files)])
  const quote = (id: string, n: number, cents: number, summary = "Full draft") => value<Message>("public.admin_send_service_quote($1,$2,$3,$4,$5)", [T, id, uuid(n), cents, summary])

  let mine = ""
  await t.test("a request carries its answers and tender, needs no phone, and gets a person", async () => {
    await login(A)
    mine = (await db.query<{ id: string }>(`insert into service_requests(user_id,service_slug,contact_name,details,tender_ocid) values($1,'tender-drafting','Thandi','{"help":["whole"]}','ocds-1') returning id`, [A])).rows[0].id
    const space = await thread(mine)
    assert.equal(space?.request.status, "new")
    assert.equal(space?.request.tender?.title, "Cleaning services")
    assert.deepEqual(space?.request.person, { name: "Team Person", avatarPath: null })
    assert.deepEqual(space?.request.details, { help: ["whole"] })
    assert.deepEqual(space?.messages, [])
    await assert.rejects(db.query("insert into service_requests(user_id,service_slug,contact_name,chat_open) values($1,'tender-drafting','Thandi',false)", [A]), /permission denied/)
    await assert.rejects(db.query("insert into service_requests(user_id,service_slug,contact_name,details) values($1,'tender-drafting','Thandi','[]')", [A]), /check constraint/)
  })

  await t.test("the customer writes as themselves only, and sending twice adds one message", async () => {
    await login(A)
    assert.equal((await send(mine, 1, "  Hello \n")).body, "Hello")
    await send(mine, 1, "Hello")
    const space = await thread(mine)
    assert.deepEqual(space?.messages.map((m) => [m.sender, m.kind, m.body]), [["customer", "text", "Hello"]])
    await assert.rejects(send(mine, 2, "  "), /service_message_empty/)
    await assert.rejects(db.query("insert into service_messages(request_id,body,sender) values($1,'Fake','team')", [mine]), /permission denied/)
    await assert.rejects(db.query("update service_messages set body='x' where request_id=$1", [mine]), /permission denied/)
    await assert.rejects(db.query("delete from service_messages where request_id=$1", [mine]), /permission denied/)
  })

  await t.test("nobody else can see or write in the space", async () => {
    await login(B)
    assert.equal(await thread(mine), null)
    await assert.rejects(send(mine, 3, "Hi"), /row-level security/)
    for (const table of ["service_messages", "service_message_files", "service_quotes"]) assert.equal((await db.query(`select id from ${table}`)).rows.length, 0)
    assert.equal((await value<unknown[]>("public.list_my_service_requests()")).length, 1)
    await db.exec("reset role;set role anon")
    await assert.rejects(thread(mine), /permission denied/)
    await assert.rejects(db.query("select id from service_messages"), /permission denied/)
  })

  await t.test("the team's functions and columns are closed to customers", async () => {
    await login(A)
    await assert.rejects(inbox(), /permission denied/)
    await assert.rejects(value("public.admin_service_request($1)", [mine]), /permission denied/)
    await assert.rejects(teamSend(mine, 4, "Hi"), /permission denied/)
    await assert.rejects(quote(mine, 5, 100000), /permission denied/)
    await assert.rejects(value("public.claim_service_email($1,'team')", [mine]), /permission denied/)
    for (const column of ["admin_note", "team_read_at", "team_emailed_at", "customer_emailed_at"]) await assert.rejects(db.query(`select ${column} from service_requests`), /permission denied/)
    for (const change of ["status='done'", "chat_open=false", "last_team_at=now()", "assigned_to=null"]) await assert.rejects(db.query(`update service_requests set ${change} where id=$1`, [mine]), /permission denied/)
  })

  await t.test("a team reply starts the work, shows as unread, and reading clears it", async () => {
    await service()
    assert.equal((await inbox()).items[0].needsReply, true)
    await teamSend(mine, 6, "Thanks, I'm looking at it")
    await teamSend(mine, 6, "Thanks, I'm looking at it")
    const item = (await inbox()).items.find((row) => row.id === mine)!
    assert.deepEqual([item.needsReply, item.unread, item.email, item.last?.body], [false, false, "a@example.test", "Thanks, I'm looking at it"])
    await login(A)
    const space = (await thread(mine))!
    assert.equal(space.request.status, "contacted")
    assert.deepEqual(space.messages.map((m) => m.status ?? m.body), ["Hello", "contacted", "Thanks, I'm looking at it"])
    assert.equal(await value<number>("public.count_my_service_updates()"), 1)
    assert.equal((await value<{ unread: boolean }[]>("public.list_my_service_requests()"))[0].unread, true)
    await db.query("update service_requests set customer_read_at=now() where id=$1", [mine])
    assert.equal(await value<number>("public.count_my_service_updates()"), 0)
    await login(B)
    await db.query("update service_requests set customer_read_at=now()-interval '1 year' where id=$1", [mine])
    await login(A)
    assert.equal(await value<number>("public.count_my_service_updates()"), 0)
  })

  await t.test("files must be stored under the request first, and only by its owner", async () => {
    const path = `${mine}/${FILE}.pdf`, file = { path, name: "CIPC certificate.pdf", mime: "application/pdf" }
    const store = (name: string) => db.query(`insert into storage.objects(bucket_id,name,metadata) values('service-files',$1,'{"size":2048}')`, [name])
    await login(B)
    await assert.rejects(store(path), /row-level security/)
    await login(A)
    await assert.rejects(store(`${mine}/report.pdf`), /row-level security/)
    await assert.rejects(store(`${old}/${FILE}.pdf`), /row-level security/)
    await assert.rejects(send(mine, 7, "", [file]), /service_file_missing/)
    await store(path)
    const message = await send(mine, 7, "", [file])
    assert.deepEqual([message.body, message.files[0].name, message.files[0].size], ["", "CIPC certificate.pdf", 2048])
    await assert.rejects(send(mine, 8, "", [{ ...file, path: `${old}/${FILE}.pdf` }]), /service_file_path/)
    await assert.rejects(send(mine, 9, "x", Array(6).fill(file)), /service_message_invalid/)
    await login(B)
    assert.equal((await db.query("select name from storage.objects where bucket_id='service-files'")).rows.length, 0)
    await login(A)
    assert.equal((await db.query("select name from storage.objects where bucket_id='service-files'")).rows.length, 1)
  })

  await t.test("a quote is replaced by the next one and answered once by the customer", async () => {
    await service()
    await quote(mine, 10, 250000)
    const second = await quote(mine, 11, 300000)
    assert.equal(second.kind, "quote")
    await login(B)
    assert.equal((await db.query("update service_quotes set status='accepted' where id=$1", [second.quoteId])).affectedRows, 0)
    await login(A)
    const before = (await thread(mine))!
    assert.equal(before.request.status, "quoted")
    assert.deepEqual(before.quotes.map((q) => [q.amountCents, q.status]), [[250000, "replaced"], [300000, "sent"]])
    await assert.rejects(db.query("update service_quotes set amount_cents=1 where id=$1", [second.quoteId]), /permission denied/)
    await assert.rejects(db.query("update service_quotes set status='replaced' where id=$1", [second.quoteId]), /row-level security/)
    assert.equal((await db.query("update service_quotes set status='accepted' where id=$1", [second.quoteId])).affectedRows, 1)
    assert.equal((await db.query("update service_quotes set status='declined' where id=$1", [second.quoteId])).affectedRows, 0)
    const after = (await thread(mine))!
    assert.equal(after.request.status, "in_progress")
    assert.equal(after.messages.at(-1)?.status, "in_progress")
    await service()
    assert.equal((await inbox()).items.find((row) => row.id === mine)?.needsReply, true)
  })

  await t.test("the inbox finds, counts and orders; finished work leaves it", async () => {
    await service()
    const open = await inbox()
    assert.equal(open.items[0].id, old, "the longest wait comes first")
    assert.equal((await inbox("open", "bongi")).total, 1)
    assert.equal((await inbox("open", "%")).total, 0)
    await db.query("update service_requests set status='done' where id=$1", [old])
    assert.deepEqual((await inbox()).counts, { reply: 1, open: 1, waiting: 0, done: 1, all: 2 })
    assert.equal((await inbox("done")).items[0].needsReply, false)
    assert.equal((await inbox("all", "", 1, 1)).items.length, 1)
    await login(B)
    await send(old, 50, "One more thing")
    await service()
    assert.deepEqual((await inbox()).counts, { reply: 2, open: 2, waiting: 0, done: 1, all: 2 }, "writing again brings it back")
    await db.query("update service_requests set team_handled_at=clock_timestamp() where id=$1", [old])
    assert.equal((await inbox()).total, 1)
    const context = await value<{ email: string; adminNote: string; phone: string; others: unknown[] }>("public.admin_service_request($1)", [old])
    assert.deepEqual([context.email, context.adminNote, context.phone, context.others.length], ["b@example.test", "private note", "082 123 4567", 0])
  })

  await t.test("a closed chat stops both sides writing but stays readable", async () => {
    await service()
    await db.query("update service_requests set chat_open=false where id=$1", [mine])
    await assert.rejects(teamSend(mine, 20, "Hi"), /service_request_unavailable/)
    await login(A)
    await assert.rejects(send(mine, 21, "Hi"), /row-level security/)
    assert.ok((await thread(mine))!.messages.length > 5)
    await service()
    await db.query("update service_requests set chat_open=true where id=$1", [mine])
  })

  await t.test("long conversations come in pages and only new messages after the first read", async () => {
    await service()
    for (let n = 100; n < 170; n++) await teamSend(mine, n, `Note ${n}`)
    // Several stored in the same instant, on both sides of where the page ends.
    await db.exec("reset role")
    await db.query("update service_messages set created_at=(select created_at from service_messages where body='Note 105') where body between 'Note 105' and 'Note 114'")
    await login(A)
    const latest = (await thread(mine))!
    assert.equal(latest.messages.length, 60)
    assert.equal(latest.earlier, true)
    assert.equal(latest.messages.at(-1)?.body, "Note 169")
    const older = (await thread(mine, null, earlierThan(latest.messages[0])))!
    assert.equal(older.earlier, false)
    const all = mergeMessages(older.messages, latest.messages).map((message) => message.body)
    assert.deepEqual(all.slice(-70), Array.from({ length: 70 }, (_, n) => `Note ${n + 100}`))
    assert.equal((await thread(mine, new Date(Date.now() + 60_000).toISOString()))!.messages.length, 0)
  })

  await t.test("one email per unread stretch, and none while that side is reading", async () => {
    await service()
    const claim = (to: string) => value<boolean>("public.claim_service_email($1,$2)", [mine, to])
    const read = (column: string, ago: string) => db.query(`update service_requests set ${column}=now()-interval '${ago}' where id=$1`, [mine])
    await read("customer_read_at", "10 seconds")
    assert.equal(await claim("customer"), false)
    await read("customer_read_at", "5 minutes")
    assert.equal(await claim("customer"), true)
    assert.equal(await claim("customer"), false)
    await db.query("update service_requests set customer_read_at=now()-interval '3 minutes', customer_emailed_at=now()-interval '1 hour' where id=$1", [mine])
    assert.equal(await claim("customer"), true)
    await read("team_read_at", "5 minutes")
    assert.equal(await claim("team"), true)
    assert.equal(await claim("nobody"), false)
  })

  await t.test("a runaway client is stopped at 30 messages a minute", async () => {
    await login(A)
    await assert.rejects(async () => { for (let n = 200; n < 240; n++) await send(mine, n, "spam") }, /service_message_rate_limited/)
  })
})
