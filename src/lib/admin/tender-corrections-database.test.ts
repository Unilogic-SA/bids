import assert from "node:assert/strict"
import { readdir, readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const migration = (file: string) => readFile("supabase/migrations/" + file, "utf8")
const ADMIN = "00000000-0000-0000-0000-00000000000a"
const MEMBER = "00000000-0000-0000-0000-0000000000b1"
const STRANGER = "00000000-0000-0000-0000-0000000000c1"

test("public listing functions read tenders as the caller, so row level security hides notices", async () => {
  const files = (await readdir("supabase/migrations")).sort()
  for (const name of ["browse_public_tenders", "search_open_tenders", "public_buyer_activity", "public_buyer_recently_closed"]) {
    let latest = ""
    for (const file of files) {
      const sql = await migration(file)
      const at = sql.lastIndexOf(`create or replace function public.${name}(`)
      if (at >= 0) latest = sql.slice(at, sql.indexOf("$$;", at))
    }
    assert.ok(latest, name)
    assert.match(latest, /security invoker/, name)
  }
})

test("admin can hide or correct a notice, and the sync keeps the fix", async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;")
  await db.exec(`create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated;`)
  await db.exec((await migration("20260513193000_create_tender_catalog.sql")).replace("create extension if not exists pgcrypto;", ""))
  await db.exec(`create table public.company_memberships(company_id uuid, user_id uuid);
    create table public.workspace_bids(company_id uuid, tender_ocid text);
    grant select on public.company_memberships, public.workspace_bids to authenticated;
    insert into public.company_memberships values ('11111111-1111-1111-1111-111111111111', '${MEMBER}');
    insert into public.workspace_bids values ('11111111-1111-1111-1111-111111111111', 'ocds-saved');
    insert into public.tenders(ocid, release_id, tender_no, title, province, industry) values
      ('ocds-saved', 'r1', 'T1', 'Road works', 'Gauteng', 'Services: Civil'),
      ('ocds-other', 'r2', 'T2', 'Office chairs', 'Limpopo', 'Supplies: General');`)
  await db.exec(await migration("20261212140000_tender_corrections.sql"))
  await db.exec("grant usage on schema public to anon, authenticated, service_role; grant select on public.tenders to anon, authenticated;")

  const set = (ocid: string, hidden: boolean, province: string | null, industry: string | null) =>
    db.query<{ r: { changed: boolean } }>("select public.admin_set_tender_override($1, $2, $3, $4, 'Wrong notice', $5) as r", [ocid, hidden, province, industry, ADMIN])
  const visible = async (role: string, uid = "") => {
    await db.exec(`set test.uid = '${uid}'; set role ${role};`)
    const rows = await db.query<{ ocid: string }>("select ocid from public.tenders order by ocid")
    await db.exec("reset role;")
    return rows.rows.map((row) => row.ocid)
  }
  const sync = (ocid: string, province: string, industry: string) =>
    db.query(
      "insert into public.tenders(ocid, release_id, tender_no, title, province, industry) values ($1, 'r', 'T', 'Synced', $2, $3) on conflict (ocid) do update set province = excluded.province, industry = excluded.industry, title = excluded.title",
      [ocid, province, industry]
    )
  const row = async (ocid: string) =>
    (await db.query<{ province: string; industry: string; admin_hidden_at: Date | null }>("select province, industry, admin_hidden_at from public.tenders where ocid = $1", [ocid])).rows[0]

  await t.test("only the service role can change corrections", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role};`)
      await assert.rejects(set("ocds-other", true, null, null), /permission denied/)
      await assert.rejects(db.query("select * from public.tender_overrides"), /permission denied/)
      await db.exec("reset role;")
    }
  })

  await t.test("a hidden notice leaves public reads but a workspace that saved it still sees it", async () => {
    await db.exec("set role service_role;")
    assert.equal((await set("ocds-saved", true, null, null)).rows[0].r.changed, true)
    await db.exec("reset role;")
    assert.deepEqual(await visible("anon"), ["ocds-other"])
    assert.deepEqual(await visible("authenticated", STRANGER), ["ocds-other"])
    assert.deepEqual(await visible("authenticated", MEMBER), ["ocds-other", "ocds-saved"])
  })

  await t.test("the sync rewriting a hidden notice keeps it hidden", async () => {
    await sync("ocds-saved", "Gauteng", "Services: Civil")
    assert.ok((await row("ocds-saved")).admin_hidden_at instanceof Date)
    assert.deepEqual(await visible("anon"), ["ocds-other"])
  })

  await t.test("unhide brings it back", async () => {
    await db.exec("set role service_role;")
    await set("ocds-saved", false, null, null)
    await db.exec("reset role;")
    assert.equal((await row("ocds-saved")).admin_hidden_at, null)
    assert.deepEqual(await visible("anon"), ["ocds-other", "ocds-saved"])
    assert.equal((await db.query("select 1 from public.tender_overrides")).rows.length, 0)
  })

  await t.test("a province fix survives the sync, and clearing it restores the source's latest value", async () => {
    await db.exec("set role service_role;")
    await set("ocds-other", false, "National", null)
    await db.exec("reset role;")
    assert.equal((await row("ocds-other")).province, "National")
    await sync("ocds-other", "Limpopo", "Supplies: General")
    assert.equal((await row("ocds-other")).province, "National")
    await sync("ocds-other", "Mpumalanga", "Supplies: Food")
    assert.deepEqual([(await row("ocds-other")).province, (await row("ocds-other")).industry], ["National", "Supplies: Food"])
    await db.exec("set role service_role;")
    await set("ocds-other", false, null, null)
    await db.exec("reset role;")
    assert.deepEqual([(await row("ocds-other")).province, (await row("ocds-other")).industry], ["Mpumalanga", "Supplies: Food"])
  })

  await t.test("an industry fix replaces the source value until cleared", async () => {
    await db.exec("set role service_role;")
    await set("ocds-other", false, null, "Services: General")
    await db.exec("reset role;")
    await sync("ocds-other", "Mpumalanga", "Supplies: Food")
    assert.equal((await row("ocds-other")).industry, "Services: General")
    const saved = await db.query<{ source_industry: string }>("select source_industry from public.tender_overrides where ocid = 'ocds-other'")
    assert.equal(saved.rows[0].source_industry, "Supplies: Food")
  })

  await t.test("nothing to change on a notice with no correction is a no-op", async () => {
    await db.exec("set role service_role;")
    assert.equal((await set("ocds-saved", false, null, null)).rows[0].r.changed, false)
    await db.exec("reset role;")
  })
})
