import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const migration = (file: string) => readFile("supabase/migrations/" + file, "utf8")

test("tender sync writes move from the shared secret to the service role", async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;")
  const baseline = await migration("20260513193000_create_tender_catalog.sql")
  await db.exec(baseline.replace("create extension if not exists pgcrypto;", ""))
  await db.exec(await migration("20260518141500_allow_sync_document_reconciliation.sql"))
  await db.exec(await migration("20260925140727_retain_tender_source_snapshots.sql"))
  await db.exec("insert into app_private.sync_settings(key,value) values ('etenders_sync_secret','test-only');")
  await db.exec(await migration("20261201100000_add_sync_secret_check.sql"))
  await db.exec(await migration("20261201100100_revoke_public_sync_writes.sql"))

  const authorized = async (headers: string) => {
    await db.exec(`reset role; set role anon; set request.headers = '${headers}';`)
    const value = (await db.query<{ ok: boolean }>("select public.is_sync_request_authorized() as ok")).rows[0].ok
    await db.exec("reset role; set request.headers = '{}';")
    return value
  }

  await t.test("the Edge Function can still verify the caller's secret", async () => {
    assert.equal(await authorized('{"x-sync-secret":"test-only"}'), true)
    assert.equal(await authorized('{"x-sync-secret":"wrong"}'), false)
    assert.equal(await authorized("{}"), false)
  })

  await t.test("the public role cannot write the catalogue, even with the secret", async () => {
    await db.exec(`set role anon; set request.headers = '{"x-sync-secret":"test-only"}';`)
    await assert.rejects(db.exec("insert into public.tenders(ocid,release_id,tender_no,captured_at) values ('x','r','T','2026-12-01')"), /permission denied/)
    await assert.rejects(db.exec("insert into public.tender_sync_runs(mode,status) values ('daily','running')"), /permission denied/)
    await assert.rejects(db.exec("select * from public.tender_source_snapshots"), /permission denied/)
    await assert.rejects(
      db.query("select public.reconcile_tender_documents($1,$2::jsonb,$3,$4::timestamptz)", [["x"], "[]", [], "2026-12-01"]),
      /permission denied/
    )
    await db.exec("reset role; set request.headers = '{}';")
  })

  await t.test("public reads are unchanged", async () => {
    await db.exec("set role service_role;")
    await db.exec("insert into public.tenders(ocid,release_id,tender_no,captured_at) values ('one','release','T1','2026-12-01')")
    await db.exec("reset role; set role anon;")
    assert.equal((await db.query("select ocid from public.tenders")).rows.length, 1)
    await db.exec("reset role;")
  })

  await t.test("the service role writes and reconciles documents", async () => {
    await db.exec("set role service_role;")
    await db.exec("update public.tenders set title = 'Updated' where ocid = 'one'")
    await db.query("select public.reconcile_tender_documents($1,$2::jsonb,$3,$4::timestamptz)", [
      ["one"],
      JSON.stringify([{ tender_ocid: "one", document_url: "https://example.com/a.pdf", document_index: 1 }]),
      [],
      "2026-12-01",
    ])
    assert.equal((await db.query("select * from public.tender_documents")).rows.length, 1)
    await db.exec("reset role;")
  })
})
