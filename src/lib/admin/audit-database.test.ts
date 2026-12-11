import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const migration = (file: string) => readFile("supabase/migrations/" + file, "utf8")

test("admin audit events and the sync secret check are service-role only", async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;")
  await db.exec("create schema auth; create table auth.users (id uuid primary key);")
  const baseline = await migration("20260513193000_create_tender_catalog.sql")
  await db.exec(baseline.replace("create extension if not exists pgcrypto;", ""))
  await db.exec("insert into app_private.sync_settings(key,value) values ('etenders_sync_secret','test-only');")
  await db.exec(await migration("20261201100000_add_sync_secret_check.sql"))
  await db.exec(await migration("20261212090000_admin_audit_events.sql"))
  await db.exec(await migration("20261212090100_sync_secret_check_service_role_only.sql"))
  await db.exec("grant usage on schema public to anon, authenticated, service_role;")

  await t.test("anon and authenticated can't read or write the log", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role};`)
      await assert.rejects(db.query("select * from public.admin_audit_events"), /permission denied/)
      await assert.rejects(
        db.query("insert into public.admin_audit_events(action,target_type,outcome) values ('content.publish','content','ok')"),
        /permission denied/
      )
      await db.exec("reset role;")
    }
  })

  await t.test("the service role writes and reads it, and bad rows are refused", async () => {
    await db.exec("set role service_role;")
    await db.query(
      "insert into public.admin_audit_events(action,target_type,target_id,outcome,summary) values ('service_request.update','service_request','r1','ok','{\"status\":{\"before\":\"new\",\"after\":\"done\"}}')"
    )
    assert.equal((await db.query<{ n: number }>("select count(*)::int as n from public.admin_audit_events")).rows[0].n, 1)
    await assert.rejects(db.query("insert into public.admin_audit_events(action,target_type,outcome) values ('Publish!','content','ok')"))
    await assert.rejects(db.query("insert into public.admin_audit_events(action,target_type,outcome) values ('content.publish','content','maybe')"))
    await db.exec("reset role;")
  })

  await t.test("only the service role can call the sync secret check", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}; set request.headers = '{"x-sync-secret":"test-only"}';`)
      await assert.rejects(db.query("select public.is_sync_request_authorized()"), /permission denied/)
      await db.exec("reset role; set request.headers = '{}';")
    }
    await db.exec(`set role service_role; set request.headers = '{"x-sync-secret":"test-only"}';`)
    assert.equal((await db.query<{ ok: boolean }>("select public.is_sync_request_authorized() as ok")).rows[0].ok, true)
    await db.exec(`set request.headers = '{"x-sync-secret":"wrong"}';`)
    assert.equal((await db.query<{ ok: boolean }>("select public.is_sync_request_authorized() as ok")).rows[0].ok, false)
    await db.exec("reset role; set request.headers = '{}';")
  })
})
