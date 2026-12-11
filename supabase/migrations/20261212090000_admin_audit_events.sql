-- Admin slice 2 (#213): one row for every admin change, and for every time
-- admin opens a customer's content on purpose. Written only by the server
-- with the service role; nobody else can read or write it.
create table if not exists public.admin_audit_events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null check (action ~ '^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$' and length(action) <= 80),
  target_type text not null check (length(target_type) between 1 and 40),
  target_id text check (target_id is null or length(target_id) <= 200),
  outcome text not null check (outcome in ('ok', 'failed')),
  summary jsonb not null default '{}'::jsonb check (jsonb_typeof(summary) = 'object')
);

create index if not exists admin_audit_events_created_at_idx on public.admin_audit_events (created_at desc);
create index if not exists admin_audit_events_target_idx on public.admin_audit_events (target_type, target_id);
create index if not exists admin_audit_events_action_idx on public.admin_audit_events (action, created_at desc);

alter table public.admin_audit_events enable row level security;
-- No policies: RLS denies anon and authenticated. Grants are service_role only.
revoke all on table public.admin_audit_events from public, anon, authenticated;
grant select, insert on table public.admin_audit_events to service_role;
