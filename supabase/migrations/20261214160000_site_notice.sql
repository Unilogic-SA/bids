-- One short notice at the top of the site, switched on and off in admin.
-- * Everyone can read it while it's on. While it's off only admin can.
-- * Admin changes it with the service role.
-- Additive: a new table with its one row.

create table public.site_notice (
  -- Only ever one row.
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  kind text not null default 'update' check (kind in ('outage', 'update', 'special')),
  message text not null check (char_length(btrim(message)) between 1 and 200),
  -- A page on this site, or an https address.
  link text check (link is null or (char_length(link) <= 300 and link ~ '^(/($|[^/\\])|https://)')),
  -- Saving again brings the notice back for people who closed it.
  updated_at timestamptz not null default now()
);
comment on table public.site_notice is 'The notice at the top of every page; edited in admin only';

alter table public.site_notice enable row level security;
revoke all on public.site_notice from public, anon, authenticated;
grant select on public.site_notice to anon, authenticated;
grant all on public.site_notice to service_role;
create policy site_notice_read_when_on on public.site_notice for select to anon, authenticated using (enabled);

insert into public.site_notice (enabled, kind, message) values (
  true,
  'outage',
  'Government is having trouble with tenders, so new ones are delayed here too. We''re working hard to restore them.'
);
