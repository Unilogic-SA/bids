-- Admin Tenders: refresh the feed on request, and stop showing sync run
-- details to the public. Ship the code that reads runs with the service role
-- first; this migration then removes public reads of tender_sync_runs.

-- 1. Public pages may learn only when the catalogue was last refreshed.
create or replace function public.catalogue_freshness()
returns table (last_refreshed_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select max(r.completed_at)
  from public.tender_sync_runs r
  where r.status = 'completed';
$$;

revoke all on function public.catalogue_freshness() from public;
grant execute on function public.catalogue_freshness() to anon, authenticated, service_role;

-- 2. Sync run rows, messages and summaries are for admin only.
drop policy if exists "Public sync runs are readable" on public.tender_sync_runs;
revoke select on public.tender_sync_runs from anon, authenticated;
grant select on public.tender_sync_runs to service_role;

-- 3. Refresh now: one request at a time, at most once every 10 minutes.
create table if not exists app_private.tender_refresh_requests (
  id bigint generated always as identity primary key,
  requested_at timestamptz not null default now(),
  request_id bigint
);
alter table app_private.tender_refresh_requests enable row level security;
revoke all on app_private.tender_refresh_requests from public, anon, authenticated;

create or replace function public.admin_request_tender_refresh()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  last_request timestamptz;
  recent_run timestamptz;
  secret text;
  request bigint;
begin
  -- Two clicks at once wait here, and the second sees the first's row.
  perform pg_advisory_xact_lock(hashtext('admin_request_tender_refresh'));

  select max(requested_at) into last_request from app_private.tender_refresh_requests;
  if last_request is not null and last_request > now() - interval '10 minutes' then
    return jsonb_build_object('started', false, 'reason', 'recent_request', 'retry_after', last_request + interval '10 minutes');
  end if;

  select max(started_at) into recent_run
  from public.tender_sync_runs
  where status = 'running' or started_at > now() - interval '10 minutes';
  if recent_run is not null and recent_run > now() - interval '10 minutes' then
    return jsonb_build_object('started', false, 'reason', 'run_in_progress', 'retry_after', recent_run + interval '10 minutes');
  end if;

  select decrypted_secret into secret from vault.decrypted_secrets where name = 'etenders_cron_sync_secret';
  if secret is null then
    return jsonb_build_object('started', false, 'reason', 'not_configured');
  end if;

  -- The same request the six-hourly "recent refresh" job sends.
  select net.http_post(
    url := 'https://eanhpdxlskwxplglprrt.supabase.co/functions/v1/sync-tenders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-sync-secret', secret),
    body := jsonb_build_object(
      'mode', 'range',
      'dateFrom', to_char(current_date - 1, 'YYYY-MM-DD'),
      'dateTo', to_char(current_date, 'YYYY-MM-DD'),
      'pageSize', 20000,
      'maxPages', 20
    ),
    timeout_milliseconds := 120000
  ) into request;

  insert into app_private.tender_refresh_requests(request_id) values (request);
  delete from app_private.tender_refresh_requests where requested_at < now() - interval '30 days';
  return jsonb_build_object('started', true);
end;
$$;

revoke all on function public.admin_request_tender_refresh() from public, anon, authenticated;
grant execute on function public.admin_request_tender_refresh() to service_role;
