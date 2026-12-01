import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PGlite } from "@electric-sql/pglite"

// The migration touches pg_cron and several workspace tables; this test stubs
// only the columns and cron objects it uses, so it checks the migration's own
// behaviour without replaying the whole schema.
test("database housekeeping migration", async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`create role anon; create role authenticated;
    create schema app_private; create schema cron;
    create table cron.job(jobid bigserial primary key, jobname text, schedule text, command text);
    create table cron.job_run_details(runid bigserial primary key, end_time timestamptz);
    create function cron.schedule(name text, schedule text, command text) returns bigint language sql as
      $$ insert into cron.job(jobname, schedule, command) values (name, schedule, command) returning jobid $$;
    create function cron.unschedule(id bigint) returns boolean language sql as
      $$ delete from cron.job where jobid = id returning true $$;
    create table public.tenders(ocid text primary key, title text,
      search_vector tsvector generated always as (to_tsvector('english', coalesce(title, ''))) stored);
    create index tenders_search_vector_idx on public.tenders using gin (search_vector);
    create table public.tender_sync_runs(id uuid primary key default gen_random_uuid(), status text, started_at timestamptz);
    create table public.tender_source_snapshots(id bigserial primary key,
      sync_run_id uuid references public.tender_sync_runs(id) on delete set null);
    create table public.workspace_activity_preferences(company_id uuid, user_id uuid);
    create table public.workspace_activity_state(company_id uuid, user_id uuid, bid_id uuid);
    create table public.workspace_invitations(invited_by uuid, accepted_by uuid);`)
  const migration = await readFile("supabase/migrations/20261201090000_database_housekeeping.sql", "utf8")
  await db.exec(migration)

  await t.test("drops the unused search column and adds foreign-key indexes", async () => {
    const columns = await db.query("select 1 from information_schema.columns where table_name = 'tenders' and column_name = 'search_vector'")
    assert.equal(columns.rows.length, 0)
    const indexes = (await db.query<{ indexname: string }>("select indexname from pg_indexes where schemaname = 'public'")).rows.map(row => row.indexname)
    for (const name of [
      "tender_source_snapshots_sync_run_id_idx",
      "workspace_activity_preferences_company_user_idx",
      "workspace_activity_state_company_user_idx",
      "workspace_activity_state_bid_id_idx",
      "workspace_invitations_invited_by_idx",
      "workspace_invitations_accepted_by_idx",
    ]) assert.ok(indexes.includes(name), name)
  })

  await t.test("schedules exactly one purge job, also when re-applied", async () => {
    await db.exec(migration)
    const jobs = await db.query("select 1 from cron.job where jobname = 'purge-operational-history'")
    assert.equal(jobs.rows.length, 1)
  })

  await t.test("purges old history and keeps recent and running sync runs", async () => {
    await db.exec(`insert into cron.job_run_details(end_time) values (now() - interval '8 days'), (now() - interval '1 day');
      insert into public.tender_sync_runs(id, status, started_at) values
        ('00000000-0000-4000-8000-000000000001', 'completed', now() - interval '91 days'),
        ('00000000-0000-4000-8000-000000000002', 'running', now() - interval '91 days'),
        ('00000000-0000-4000-8000-000000000003', 'completed', now() - interval '1 day');
      insert into public.tender_source_snapshots(sync_run_id) values ('00000000-0000-4000-8000-000000000001');`)
    await db.exec("select app_private.purge_operational_history()")
    assert.equal((await db.query("select 1 from cron.job_run_details")).rows.length, 1)
    const runs = (await db.query<{ status: string }>("select status from public.tender_sync_runs order by status")).rows.map(row => row.status)
    assert.deepEqual(runs, ["completed", "running"])
    const snapshot = await db.query<{ sync_run_id: string | null }>("select sync_run_id from public.tender_source_snapshots")
    assert.equal(snapshot.rows[0].sync_run_id, null)
  })

  await t.test("the purge is not callable by API roles", async () => {
    await db.exec("set role anon")
    await assert.rejects(db.exec("select app_private.purge_operational_history()"), /permission denied/)
    await db.exec("reset role")
  })
})
