import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const migration = (file: string) => readFile("supabase/migrations/" + file, "utf8")

test("sync runs are admin-only and Refresh now starts at most one run per 10 minutes", async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;")
  await db.exec("create schema auth; create table auth.users (id uuid primary key);")
  await db.exec((await migration("20260513193000_create_tender_catalog.sql")).replace("create extension if not exists pgcrypto;", ""))
  await db.exec(`create schema vault; create table vault.decrypted_secrets(name text, decrypted_secret text);
    create schema net; create table net.calls(id bigint generated always as identity, url text, body jsonb);
    create function net.http_post(url text, headers jsonb, body jsonb, timeout_milliseconds integer) returns bigint
      language sql as $$ insert into net.calls(url, body) values (url, body) returning id $$;
    insert into vault.decrypted_secrets values ('etenders_cron_sync_secret', 'test-only');
    insert into public.tender_sync_runs(mode,status,started_at,completed_at,message) values
      ('range','completed',now()-interval '2 hours',now()-interval '119 minutes',null),
      ('range','failed',now()-interval '1 hour',now()-interval '59 minutes','Upstream portal returned 503');`)
  await db.exec(await migration("20261212130000_admin_tenders.sql"))
  await db.exec("grant usage on schema public to anon, authenticated, service_role;")

  await t.test("the public can see when the catalogue was refreshed, not the runs or their messages", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role};`)
      await assert.rejects(db.query("select message from public.tender_sync_runs"), /permission denied/)
      const fresh = await db.query<{ last_refreshed_at: Date }>("select * from public.catalogue_freshness()")
      assert.equal(fresh.rows.length, 1)
      assert.ok(fresh.rows[0].last_refreshed_at instanceof Date)
      assert.deepEqual(Object.keys(fresh.rows[0]), ["last_refreshed_at"])
      await assert.rejects(db.query("select public.admin_request_tender_refresh()"), /permission denied/)
      await db.exec("reset role;")
    }
  })

  await t.test("the service role reads failed runs with their message", async () => {
    await db.exec("set role service_role;")
    const failed = await db.query<{ message: string }>("select message from public.tender_sync_runs where status='failed'")
    assert.equal(failed.rows[0].message, "Upstream portal returned 503")
    await db.exec("reset role;")
  })

  await t.test("Refresh now sends one request, then refuses for 10 minutes", async () => {
    await db.exec("set role service_role;")
    const first = await db.query<{ r: { started: boolean } }>("select public.admin_request_tender_refresh() as r")
    assert.equal(first.rows[0].r.started, true)
    const second = await db.query<{ r: { started: boolean; reason: string } }>("select public.admin_request_tender_refresh() as r")
    assert.deepEqual([second.rows[0].r.started, second.rows[0].r.reason], [false, "recent_request"])
    await db.exec("reset role;")
    const calls = await db.query<{ url: string; body: { mode: string } }>("select url, body from net.calls")
    assert.equal(calls.rows.length, 1)
    assert.match(calls.rows[0].url, /\/functions\/v1\/sync-tenders$/)
    assert.equal(calls.rows[0].body.mode, "range")
  })

  await t.test("a run that is still going blocks a new request", async () => {
    await db.exec("delete from app_private.tender_refresh_requests; insert into public.tender_sync_runs(mode,status,started_at) values ('range','running',now()-interval '2 minutes');")
    await db.exec("set role service_role;")
    const blocked = await db.query<{ r: { started: boolean; reason: string } }>("select public.admin_request_tender_refresh() as r")
    assert.deepEqual([blocked.rows[0].r.started, blocked.rows[0].r.reason], [false, "run_in_progress"])
    await db.exec("reset role;")
  })
})
