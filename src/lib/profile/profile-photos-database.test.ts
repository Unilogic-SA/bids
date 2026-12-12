import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const FILE = "0f8fad5b-d9cb-469f-a165-70867728950e"

// A minimal stand-in for Supabase Storage's schema: the bucket table, the
// objects table with RLS, and the two helper functions the policies use.
const STORAGE = `create schema storage;
  create table storage.buckets(id text primary key,name text not null,public boolean default false,file_size_limit bigint,allowed_mime_types text[]);
  create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text not null,owner uuid default auth.uid(),unique(bucket_id,name));
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
  create function storage.extension(name text) returns text language sql immutable as $$ select reverse(split_part(reverse(split_part(name,'/',-1)),'.',1)) $$;
  grant usage on schema storage to anon,authenticated,service_role;
  grant select,insert,delete on storage.objects to authenticated;
  grant select on storage.buckets to anon,authenticated,service_role;`

test("profile photos: own folder only, constrained path, roster carries it", async t => {
  const db = new PGlite(); t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now()),('${B}','b@example.test',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text);
    ${STORAGE}`)
  for (const file of ["20261008153243_customer_accounts.sql", "20261012112923_bid_workspace.sql", "20261015124223_shared_workspaces.sql", "20261212140000_profile_photos.sql"]) await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"))
  const login = (id: string) => db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${id}'`)
  const scalar = async <T>(sql: string, args: unknown[] = []) => (await db.query<{ value: T }>(`select ${sql} as value`, args)).rows[0].value
  await db.exec("reset role;set role service_role")
  const companyA = await scalar<string>("public.bootstrap_customer_workspace($1)", [A])
  await scalar<string>("public.bootstrap_customer_workspace($1)", [B])

  await t.test("the bucket is public with type and size limits", async () => {
    const bucket = (await db.query<{ public: boolean; file_size_limit: number; allowed_mime_types: string[] }>("select public,file_size_limit,allowed_mime_types from storage.buckets where id='avatars'")).rows[0]
    assert.deepEqual({ ...bucket, file_size_limit: Number(bucket.file_size_limit) }, { public: true, file_size_limit: 524288, allowed_mime_types: ["image/webp", "image/jpeg"] })
  })

  await t.test("people write, list and delete only their own folder", async () => {
    await login(A)
    await db.exec(`insert into storage.objects(bucket_id,name) values('avatars','${A}/${FILE}.webp')`)
    await assert.rejects(db.exec(`insert into storage.objects(bucket_id,name) values('avatars','${B}/${FILE}.webp')`), /row-level security/)
    await assert.rejects(db.exec(`insert into storage.objects(bucket_id,name) values('avatars','${A}/nested/${FILE}.webp')`), /row-level security/)
    await assert.rejects(db.exec(`insert into storage.objects(bucket_id,name) values('avatars','${A}/${FILE}.svg')`), /row-level security/)
    await assert.rejects(db.exec(`insert into storage.objects(bucket_id,name) values('other','${A}/${FILE}.webp')`))
    await login(B)
    assert.equal((await db.query("select 1 from storage.objects")).rows.length, 0)
    await db.exec(`delete from storage.objects where name like '${A}/%'`)
    await login(A)
    assert.equal((await db.query("select 1 from storage.objects")).rows.length, 1)
    await db.exec(`delete from storage.objects where name='${A}/${FILE}.webp'`)
    assert.equal((await db.query("select 1 from storage.objects")).rows.length, 0)
  })

  await t.test("a profile can only point at its own folder", async () => {
    await login(A)
    await db.exec(`update public.profiles set avatar_path='${A}/${FILE}.webp' where user_id='${A}'`)
    await assert.rejects(db.exec(`update public.profiles set avatar_path='${B}/${FILE}.webp' where user_id='${A}'`), /profiles_avatar_path_own_folder/)
    await assert.rejects(db.exec(`update public.profiles set avatar_path='https://evil.test/x.jpg' where user_id='${A}'`), /profiles_avatar_path_own_folder/)
    await login(B)
    assert.equal((await db.query(`update public.profiles set avatar_path=null where user_id='${A}' returning 1`)).rows.length, 0)
  })

  await t.test("the roster returns each member's photo path", async () => {
    await db.exec("reset role;set role service_role")
    const roster = await scalar<{ members: Array<{ userId: string; avatarPath: string | null }> }>("public.read_workspace_members($1,$2)", [A, companyA])
    assert.deepEqual(roster.members.map(m => [m.userId, m.avatarPath]), [[A, `${A}/${FILE}.webp`]])
  })
})
