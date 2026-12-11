-- Services store (#155 review): enforce the 5 requests per account per hour in
-- the database, so parallel submissions can't each pass the server action's
-- pre-check. A per-user transaction lock serialises the count and the insert.
-- Additive only: one trigger function and one trigger on service_requests.

create function app_private.limit_service_requests() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('service_requests:' || new.user_id::text, 0));
  if (
    select count(*) from public.service_requests r
    where r.user_id = new.user_id and r.created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'service_request_rate_limited' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function app_private.limit_service_requests() from public, anon, authenticated;

create trigger service_requests_rate_limit before insert on public.service_requests
  for each row execute function app_private.limit_service_requests();
