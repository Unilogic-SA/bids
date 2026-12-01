-- Step 1 of moving tender sync writes to the service role (additive).
-- The sync-tenders Edge Function checks the caller's x-sync-secret with this
-- function, then writes with the service role. Apply before deploying the
-- updated Edge Function; 20261201100100_revoke_public_sync_writes.sql follows.
create or replace function public.is_sync_request_authorized()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app_private.has_valid_sync_secret();
$$;
revoke all on function public.is_sync_request_authorized() from public;
grant execute on function public.is_sync_request_authorized() to anon, authenticated, service_role;
