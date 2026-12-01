-- Database housekeeping to keep the Supabase Free plan under its 500 MB limit.
-- On 1 December 2026 the database was 366 MB and growing ~7-10 MB a week.
-- See docs/supabase-capacity.md.

-- 1. Covering indexes for foreign keys (Supabase performance advisor 0001).
--    The snapshot index also keeps the sync-run retention delete below cheap,
--    because that foreign key is ON DELETE SET NULL.
create index if not exists tender_source_snapshots_sync_run_id_idx
  on public.tender_source_snapshots (sync_run_id);
create index if not exists workspace_activity_preferences_company_user_idx
  on public.workspace_activity_preferences (company_id, user_id);
create index if not exists workspace_activity_state_company_user_idx
  on public.workspace_activity_state (company_id, user_id);
create index if not exists workspace_activity_state_bid_id_idx
  on public.workspace_activity_state (bid_id);
create index if not exists workspace_invitations_invited_by_idx
  on public.workspace_invitations (invited_by);
create index if not exists workspace_invitations_accepted_by_idx
  on public.workspace_invitations (accepted_by);

-- 2. The first full-text column was superseded by search_vector_v2/v3
--    (20261004120000_add_weighted_tender_search.sql). Nothing reads it: no app
--    code, no database function and no view, and its index has never been
--    scanned. Dropping the index frees ~7 MB now; the column's ~8 MB is
--    reclaimed as rows are rewritten by the sync.
drop index if exists public.tenders_search_vector_idx;
alter table public.tenders drop column if exists search_vector;

-- 3. Retention for operational history.
--    - cron.job_run_details: pg_cron never purges its own history (~9,500 rows,
--      26 MB). Seven days is enough to diagnose a failing job.
--    - tender_sync_runs: the admin dashboard reads the latest 100 runs (about
--      two days); 90 days keeps a long history for incident review.
create or replace function app_private.purge_operational_history()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from cron.job_run_details where end_time < now() - interval '7 days';
  delete from public.tender_sync_runs
    where started_at < now() - interval '90 days' and status <> 'running';
$$;
revoke all on function app_private.purge_operational_history() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'purge-operational-history';
select cron.schedule(
  'purge-operational-history',
  '40 2 * * *',
  $$select app_private.purge_operational_history()$$
);
