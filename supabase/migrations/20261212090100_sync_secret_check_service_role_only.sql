-- Admin slice 2 (#213): the sync secret check is for the sync-tenders Edge
-- Function only. The function now calls it with the service role, so anon and
-- authenticated no longer need it.
--
-- ORDER: deploy the updated sync-tenders Edge Function (verifier uses the
-- service role key) BEFORE running this migration, or tender syncs fail with
-- "Unauthorized" until it is deployed. pg_cron does not call this function; it
-- calls the Edge Function over HTTP with the x-sync-secret header.
revoke all on function public.is_sync_request_authorized() from public, anon, authenticated;
grant execute on function public.is_sync_request_authorized() to service_role;
