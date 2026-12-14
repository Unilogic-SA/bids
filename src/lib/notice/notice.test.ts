import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

import { noticeLink, parseNotice } from "./notice"

test("a notice links to a page here or an https address, and nothing else", () => {
  for (const link of ["/", "/services", "/guides/csd?x=1#top", "https://example.com/a"]) assert.equal(noticeLink(` ${link} `), link)
  for (const link of ["", "services", "//evil.test", "/\\evil.test", "http://example.com", "javascript:alert(1)", "https://", "/a b", `/${"a".repeat(300)}`]) assert.equal(noticeLink(link), null, link)
})

test("only a complete notice is shown", () => {
  const notice = { kind: "outage", message: "Hello", link: null, updatedAt: "2026-12-14" }
  assert.deepEqual(parseNotice(notice), notice)
  assert.deepEqual(parseNotice({ ...notice, kind: "new kind", link: "javascript:alert(1)" }), { ...notice, kind: "update" })
  for (const value of [null, undefined, "x", [], {}, { ...notice, message: " " }, { ...notice, updatedAt: 1 }]) assert.equal(parseNotice(value), null)
})

test("everyone reads the notice while it's on, and only admin changes it", async (t) => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec("create role anon;create role authenticated;create role service_role bypassrls;grant usage on schema public to anon,authenticated,service_role;")
  await db.exec(await readFile("supabase/migrations/20261214160000_site_notice.sql", "utf8"))
  const as = (role: string) => db.exec(`reset role;set role ${role}`)
  const rows = async () => (await db.query("select message from public.site_notice")).rows.length

  for (const role of ["anon", "authenticated"]) {
    await as(role)
    assert.equal(await rows(), 1)
    for (const sql of ["update public.site_notice set message='x'", "delete from public.site_notice", "insert into public.site_notice(message) values('x')"]) await assert.rejects(db.query(sql), /permission denied/)
  }
  await as("service_role")
  await db.exec("update public.site_notice set enabled=false")
  for (const role of ["anon", "authenticated"]) {
    await as(role)
    assert.equal(await rows(), 0)
  }
  await as("service_role")
  await assert.rejects(db.query("insert into public.site_notice(message) values('A second one')"), /duplicate key/)
  for (const set of ["message=' '", `message='${"x".repeat(201)}'`, "kind='other'", "link='//evil.test'", "link='/\\evil.test'", "link='http://example.com'", "link='javascript:alert(1)'"])
    await assert.rejects(db.query(`update public.site_notice set ${set}`), /check constraint/, set)
  for (const link of ["/", "/services", "https://example.com"]) await db.query("update public.site_notice set link=$1", [link])
})
