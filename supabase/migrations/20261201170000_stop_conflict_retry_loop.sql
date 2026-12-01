-- Hotfix for the 1 December 2026 outage (applied in production by the owner
-- in the SQL Editor at ~17:00Z; this migration records it).
--
-- The workspace bid and quote functions reported optimistic-locking conflicts
-- with SQLSTATE 40001 (serialization_failure). PostgREST treats 40001 as a
-- transient error and retries the transaction itself, without a limit, so a
-- stale-version save never returned: each one held a pooled connection until
-- all of them were taken and every Data API request timed out (PGRST003).
--
-- PT409 is PostgREST's custom status code: it returns HTTP 409 with
-- code "PT409" and is never retried. The app checks for that code.
do $$
declare r record;
begin
  for r in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public'
             and p.proname in ('update_workspace_bid', 'delete_workspace_bid', 'update_workspace_quote', 'delete_workspace_quote')
             and p.prosrc like '%40001%'
  loop
    execute replace(replace(pg_get_functiondef(r.oid),
      'errcode = ''40001''', 'errcode = ''PT409'''),
      'errcode=''40001''', 'errcode=''PT409''');
  end loop;
end $$;
