-- Admin slice 3 (#214): drafts, their revisions and publishes for the content
-- editor. Drafts stay here until they are published, because the repository
-- is public. Only the server, with the service role, reads or writes them.

create table if not exists public.content_publishes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  branch text not null unique check (branch ~ '^content/[0-9-]+$'),
  pr_number integer check (pr_number is null or pr_number > 0),
  commit_sha text check (commit_sha is null or commit_sha ~ '^[0-9a-f]{40}$'),
  merge_commit_sha text check (merge_commit_sha is null or merge_commit_sha ~ '^[0-9a-f]{40}$'),
  status text not null check (status in ('committed', 'checking', 'merged', 'live', 'failed')),
  paths text[] not null default '{}' check (cardinality(paths) <= 25),
  lines text[] not null default '{}' check (cardinality(lines) <= 200),
  auto_merge boolean not null default false,
  branch_updated_at timestamptz,
  error text check (error is null or length(error) <= 500)
);

create index if not exists content_publishes_created_at_idx on public.content_publishes (created_at desc);
-- One publish at a time: a second can't start while one is on its way.
create unique index if not exists content_publishes_one_in_flight_idx
  on public.content_publishes ((true)) where status in ('committed', 'checking', 'merged');

create table if not exists public.content_drafts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('copy', 'guide', 'image')),
  key text not null check (key ~ '^[a-z0-9][a-z0-9._/-]*$' and length(key) <= 120),
  value jsonb not null check (pg_column_size(value) <= 1400000),
  -- Blob sha of the file on main this draft started from; null for a new file.
  base_sha text check (base_sha is null or base_sha ~ '^[0-9a-f]{40}$'),
  -- Set while the draft is part of a publish on its way to live.
  publish_id uuid references public.content_publishes(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  unique (kind, key)
);

create index if not exists content_drafts_publish_idx on public.content_drafts (publish_id);

create table if not exists public.content_draft_revisions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('copy', 'guide', 'image')),
  key text not null check (length(key) <= 120),
  value jsonb not null check (pg_column_size(value) <= 1400000),
  base_sha text,
  saved_at timestamptz not null default now(),
  saved_by uuid references auth.users(id) on delete set null
);

create index if not exists content_draft_revisions_key_idx on public.content_draft_revisions (kind, key, saved_at desc);

alter table public.content_publishes enable row level security;
alter table public.content_drafts enable row level security;
alter table public.content_draft_revisions enable row level security;

-- No policies: RLS denies anon and authenticated. Grants are service_role only.
revoke all on table public.content_publishes, public.content_drafts, public.content_draft_revisions from public, anon, authenticated;
grant select, insert, update on table public.content_publishes to service_role;
grant select, insert, update, delete on table public.content_drafts to service_role;
grant select, insert on table public.content_draft_revisions to service_role;
