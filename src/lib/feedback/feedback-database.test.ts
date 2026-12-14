import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"

test("signed-in people can send feedback and nothing else", async (t) => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    insert into auth.users(id,email,email_confirmed_at) values('${A}','a@example.test',now()),('${B}','b@example.test',now());
    create table public.tenders(ocid text primary key,tender_no text,title text,title_snippet text,bid_description text,buyer_name text,department text,closing_at timestamptz,briefing_datetime timestamptz,compulsory_briefing boolean,detail_path text,original_source_url text,detail_url text,source_listing_url text,derived_status text);`)
  for (const file of ["20261008153243_customer_accounts.sql", "20261012112923_bid_workspace.sql", "20261015124223_shared_workspaces.sql", "20261214090000_feedback.sql"])
    await db.exec(await readFile("supabase/migrations/" + file, "utf8"))
  const company = async (user: string) => {
    await db.exec("reset role;set role service_role")
    return (await db.query<{ id: string }>("select public.bootstrap_customer_workspace($1) as id", [user])).rows[0].id
  }
  const [companyA, companyB] = [await company(A), await company(B)]
  const login = (user: string) => db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${user}'`)
  const send = (message: string, companyId: string | null = companyA, clientId = crypto.randomUUID()) =>
    db.query("insert into public.feedback(message,page,company_id,client_id) values($1,'/workspace',$2,$3)", [message, companyId, clientId])

  await login(A)
  const once = crypto.randomUUID()
  await send("Love the to-dos", companyA, once)
  await assert.rejects(send("Love the to-dos", companyA, once), (error: { code?: string }) => error.code === "23505")
  await send("No workspace", null)
  await assert.rejects(send("   "), /check constraint/)
  await assert.rejects(send("x".repeat(2001)), /check constraint/)
  await assert.rejects(send("Not my workspace", companyB), /row-level security/)
  await assert.rejects(db.query("insert into public.feedback(message,user_id) values('As someone else',$1)", [B]), /permission denied/)
  for (const sql of ["select * from public.feedback", "update public.feedback set message='x'", "delete from public.feedback"]) await assert.rejects(db.query(sql), /permission denied/)

  for (let sent = 2; sent < 10; sent++) await send(`Number ${sent}`)
  await assert.rejects(send("One too many"), /feedback_rate_limited/)
  await login(B)
  await send("Someone else still can", companyB)

  await db.exec("reset role;set role anon")
  await assert.rejects(send("Not signed in", null), /permission denied/)

  // Deleting an account keeps the words, without the person.
  await db.exec("reset role;set role service_role")
  assert.equal((await db.query("select 1 from public.feedback where user_id=$1", [A])).rows.length, 10)
  await db.exec("reset role")
  await db.query("delete from public.companies where owner_user_id=$1", [B])
  await db.query("delete from auth.users where id=$1", [B])
  assert.deepEqual((await db.query("select message,user_id,company_id from public.feedback where message like 'Someone%'")).rows, [{ message: "Someone else still can", user_id: null, company_id: null }])
})
