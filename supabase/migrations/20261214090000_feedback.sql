-- "Give us feedback" in the app's menu: one short message at a time.
-- * Signed-in people can add feedback and nothing else. They can't read it back,
--   change it or remove it.
-- * Admin reads it and marks it dealt with, with the service role.
-- Additive: a new table only.

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  company_id uuid references public.companies(id) on delete set null,
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  -- The page it was sent from, without its query.
  page text check (page is null or char_length(page) <= 300),
  -- Chosen by the browser, so sending again after a dropped reply adds nothing.
  client_id uuid unique,
  done_at timestamptz
);
comment on table public.feedback is 'Messages from "Give us feedback"; read in admin only';
create index feedback_created_idx on public.feedback (created_at desc);
create index feedback_new_idx on public.feedback (created_at desc) where done_at is null;
create index feedback_user_idx on public.feedback (user_id, created_at desc) where user_id is not null;
create index feedback_company_idx on public.feedback (company_id) where company_id is not null;

alter table public.feedback enable row level security;
revoke all on public.feedback from public, anon, authenticated;
grant insert (message, page, company_id, client_id) on public.feedback to authenticated;
grant all on public.feedback to service_role;
create policy feedback_send_own on public.feedback for insert to authenticated with check (
  user_id = (select auth.uid())
  and (select app_private.workspace_customer_verified())
  and (company_id is null or exists (
    select 1 from public.company_memberships m where m.company_id = feedback.company_id and m.user_id = (select auth.uid())
  ))
);

-- Ten an hour is far above real use and stops a runaway client.
create function app_private.limit_feedback() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null and (
    select count(*) from public.feedback f where f.user_id = new.user_id and f.created_at > now() - interval '1 hour'
  ) >= 10 then
    raise exception 'feedback_rate_limited' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function app_private.limit_feedback() from public, anon, authenticated;
create trigger feedback_limit before insert on public.feedback
  for each row execute function app_private.limit_feedback();
