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
  "20261211220000_seo_topics_construction_security_cleaning.sql",
]

// [subject, industry, expected topics]
const FIXTURES: [string, string, string[]][] = [
  // Construction
  ["Construction of 42 top-structure units at a housing project", "Services: General", ["construction"]],
  ["Replacement and upgrading of sewer pipelines in various regions", "Construction", ["construction"]],
  ["Roof and gutter repairs", "Construction of buildings", ["construction"]],
  ["Structural repairs to a quay wall", "Services: Civil", ["construction"]],
  ["Paving and stormwater upgrade in Ward 12", "Services: General", ["construction"]],
  ["Refurbishment of fuel oil pumps at a power station", "Other service activities", []],
  ["Refurbishment and supply of pumps for three years", "Services: General", []],
  // Security
  ["Provision of physical security services at district sites", "Services: General", ["security"]],
  ["Provision of guarding security services for 33 months", "Security and investigation activities", ["security"]],
  ["Upgrade of CCTV and access control at a hospital", "Other service activities", ["security"]],
  ["Specialised alarm armed response and alarm system maintenance", "Services: General", ["security"]],
  ["Security risk assessment", "Security and investigation activities", ["security"]],
  ["Provision of cyber security services", "Services: Professional", ["information-technology"]],
  ["Information security audit", "Security and investigation activities", []],
  ["Hire of a root cutter and CCTV camera for surveying sewer pipes", "Sewerage", []],
  ["Panel for medical surveillance at the municipality", "Other service activities", []],
  // Cleaning
  ["Rendering of cleaning services for 36 months", "Services: Functional (Including Cleaning and Security Services)", ["cleaning"]],
  ["Hygiene, sanitary and pest control services", "Human health activities", ["cleaning"]],
  ["Institutional window cleaning", "Services: General", ["cleaning"]],
  ["Occupational hygiene surveys", "Services: Professional", []],
  ["Supply of laptops", "Supplies: General", ["information-technology"]],
  // Two topics at once
  ["Cleaning and security services at the head office", "Services: General", ["security", "cleaning"]],
]

test("subject classifier sorts construction, security and cleaning notices", async () => {
  const db = new PGlite()
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create table public.tenders (ocid text primary key, detail_path text, tender_no text, tender_type text, buyer_name text, department text, bid_description text, title text, title_snippet text, province text, industry text, published_at timestamptz, closing_at timestamptz, derived_status text, documents_count int, is_new boolean);
      grant usage on schema public to anon; grant select on public.tenders to anon;`)
    for (const name of MIGRATIONS)
      await db.exec(
        await readFile(new URL(`../../../supabase/migrations/${name}`, import.meta.url), "utf8")
      )
    for (const [subject, industry, expected] of FIXTURES) {
      const { rows } = await db.query<{ topics: string[] }>(
        "select public.tender_seo_topics($1, $2) topics",
        [subject, industry]
      )
      assert.deepEqual(rows[0].topics, expected, subject)
    }

    for (const [index, [subject, industry]] of FIXTURES.entries())
      await db.query(
        `insert into public.tenders(ocid,bid_description,province,buyer_name,industry,closing_at,derived_status) values ($1,$2,'Gauteng','Buyer',$3,now()+interval '3 days','open')`,
        [`t-${index}`, subject, industry]
      )
    await db.exec("set role anon")
    const count = async (topic: string) =>
      (
        await db.query<{ result: { totalCount: number } }>(
          "select public.browse_public_tenders($1, null, null, 1) result",
          [topic]
        )
      ).rows[0].result.totalCount
    const expected = (topic: string) => FIXTURES.filter(([, , topics]) => topics.includes(topic)).length
    for (const topic of ["construction", "security", "cleaning", "information-technology"])
      assert.equal(await count(topic), expected(topic), topic)
    await assert.rejects(count("plumbing"), /Invalid topic/)
  } finally {
    await db.close()
  }
})
