import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", U = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"

test("service requests are the requester's own and the team's status stays with the team", async t => {
  const db = new PGlite(); t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now()),('${B}','b@example.test',now());
    insert into auth.users(id,email) values('${U}','u@example.test');
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text);
    grant select on public.tenders to authenticated;`)
  for (const file of ["20261008153243_customer_accounts.sql", "20261012112923_bid_workspace.sql", "20261015124223_shared_workspaces.sql", "20261211180000_service_requests.sql", "20261211190000_service_request_rate_limit.sql"])
    await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"))
  const login = (id: string) => db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${id}'`)
  const service = () => db.exec("reset role;set role service_role")
  await service()
  const companyA = (await db.query<{ id: string }>("select public.bootstrap_customer_workspace($1) as id", [A])).rows[0].id
  const companyB = (await db.query<{ id: string }>("select public.bootstrap_customer_workspace($1) as id", [B])).rows[0].id
  const insert = (user: string, company: string | null, extra = "") =>
    db.query(`insert into service_requests(user_id,company_id,service_slug,contact_name,phone,price_label${extra ? "," + extra.split("=")[0] : ""})
      values($1,$2,'csd-registration','Thandi','082 123 4567','R550'${extra ? ",'" + extra.split("=")[1] + "'" : ""}) returning id,status`, [user, company])

  let id = ""
  await t.test("a verified customer inserts and reads their own request", async () => {
    await login(A)
    const row = (await insert(A, companyA)).rows[0] as { id: string; status: string }
    id = row.id
    assert.equal(row.status, "new")
    assert.equal((await db.query("select id from service_requests")).rows.length, 1)
    assert.equal((await insert(A, null)).rows.length, 1)
  })

  await t.test("nobody can request for someone else, another workspace, or set the status", async () => {
    await login(A)
    await assert.rejects(insert(B, null), /row-level security/)
    await assert.rejects(insert(A, companyB), /row-level security/)
    await assert.rejects(insert(A, null, "status=done"), /permission denied/)
    await login(U)
    await assert.rejects(insert(U, null), /row-level security/)
    await db.exec("reset role;set role anon")
    await assert.rejects(insert(A, null), /permission denied/)
  })

  await t.test("customers can't read admin notes, other people's requests, or change a request", async () => {
    await service()
    await db.query("update service_requests set status='contacted', admin_note='Called, sending docs' where id=$1", [id])
    await login(A)
    await assert.rejects(db.query("select admin_note from service_requests"), /permission denied/)
    assert.equal((await db.query<{ status: string }>("select status from service_requests where id=$1", [id])).rows[0].status, "contacted")
    await assert.rejects(db.query("update service_requests set status='done' where id=$1", [id]), /permission denied/)
    await assert.rejects(db.query("delete from service_requests where id=$1", [id]), /permission denied/)
    await login(B)
    assert.equal((await db.query("select id from service_requests")).rows.length, 0)
  })

  await t.test("the database holds each account to 5 requests an hour", async () => {
    await login(A)
    // A already has 2 from the first test.
    for (let n = 0; n < 3; n++) await insert(A, null)
    await assert.rejects(insert(A, null), /service_request_rate_limited/)
    await login(B)
    assert.equal((await insert(B, null)).rows.length, 1)
  })

  await t.test("the database checks status, slug and lengths and keeps updated_at current", async () => {
    await service()
    await assert.rejects(db.query("update service_requests set status='paid' where id=$1", [id]), /check constraint/)
    await assert.rejects(db.query("update service_requests set service_slug='Bad Slug' where id=$1", [id]), /check constraint/)
    await assert.rejects(db.query("update service_requests set contact_name='  ' where id=$1", [id]), /check constraint/)
    await assert.rejects(db.query("update service_requests set note=repeat('x',2001) where id=$1", [id]), /check constraint/)
    const before = (await db.query<{ updated_at: string }>("select updated_at from service_requests where id=$1", [id])).rows[0].updated_at
    await new Promise((resolve) => setTimeout(resolve, 5))
    await db.query("update service_requests set status='done' where id=$1", [id])
    const after = (await db.query<{ updated_at: string }>("select updated_at from service_requests where id=$1", [id])).rows[0].updated_at
    assert.ok(new Date(after) > new Date(before))
  })
})
