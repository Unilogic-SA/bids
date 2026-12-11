import assert from "node:assert/strict"
import { test } from "node:test"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

const MIGRATIONS = [
  "20261021071511_public_tender_directory.sql",
  "20261021071644_refine_tender_seo_topics.sql",
  "20261021071843_guard_marketing_source_classification.sql",
  "20261021072137_index_public_tender_topics.sql",
  "20261211170500_hide_outcome_notices_from_directory.sql",
  "20261211173000_outcome_notices_check_title.sql",
  "20261211210000_public_buyer_directory.sql",
]

test("buyer activity counts open and 12-month notices; recently closed skips award notices", async () => {
  const db = new PGlite()
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create table public.tenders (ocid text primary key, detail_path text, tender_no text, tender_type text, buyer_name text, department text, bid_description text, title text, title_snippet text, province text, industry text, published_at timestamptz, closing_at timestamptz, derived_status text, documents_count int, is_new boolean, raw_release jsonb);
      alter table public.tenders enable row level security;
      create policy public_read on public.tenders for select to anon using (true);
      grant usage on schema public to anon; grant select on public.tenders to anon;`)
    for (const file of MIGRATIONS)
      await db.exec(
        await readFile(new URL(`../../../supabase/migrations/${file}`, import.meta.url), "utf8")
      )
    const rows: [string, string, string, number, number, string][] = [
      // ocid, buyer, subject, published days ago, closing in days, status
      ["a1", "Buyer A", "Supply of laptops", 10, 5, "open"],
      ["a2", "Buyer A", "Cleaning services", 20, -2, "closed"],
      ["a3", "Buyer A", "Notice of award: cleaning services", 30, -1, "closed"],
      ["a4", "Buyer A", "Old fencing work", 400, -380, "closed"],
      ["b1", "Buyer B", "Security services", 5, 3, "closing_today"],
    ]
    for (const [ocid, buyer, subject, published, closing, status] of rows)
      await db.query(
        `insert into public.tenders(ocid,buyer_name,bid_description,published_at,closing_at,derived_status,raw_release)
         values ($1,$2,$3,now()-($4||' days')::interval,now()+($5||' days')::interval,$6,'{"private":true}')`,
        [ocid, buyer, subject, String(published), String(closing), status]
      )
    await db.exec("set role anon")
    const activity = (
      await db.query<{ buyer_name: string; open_count: number; recent_count: number }>(
        "select * from public.public_buyer_activity() order by buyer_name"
      )
    ).rows
    assert.deepEqual(activity, [
      { buyer_name: "Buyer A", open_count: 1, recent_count: 3 },
      { buyer_name: "Buyer B", open_count: 1, recent_count: 1 },
    ])
    const closed = (
      await db.query<{ result: { ocid: string }[] }>(
        "select public.public_buyer_recently_closed($1, 5) result",
        [["Buyer A"]]
      )
    ).rows[0].result
    assert.deepEqual(
      closed.map((row) => row.ocid),
      ["a2"]
    )
    assert.equal(JSON.stringify(closed).includes("private"), false)
    await assert.rejects(
      db.query("select public.public_buyer_recently_closed($1, 50)", [["Buyer A"]]),
      /Invalid limit/
    )
    await assert.rejects(
      db.query("select public.public_buyer_recently_closed($1, 5)", [[]]),
      /Invalid buyers/
    )
  } finally {
    await db.close()
  }
})
