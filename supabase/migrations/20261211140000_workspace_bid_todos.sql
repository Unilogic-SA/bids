-- Workspace hardening, slice 3 (#143): to-dos in their own table.
-- * Each to-do is its own row in public.workspace_bid_todos and saves on its own,
--   so two members editing different to-dos on a bid no longer overwrite each
--   other. assignee_id and due_on are ready for slice 4 and unused for now.
-- * Every existing checklist item is copied once, keeping its id, label, order
--   and tick. Briefing items are skipped: slice 1 moved them to
--   briefing_attended_at. workspace_bids.checklist is left exactly as it is; the
--   app stops writing it and a later clean-up can drop it.
-- * workspace_bid_entries (and so list_workspace_bids) gains todo_total and
--   todo_open counts from the new table.

-- A to-do's bid must belong to the same workspace, enforced by a composite key.
alter table public.workspace_bids add constraint workspace_bids_id_company_key unique (id, company_id);

create table public.workspace_bid_todos (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  bid_id uuid not null,
  label text not null check (char_length(label) between 1 and 200 and label = btrim(label)),
  completed_at timestamptz,
  position integer not null check (position >= 0),
  assignee_id uuid references auth.users(id) on delete set null,
  due_on date,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (bid_id, company_id) references public.workspace_bids(id, company_id) on delete cascade
);
comment on table public.workspace_bid_todos is 'One row per to-do on a workspace bid; at most 50 per bid';
create index workspace_bid_todos_bid_position on public.workspace_bid_todos(bid_id, position);
create index workspace_bid_todos_open_assigned on public.workspace_bid_todos(company_id, assignee_id, due_on) where completed_at is null;

alter table public.workspace_bid_todos enable row level security;
create policy workspace_member_select on public.workspace_bid_todos for select to authenticated using ((select app_private.workspace_customer_verified()) and exists(select 1 from public.company_memberships m where m.company_id=workspace_bid_todos.company_id and m.user_id=(select auth.uid())));
create policy workspace_member_insert on public.workspace_bid_todos for insert to authenticated with check ((select app_private.workspace_customer_verified()) and exists(select 1 from public.company_memberships m where m.company_id=workspace_bid_todos.company_id and m.user_id=(select auth.uid())));
create policy workspace_member_update on public.workspace_bid_todos for update to authenticated using ((select app_private.workspace_customer_verified()) and exists(select 1 from public.company_memberships m where m.company_id=workspace_bid_todos.company_id and m.user_id=(select auth.uid()))) with check ((select app_private.workspace_customer_verified()) and exists(select 1 from public.company_memberships m where m.company_id=workspace_bid_todos.company_id and m.user_id=(select auth.uid())));
create policy workspace_member_delete on public.workspace_bid_todos for delete to authenticated using ((select app_private.workspace_customer_verified()) and exists(select 1 from public.company_memberships m where m.company_id=workspace_bid_todos.company_id and m.user_id=(select auth.uid())));
revoke all on public.workspace_bid_todos from public, anon, authenticated;
grant select, delete on public.workspace_bid_todos to authenticated;
-- position, created_by and the timestamps come from the trigger. Assignee and
-- due date get their own checked RPCs in slice 4, so they are not granted here.
grant insert (id, company_id, bid_id, label) on public.workspace_bid_todos to authenticated;
grant update (label, completed_at) on public.workspace_bid_todos to authenticated;
grant all on public.workspace_bid_todos to service_role;

-- Copy existing items before the trigger exists, so created_by and the
-- timestamps can be set from the bid. Ids are unique per bid already; a repeat
-- across bids (not expected) gets a fresh id rather than failing the copy.
insert into public.workspace_bid_todos(id, company_id, bid_id, label, completed_at, position, created_by, created_at, updated_at)
select case when count(*) over (partition by x.item_id order by x.bid_created, x.bid_id rows unbounded preceding) > 1
    then gen_random_uuid() else x.item_id end,
  x.company_id, x.bid_id, x.label, x.completed_at,
  (row_number() over (partition by x.bid_id order by x.ord) - 1)::integer,
  x.owner, x.bid_created, x.bid_updated
from (
  select b.id as bid_id, b.company_id, b.created_at as bid_created, b.updated_at as bid_updated, c.owner_user_id as owner,
    (item.value->>'id')::uuid as item_id, btrim(item.value->>'label') as label, item.ord,
    case when (item.value->>'completed')::boolean then b.updated_at end as completed_at
  from public.workspace_bids b
  join public.companies c on c.id = b.company_id
  cross join lateral jsonb_array_elements(b.checklist) with ordinality as item(value, ord)
  where item.value->>'kind' is distinct from 'compulsory_briefing'
) x;

create function app_private.guard_workspace_todo() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- One writer per bid at a time, so the limit and positions hold under
    -- concurrent adds.
    perform pg_advisory_xact_lock(hashtextextended('workspace_bid_todos:' || new.bid_id::text, 0));
    if (select count(*) from public.workspace_bid_todos t where t.bid_id = new.bid_id) >= 50 then
      raise exception 'A bid can hold 50 to-dos' using errcode = 'PT422';
    end if;
    new.position := coalesce((select max(t.position) + 1 from public.workspace_bid_todos t where t.bid_id = new.bid_id), 0);
    new.created_by := coalesce((select auth.uid()), new.created_by);
    if new.created_by is null then raise exception 'To-do author required'; end if;
    new.created_at := now();
    new.updated_at := now();
  else
    if new.id <> old.id or new.company_id <> old.company_id or new.bid_id <> old.bid_id
      or new.created_by <> old.created_by or new.created_at <> old.created_at then
      raise exception 'To-do identity is immutable';
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;
revoke all on function app_private.guard_workspace_todo() from public, anon, authenticated;
create trigger workspace_bid_todo_guard before insert or update on public.workspace_bid_todos
  for each row execute function app_private.guard_workspace_todo();

create function public.add_workspace_todo(p_company_id uuid, p_bid_id uuid, p_label text, p_id uuid default null)
returns public.workspace_bid_todos
language plpgsql security invoker set search_path = '' as $$
declare result public.workspace_bid_todos; clean text := btrim(coalesce(p_label, ''));
begin
  if char_length(clean) not between 1 and 200 then raise exception 'Enter a to-do name of up to 200 characters' using errcode = '22023'; end if;
  if not exists (select 1 from public.workspace_bids b where b.company_id = p_company_id and b.id = p_bid_id) then
    raise exception 'Bid unavailable' using errcode = 'P0002';
  end if;
  insert into public.workspace_bid_todos(id, company_id, bid_id, label)
  values (coalesce(p_id, gen_random_uuid()), p_company_id, p_bid_id, clean)
  returning * into result;
  return result;
end;
$$;

create function public.update_workspace_todo(p_company_id uuid, p_id uuid, p_label text)
returns public.workspace_bid_todos
language plpgsql security invoker set search_path = '' as $$
declare result public.workspace_bid_todos; clean text := btrim(coalesce(p_label, ''));
begin
  if char_length(clean) not between 1 and 200 then raise exception 'Enter a to-do name of up to 200 characters' using errcode = '22023'; end if;
  update public.workspace_bid_todos t set label = clean
  where t.company_id = p_company_id and t.id = p_id returning t.* into result;
  if not found then raise exception 'To-do unavailable' using errcode = 'P0002'; end if;
  return result;
end;
$$;

create function public.set_workspace_todo_done(p_company_id uuid, p_id uuid, p_done boolean)
returns public.workspace_bid_todos
language plpgsql security invoker set search_path = '' as $$
declare result public.workspace_bid_todos;
begin
  if p_done is null then raise exception 'Invalid update' using errcode = '22023'; end if;
  update public.workspace_bid_todos t
  set completed_at = case when p_done then coalesce(t.completed_at, now()) end
  where t.company_id = p_company_id and t.id = p_id returning t.* into result;
  if not found then raise exception 'To-do unavailable' using errcode = 'P0002'; end if;
  return result;
end;
$$;

create function public.delete_workspace_todo(p_company_id uuid, p_id uuid) returns boolean
language sql security invoker set search_path = '' as $$
  with removed as (
    delete from public.workspace_bid_todos t where t.company_id = p_company_id and t.id = p_id returning 1
  ) select exists(select 1 from removed);
$$;

revoke all on function public.add_workspace_todo(uuid, uuid, text, uuid), public.update_workspace_todo(uuid, uuid, text),
  public.set_workspace_todo_done(uuid, uuid, boolean), public.delete_workspace_todo(uuid, uuid) from public, anon, authenticated;
grant execute on function public.add_workspace_todo(uuid, uuid, text, uuid), public.update_workspace_todo(uuid, uuid, text),
  public.set_workspace_todo_done(uuid, uuid, boolean), public.delete_workspace_todo(uuid, uuid) to authenticated;

-- Same view as 20261211120000_stop_default_todo_lists.sql with the two counts
-- appended. list_workspace_bids selects e.*, so it returns them too.
create or replace view public.workspace_bid_entries with (security_invoker = true) as
select b.id, b.company_id, b.tender_ocid, b.stage, b.outcome, b.notes, b.next_action, b.next_action_due_at,
  b.checklist, b.checklist_initialized, b.submitted_at, b.submission_reference, b.tender_snapshot,
  b.acknowledged_closing_at, b.archived_at, b.version, b.created_at, b.updated_at,
  (t.ocid is not null) as source_available,
  case when t.ocid is null then b.tender_snapshot else jsonb_build_object(
    'ocid',t.ocid,'tender_no',t.tender_no,'title',coalesce(t.title,t.title_snippet,t.bid_description),
    'buyer_name',coalesce(t.buyer_name,t.department),'closing_at',t.closing_at,
    'briefing_datetime',t.briefing_datetime,'compulsory_briefing',t.compulsory_briefing,
    'detail_path',t.detail_path,'source_url',coalesce(t.original_source_url,t.detail_url,t.source_listing_url),'derived_status',t.derived_status) end as tender,
  b.briefing_attended_at,
  (select count(*) from public.workspace_bid_todos d where d.bid_id = b.id)::integer as todo_total,
  (select count(*) from public.workspace_bid_todos d where d.bid_id = b.id and d.completed_at is null)::integer as todo_open
from public.workspace_bids b left join public.tenders t on t.ocid=b.tender_ocid;
revoke all on public.workspace_bid_entries from public,anon,authenticated;
grant select on public.workspace_bid_entries to authenticated;
