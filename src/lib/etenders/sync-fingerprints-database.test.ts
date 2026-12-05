import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const migration = (file: string) => readFile("supabase/migrations/" + file, "utf8")

test("sync fingerprints are read in one call and recorded only on rows the run wrote", async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;")
  const baseline = await migration("20260513193000_create_tender_catalog.sql")
  await db.exec(baseline.replace("create extension if not exists pgcrypto;", ""))
  await db.exec(await migration("20261205170000_tender_sync_fingerprints.sql"))
  await db.exec(`grant select, insert, update on public.tenders to service_role;
    insert into public.tenders(ocid,release_id,tender_no,captured_at) values
      ('one','r1','T1','2026-12-05T10:00:00.000Z'),
      ('two','r2','T2','2026-12-05T10:00:00.000Z'),
      ('older','r3','T3','2026-12-05T09:30:00.000Z');`)

  const hashes = async (ocids: string[]) =>
    (await db.query<{ value: Record<string, string | null> }>("select public.tender_sync_hashes($1) as value", [ocids])).rows[0].value
  const record = async (ocids: string[], values: string[], capturedAt: string) =>
    (await db.query<{ n: number }>("select public.set_tender_sync_hashes($1,$2,$3::timestamptz) as n", [ocids, values, capturedAt])).rows[0].n

  await t.test("stored fingerprints come back as one object, null until recorded", async () => {
    await db.exec("set role service_role;")
    assert.deepEqual(await hashes(["one", "two", "missing"]), { one: null, two: null })
    assert.deepEqual(await hashes([]), {})
    await db.exec("reset role;")
  })

  await t.test("only rows carrying this run's capture time are marked", async () => {
    await db.exec("set role service_role;")
    // 'older' was not written by the 10:00 run (or a newer run replaced it).
    assert.equal(await record(["one", "two", "older"], ["h1", "h2", "h3"], "2026-12-05T10:00:00.000Z"), 2)
    assert.deepEqual(await hashes(["one", "two", "older"]), { one: "h1", two: "h2", older: null })
    // Re-recording identical values writes nothing.
    assert.equal(await record(["one"], ["h1"], "2026-12-05T10:00:00.000Z"), 0)
    await db.exec("reset role;")
  })

  await t.test("the public API roles cannot call either function", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role};`)
      await assert.rejects(hashes(["one"]), /permission denied/)
      await assert.rejects(record(["one"], ["x"], "2026-12-05T10:00:00.000Z"), /permission denied/)
      await db.exec("reset role;")
    }
  })
})
