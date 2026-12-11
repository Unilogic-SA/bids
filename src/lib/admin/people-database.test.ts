import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"

test("admin people functions find accounts and show no workspace content", async t => {
  const db = new PGlite(); t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false,created_at timestamptz default now(),last_sign_in_at timestamptz,banned_until timestamptz);
    create table auth.identities(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users(id),provider text);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at,created_at) values
      ('${A}','thandi@acme.example',now(),now()-interval '3 days'),
      ('${B}','sipho_100%@other.example',now(),now()-interval '2 days'),
      ('${C}','owner@openbid.example',now(),now()-interval '1 day');
    insert into auth.identities(user_id,provider) values('${A}','email'),('${A}','google'),('${B}','email');
    create table public.admin_users(email text primary key,user_id uuid,role text);
    insert into public.admin_users(email,user_id,role) values('owner@openbid.example',null,'owner');
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text);`)
  for (const file of ["20261008153243_customer_accounts.sql", "20261012112923_bid_workspace.sql", "20261015124223_shared_workspaces.sql", "20261211180000_service_requests.sql", "20261212110000_admin_people.sql"])
    await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"))
  await db.exec("set role service_role")
  const company = (await db.query<{ id: string }>("select public.bootstrap_customer_workspace($1) as id", [A])).rows[0].id
  await db.query("update public.companies set name='Acme Trading' where id=$1", [company])
  await db.query("insert into public.profiles(user_id,display_name) values($1,'Thandi M') on conflict(user_id) do update set display_name=excluded.display_name", [A])
  await db.query("insert into public.service_requests(user_id,company_id,service_slug,contact_name,phone) values($1,$2,'csd-registration','Thandi','082 000 0000')", [A, company])
  const list = async (q: string, limit = 50, offset = 0) => (await db.query<{ user_id: string; total_count: number; workspace_count: number }>("select * from public.admin_list_people($1,$2,$3)", [q, limit, offset])).rows

  await t.test("part of an email or a name finds the account", async () => {
    assert.deepEqual((await list("ACME")).map((r) => r.user_id), [A])
    assert.deepEqual((await list("thandi m")).map((r) => r.user_id), [A])
    assert.deepEqual((await list("")).map((r) => r.user_id), [C, B, A])
    assert.equal(Number((await list("", 1, 1))[0].total_count), 3)
    assert.equal((await list("acme"))[0].workspace_count, 1)
  })

  await t.test("% and _ in a search are plain characters", async () => {
    assert.deepEqual((await list("100%")).map((r) => r.user_id), [B])
    assert.deepEqual((await list("_")).map((r) => r.user_id), [B])
    assert.deepEqual(await list("%"), (await list("100%")).slice(0, 1))
  })

  await t.test("a person's page lists sign-in methods, workspaces and requests only", async () => {
    const person = (await db.query<{ p: Record<string, unknown> }>("select public.admin_person($1) as p", [A])).rows[0].p
    assert.deepEqual(person.sign_in_methods, ["email", "google"])
    assert.equal(person.display_name, "Thandi M")
    assert.equal(person.is_admin, false)
    assert.deepEqual((person.workspaces as Array<{ name: string; role: string }>).map((w) => [w.name, w.role]), [["Acme Trading", "owner"]])
    assert.equal((person.requests as unknown[]).length, 1)
    assert.deepEqual(Object.keys(person).sort(), ["banned_until", "created_at", "display_name", "email", "email_confirmed_at", "id", "is_admin", "last_sign_in_at", "requests", "sign_in_methods", "workspaces"])
    const admin = (await db.query<{ p: Record<string, unknown> }>("select public.admin_person($1) as p", [C])).rows[0].p
    assert.equal(admin.is_admin, true)
  })

  await t.test("signed-in customers and anonymous callers can't call either function", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`reset role;set role ${role};set request.jwt.claim.sub='${A}'`)
      await assert.rejects(db.query("select * from public.admin_list_people('')"), /permission denied/)
      await assert.rejects(db.query("select public.admin_person($1)", [A]), /permission denied/)
    }
    await db.exec("reset role")
  })
})
