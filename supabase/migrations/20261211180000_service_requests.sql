-- Services store, slice 3 (#155): requests for a service from the /services pages.
-- * A signed-in, verified customer inserts their own request and reads their own
--   requests. The service slug is checked against the catalogue in the server
--   action (src/lib/services/catalogue.ts), so a new service is a code change only.
-- * Only the team changes status or admin_note, through the admin area with the
--   service role. Customers cannot read admin_note (column grants).
-- Additive only: no existing table, row or policy changes.

create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company_id uuid references public.companies(id) on delete set null,
  service_slug text not null check (service_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(service_slug) <= 80),
  contact_name text not null check (char_length(btrim(contact_name)) between 1 and 200),
  phone text not null check (char_length(btrim(phone)) between 1 and 50),
  company_name text not null default '' check (char_length(company_name) <= 200),
  note text not null default '' check (char_length(note) <= 2000),
  price_label text not null default '' check (char_length(price_label) <= 40),
  status text not null default 'new'
    check (status in ('new', 'contacted', 'in_progress', 'waiting_on_customer', 'done', 'closed')),
  admin_note text not null default '' check (char_length(admin_note) <= 4000)
);

create index service_requests_user_created_idx on public.service_requests (user_id, created_at desc);
create index service_requests_created_idx on public.service_requests (created_at desc);
create index service_requests_company_idx on public.service_requests (company_id) where company_id is not null;

create function app_private.touch_service_request() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function app_private.touch_service_request() from public, anon, authenticated;

create trigger service_requests_touch before update on public.service_requests
  for each row execute function app_private.touch_service_request();

alter table public.service_requests enable row level security;

revoke all on public.service_requests from public, anon, authenticated;
-- admin_note and the status workflow stay with the team.
grant select (id, created_at, updated_at, user_id, company_id, service_slug, contact_name, phone, company_name, note, price_label, status)
  on public.service_requests to authenticated;
grant insert (user_id, company_id, service_slug, contact_name, phone, company_name, note, price_label)
  on public.service_requests to authenticated;
grant all on public.service_requests to service_role;

create policy service_request_read_own on public.service_requests for select to authenticated
  using (user_id = (select auth.uid()));

-- Own row only, from a verified account, and only for a workspace the requester belongs to.
create policy service_request_insert_own on public.service_requests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select app_private.workspace_customer_verified())
    and (
      company_id is null
      or exists (
        select 1 from public.company_memberships m
        where m.company_id = service_requests.company_id and m.user_id = (select auth.uid())
      )
    )
  );
