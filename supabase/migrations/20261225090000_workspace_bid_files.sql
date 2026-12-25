-- Files on a bid: signed forms, the submitted pack, proof of submission. Shared
-- with the bid's workspace, like its to-dos. See docs/workspace-files.md.
-- * One row per file in public.workspace_bid_files; the file itself is in the
--   private "bid-files" bucket at <workspace id>/<bid id>/<file id>.<extension>.
-- * Every read and write runs as the signed-in member, so RLS decides. Files
--   open only through short-lived signed links.
-- * Deleting a bid deletes its rows. SQL can't delete stored files, so the app
--   removes them through the Storage API (list_unused_bid_files says which).
-- Additive: the release before it keeps working on the new schema.

create table public.workspace_bid_files (
  -- Chosen by the browser, so adding again after a dropped reply adds nothing.
  id uuid primary key,
  company_id uuid not null references public.companies(id) on delete cascade,
  bid_id uuid not null,
  name text not null check (char_length(name) between 1 and 200 and name = btrim(name)),
  extension text not null check (extension ~ '^[a-z0-9]{2,5}$'),
  path text not null unique generated always as (company_id::text || '/' || bid_id::text || '/' || id::text || '.' || extension) stored,
  size_bytes bigint not null default 0,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  -- A file's bid must belong to the same workspace.
  foreign key (bid_id, company_id) references public.workspace_bids(id, company_id) on delete cascade
);
comment on table public.workspace_bid_files is 'One row per file on a workspace bid; at most 50 per bid';
create index workspace_bid_files_bid on public.workspace_bid_files (bid_id, created_at desc);
create index workspace_bid_files_company on public.workspace_bid_files (company_id);
create index workspace_bid_files_created_by on public.workspace_bid_files (created_by) where created_by is not null;

-- True when the signed-in, verified person is a member of this workspace.
create function app_private.is_workspace_member(p_company_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app_private.workspace_customer_verified() and exists (
    select 1 from public.company_memberships m where m.company_id = p_company_id and m.user_id = (select auth.uid())
  );
$$;
revoke all on function app_private.is_workspace_member(uuid) from public, anon, authenticated;
grant execute on function app_private.is_workspace_member(uuid) to authenticated;

alter table public.workspace_bid_files enable row level security;
create policy workspace_member_select on public.workspace_bid_files for select to authenticated
  using ((select app_private.workspace_customer_verified()) and exists (select 1 from public.company_memberships m where m.company_id = workspace_bid_files.company_id and m.user_id = (select auth.uid())));
create policy workspace_member_insert on public.workspace_bid_files for insert to authenticated
  with check ((select app_private.workspace_customer_verified()) and created_by = (select auth.uid()) and exists (select 1 from public.company_memberships m where m.company_id = workspace_bid_files.company_id and m.user_id = (select auth.uid())));
create policy workspace_member_update on public.workspace_bid_files for update to authenticated
  using ((select app_private.workspace_customer_verified()) and exists (select 1 from public.company_memberships m where m.company_id = workspace_bid_files.company_id and m.user_id = (select auth.uid())))
  with check ((select app_private.workspace_customer_verified()) and exists (select 1 from public.company_memberships m where m.company_id = workspace_bid_files.company_id and m.user_id = (select auth.uid())));
create policy workspace_member_delete on public.workspace_bid_files for delete to authenticated
  using ((select app_private.workspace_customer_verified()) and exists (select 1 from public.company_memberships m where m.company_id = workspace_bid_files.company_id and m.user_id = (select auth.uid())));
revoke all on public.workspace_bid_files from public, anon, authenticated;
grant select, delete on public.workspace_bid_files to authenticated;
-- The size, author and time come from the database. Only the name can change.
grant insert (id, company_id, bid_id, name, extension) on public.workspace_bid_files to authenticated;
grant update (name) on public.workspace_bid_files to authenticated;
grant all on public.workspace_bid_files to service_role;

-- Whether p_size more bytes fit on this bid: 'ok', or what is in the way.
-- * 'gone': not a bid in a workspace this person belongs to.
-- * 'bid': the bid holds 50 files.
-- * 'workspace': the workspace would pass 250 MB.
-- * 'service': all stored files together would pass 850 MB. The Supabase free
--   plan stops the whole site at 1 GB, so uploads stop first.
-- Runs with elevated rights only to add up stored sizes; it checks the caller.
create function app_private.bid_file_room(p_company_id uuid, p_bid_id uuid, p_size bigint) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when not app_private.is_workspace_member(p_company_id)
      or not exists (select 1 from public.workspace_bids b where b.id = p_bid_id and b.company_id = p_company_id) then 'gone'
    when (select count(*) from public.workspace_bid_files f where f.bid_id = p_bid_id) >= 50 then 'bid'
    when greatest(p_size, 0) + (select coalesce(sum((o.metadata->>'size')::bigint), 0) from storage.objects o
      where o.bucket_id = 'bid-files' and o.name like p_company_id::text || '/%') > 262144000 then 'workspace'
    when greatest(p_size, 0) + (select coalesce(sum((o.metadata->>'size')::bigint), 0) from storage.objects o) > 891289600 then 'service'
    else 'ok' end;
$$;
revoke all on function app_private.bid_file_room(uuid, uuid, bigint) from public, anon, authenticated;
grant execute on function app_private.bid_file_room(uuid, uuid, bigint) to authenticated;
create function public.check_bid_file_room(p_company_id uuid, p_bid_id uuid, p_size bigint) returns text
language sql stable security invoker set search_path = '' as $$ select app_private.bid_file_room(p_company_id, p_bid_id, p_size); $$;
revoke all on function public.check_bid_file_room(uuid, uuid, bigint) from public, anon, authenticated;
grant execute on function public.check_bid_file_room(uuid, uuid, bigint) to authenticated;

-- A row is only accepted for a file that is really stored, and takes its size from there.
create function app_private.guard_workspace_bid_file() returns trigger
language plpgsql security definer set search_path = '' as $$
declare stored bigint;
begin
  -- One writer per bid at a time, so the limit holds under concurrent adds.
  perform pg_advisory_xact_lock(hashtextextended('workspace_bid_files:' || new.bid_id::text, 0));
  if (select count(*) from public.workspace_bid_files f where f.bid_id = new.bid_id and f.id <> new.id) >= 50 then
    raise exception 'A bid can hold 50 files' using errcode = 'PT422';
  end if;
  -- new.path is not filled in yet: generated columns come after this trigger.
  select coalesce((o.metadata->>'size')::bigint, 0) into stored from storage.objects o
    where o.bucket_id = 'bid-files'
      and o.name = new.company_id::text || '/' || new.bid_id::text || '/' || new.id::text || '.' || new.extension;
  if stored is null then raise exception 'File not stored' using errcode = 'P0002'; end if;
  new.size_bytes := stored;
  new.created_at := now();
  return new;
end;
$$;
revoke all on function app_private.guard_workspace_bid_file() from public, anon, authenticated;
create trigger workspace_bid_file_guard before insert on public.workspace_bid_files
  for each row execute function app_private.guard_workspace_bid_file();

-- Stored files in this workspace that nothing points to: their bid was deleted,
-- or they were never added (or never removed) and are more than 3 hours old.
-- An upload link works for 2 hours, so a file still on its way is never listed.
create function app_private.unused_bid_files(p_company_id uuid) returns setof text
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where app_private.is_workspace_member(p_company_id)
    and o.bucket_id = 'bid-files' and o.name like p_company_id::text || '/%'
    and not exists (select 1 from public.workspace_bid_files f where f.path = o.name)
    and (o.created_at < now() - interval '3 hours'
      or not exists (select 1 from public.workspace_bids b where b.id::text = split_part(o.name, '/', 2) and b.company_id = p_company_id))
  order by o.created_at limit 500;
$$;
revoke all on function app_private.unused_bid_files(uuid) from public, anon, authenticated;
grant execute on function app_private.unused_bid_files(uuid) to authenticated;
create function public.list_unused_bid_files(p_company_id uuid) returns setof text
language sql stable security invoker set search_path = '' as $$ select app_private.unused_bid_files(p_company_id); $$;
revoke all on function public.list_unused_bid_files(uuid) from public, anon, authenticated;
grant execute on function public.list_unused_bid_files(uuid) to authenticated;

-- File storage ----------------------------------------------------------------
-- The bucket enforces type and size on every upload, whatever the client sends.
-- CSV is stored as plain text so it opens in the page. Matches src/lib/workspace/files.ts.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bid-files', 'bid-files', false, 26214400, array[
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/plain',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip', 'message/rfc822', 'application/vnd.ms-outlook'
])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create function app_private.can_add_bid_file(p_name text) returns boolean
language plpgsql stable security invoker set search_path = '' as $$
begin
  if p_name !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.[a-z0-9]{2,5}$' then
    return false;
  end if;
  return app_private.bid_file_room(split_part(p_name, '/', 1)::uuid, split_part(p_name, '/', 2)::uuid, 0) = 'ok';
end;
$$;
revoke all on function app_private.can_add_bid_file(text) from public, anon, authenticated;
grant execute on function app_private.can_add_bid_file(text) to authenticated;

-- No update policy: a stored file is never overwritten.
create policy bid_files_insert_member on storage.objects for insert to authenticated
  with check (bucket_id = 'bid-files' and app_private.can_add_bid_file(name));
create policy bid_files_select_member on storage.objects for select to authenticated
  using (
    bucket_id = 'bid-files' and (select app_private.workspace_customer_verified())
    and exists (select 1 from public.company_memberships m where m.company_id::text = (storage.foldername(objects.name))[1] and m.user_id = (select auth.uid()))
  );
-- Only once nothing points to it, so a row never loses its file.
create policy bid_files_delete_member on storage.objects for delete to authenticated
  using (
    bucket_id = 'bid-files' and (select app_private.workspace_customer_verified())
    and exists (select 1 from public.company_memberships m where m.company_id::text = (storage.foldername(objects.name))[1] and m.user_id = (select auth.uid()))
    and not exists (select 1 from public.workspace_bid_files f where f.path = objects.name)
  );
