import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

const SHA = "a".repeat(40)

test("content drafts and publishes are service-role only", async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;")
  await db.exec("create schema auth; create table auth.users (id uuid primary key);")
  await db.exec(await readFile("supabase/migrations/20261212100000_content_publishing.sql", "utf8"))
  await db.exec("grant usage on schema public to anon, authenticated, service_role;")

  await t.test("anon and authenticated can't read or write drafts or publishes", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role};`)
      for (const table of ["content_drafts", "content_draft_revisions", "content_publishes"]) {
        await assert.rejects(db.query(`select * from public.${table}`), /permission denied/)
      }
      await assert.rejects(
        db.query("insert into public.content_drafts(kind,key,value) values ('copy','home.hero','\"Hi\"')"),
        /permission denied/
      )
      await db.exec("reset role;")
    }
  })

  await t.test("the service role saves drafts, one per kind and key", async () => {
    await db.exec("set role service_role;")
    await db.query(`insert into public.content_drafts(kind,key,value,base_sha) values ('copy','home.hero','"Hi"','${SHA}')`)
    await assert.rejects(db.query("insert into public.content_drafts(kind,key,value) values ('copy','home.hero','\"Again\"')"))
    await assert.rejects(db.query("insert into public.content_drafts(kind,key,value) values ('script','x','1')"))
    await assert.rejects(db.query("insert into public.content_drafts(kind,key,value,base_sha) values ('copy','y','1','not-a-sha')"))
    await db.exec("reset role;")
  })

  await t.test("only one publish can be on its way at a time", async () => {
    await db.exec("set role service_role;")
    await db.query("insert into public.content_publishes(branch,status) values ('content/2026-12-11-220000','committed')")
    await assert.rejects(db.query("insert into public.content_publishes(branch,status) values ('content/2026-12-11-220100','committed')"))
    await db.query("update public.content_publishes set status = 'live'")
    await db.query("insert into public.content_publishes(branch,status) values ('content/2026-12-11-220100','checking')")
    await assert.rejects(db.query("insert into public.content_publishes(branch,status) values ('main','committed')"))
    await db.exec("reset role;")
  })
})
