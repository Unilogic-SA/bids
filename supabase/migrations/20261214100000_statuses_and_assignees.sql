-- Statuses a workspace can edit, people on a bid, and to-dos with a status.
-- * workspace_statuses holds a workspace's own list, for bids and for to-dos. A
--   workspace without a row uses the built-in list, so nothing is copied or
--   backfilled.
-- * Each status belongs to a group the app already understands: a bid's stage
--   (saved, reviewing, preparing, ready, submitted) or a to-do's state (todo,
--   active, done). Reminders, submissions, filters and quotes keep following the
--   stage, so a renamed or added status never changes what they do.
-- * workspace_bids.status and workspace_bid_todos.status name a status that isn't
--   the built-in one for its group. Null means the built-in one.
-- * workspace_bid_assignees: any number of people on a bid. Leaving the workspace
--   takes them off.
-- Additive: the previous release keeps working if this is applied before the new
-- one ships. Functions marked "same as" are copies with only the named change.

-- 1. Status lists ------------------------------------------------------------

create function app_private.default_statuses(p_kind text) returns jsonb
language sql immutable set search_path = '' as $$
  select case p_kind
    when 'bid' then '[
      {"id":"saved","label":"Saved","color":"gray","group":"saved"},
      {"id":"reviewing","label":"Reviewing","color":"amber","group":"reviewing"},
      {"id":"preparing","label":"Preparing","color":"blue","group":"preparing"},
      {"id":"ready","label":"Ready to submit","color":"teal","group":"ready"},
      {"id":"submitted","label":"Submitted","color":"green","group":"submitted"}]'::jsonb
    when 'todo' then '[
      {"id":"todo","label":"To do","color":"gray","group":"todo"},
      {"id":"in-progress","label":"In progress","color":"blue","group":"active"},
      {"id":"waiting","label":"Waiting","color":"amber","group":"active"},
      {"id":"blocked","label":"Blocked","color":"red","group":"active"},
      {"id":"done","label":"Done","color":"green","group":"done"}]'::jsonb
  end;
$$;

-- At most 20, each with a name of its own. The first and last built-in ones
-- always stay, because saving, submitting and ticking off need somewhere to go,
-- and a bid always has at least one status in between.
create function app_private.valid_statuses(p_kind text, p_statuses jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare groups text[]; item jsonb;
begin
  groups := case p_kind when 'bid' then array['saved','reviewing','preparing','ready','submitted'] when 'todo' then array['todo','active','done'] end;
  if groups is null or p_statuses is null or jsonb_typeof(p_statuses) <> 'array' then return false; end if;
  if jsonb_array_length(p_statuses) not between 2 and 20 then return false; end if;
  for item in select value from jsonb_array_elements(p_statuses) loop
    if jsonb_typeof(item) <> 'object' then return false; end if;
    if item - array['id','label','color','group'] <> '{}'::jsonb
      or coalesce(item->>'id','') !~ '^[a-z0-9][a-z0-9-]{0,39}$'
      or char_length(coalesce(item->>'label','')) not between 1 and 30 or item->>'label' <> btrim(item->>'label')
      or coalesce(item->>'color','') <> all (array['gray','blue','teal','amber','green','red'])
      or coalesce(item->>'group','') <> all (groups)
      -- A built-in name keeps its own group.
      or (p_kind = 'bid' and item->>'id' = any (groups) and item->>'id' <> item->>'group')
      or (p_kind = 'todo' and item->>'id' in ('todo','done') and item->>'id' <> item->>'group')
    then return false; end if;
  end loop;
  if (select count(distinct value->>'id') from jsonb_array_elements(p_statuses)) <> jsonb_array_length(p_statuses)
    or (select count(distinct lower(value->>'label')) from jsonb_array_elements(p_statuses)) <> jsonb_array_length(p_statuses) then return false; end if;
  if p_kind = 'bid' then
    return p_statuses @> '[{"id":"saved"},{"id":"submitted"}]' and exists(select 1 from jsonb_array_elements(p_statuses) where value->>'group' in ('reviewing','preparing','ready'));
  end if;
  return p_statuses @> '[{"id":"todo"},{"id":"done"}]';
end;
$$;

create table public.workspace_statuses (
  company_id uuid not null references public.companies(id) on delete cascade,
  kind text not null check (kind in ('bid', 'todo')),
  statuses jsonb not null,
  version integer not null default 1 check (version >= 1),
  updated_at timestamptz not null default now(),
  primary key (company_id, kind),
  check (app_private.valid_statuses(kind, statuses))
);
comment on table public.workspace_statuses is 'A workspace''s own bid or to-do statuses; no row means the built-in list';
alter table public.workspace_statuses enable row level security;
revoke all on public.workspace_statuses from public, anon, authenticated;
grant select, insert, update on public.workspace_statuses to authenticated;
grant all on public.workspace_statuses to service_role;
create policy workspace_member_select on public.workspace_statuses for select to authenticated using ((select app_private.workspace_customer_verified()) and exists(select 1 from public.company_memberships m where m.company_id=workspace_statuses.company_id and m.user_id=(select auth.uid())));
create policy workspace_member_insert on public.workspace_statuses for insert to authenticated with check ((select app_private.workspace_customer_verified()) and exists(select 1 from public.company_memberships m where m.company_id=workspace_statuses.company_id and m.user_id=(select auth.uid())));
create policy workspace_member_update on public.workspace_statuses for update to authenticated using ((select app_private.workspace_customer_verified()) and exists(select 1 from public.company_memberships m where m.company_id=workspace_statuses.company_id and m.user_id=(select auth.uid()))) with check ((select app_private.workspace_customer_verified()) and exists(select 1 from public.company_memberships m where m.company_id=workspace_statuses.company_id and m.user_id=(select auth.uid())));

create function app_private.workspace_status_list(p_company_id uuid, p_kind text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce((select s.statuses from public.workspace_statuses s where s.company_id = p_company_id and s.kind = p_kind), app_private.default_statuses(p_kind));
$$;

-- The status a bid at this stage shows: the one asked for, else the stage's own,
-- else the stage's first, else the first one in progress.
create function app_private.pick_bid_status(p_company_id uuid, p_stage text, p_status text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce((
    select s.value from jsonb_array_elements(app_private.workspace_status_list(p_company_id, 'bid')) with ordinality as s(value, n)
    where s.value->>'group' = p_stage or (p_stage in ('reviewing','preparing','ready') and s.value->>'group' in ('reviewing','preparing','ready'))
    order by (s.value->>'group' = p_stage) desc, coalesce(s.value->>'id' = p_status, false) desc, (s.value->>'id' = p_stage) desc, s.n limit 1
  ), jsonb_build_object('id', p_stage, 'group', p_stage));
$$;
revoke all on function app_private.default_statuses(text), app_private.valid_statuses(text, jsonb), app_private.workspace_status_list(uuid, text), app_private.pick_bid_status(uuid, text, text) from public, anon;
grant execute on function app_private.default_statuses(text), app_private.valid_statuses(text, jsonb), app_private.workspace_status_list(uuid, text), app_private.pick_bid_status(uuid, text, text) to authenticated, service_role;

-- 2. Bids --------------------------------------------------------------------

alter table public.workspace_bids add column status text check (status ~ '^[a-z0-9][a-z0-9-]{0,39}$');
comment on column public.workspace_bids.status is 'The workspace''s own status within the stage; null is the stage''s built-in one';
grant update (status) on public.workspace_bids to authenticated;

-- Same as 20261211120000_stop_default_todo_lists.sql, plus the status.
create or replace function app_private.guard_workspace_bid() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare t public.tenders%rowtype; picked jsonb;
begin
  if tg_op = 'INSERT' then
    select * into t from public.tenders where ocid = new.tender_ocid;
    if not found then raise exception 'Tender unavailable' using errcode = 'P0002'; end if;
    new.tender_snapshot := jsonb_build_object('ocid', t.ocid, 'tender_no', left(t.tender_no,250),
      'title',left(coalesce(t.title,t.title_snippet,t.bid_description),2000),'buyer_name',left(coalesce(t.buyer_name,t.department),500),
      'closing_at',t.closing_at,'briefing_datetime',t.briefing_datetime,'compulsory_briefing',t.compulsory_briefing,
      'detail_path',t.detail_path,'source_url',left(coalesce(t.original_source_url,t.detail_url,t.source_listing_url),2000));
    new.acknowledged_closing_at := t.closing_at;
  else
    if new.id <> old.id or new.company_id <> old.company_id or new.tender_ocid <> old.tender_ocid or new.tender_snapshot <> old.tender_snapshot
      or new.created_at <> old.created_at then raise exception 'Workspace identity is immutable'; end if;
    new.version := old.version + 1;
    new.updated_at := now();
    -- An acknowledgement can only adopt the current catalog deadline.
    if new.acknowledged_closing_at is distinct from old.acknowledged_closing_at then
      select * into t from public.tenders where ocid = new.tender_ocid;
      if not found or new.acknowledged_closing_at is distinct from t.closing_at then raise exception 'Invalid deadline acknowledgement'; end if;
    end if;
    new.checklist_initialized := old.checklist_initialized
      or jsonb_array_length(new.checklist) > 0 or new.stage = 'preparing';
  end if;
  -- The status follows the stage. A stage changed on its own takes that stage's
  -- first status; one that no longer has any takes the first one in progress.
  if tg_op = 'UPDATE' and new.stage is distinct from old.stage and new.status is not distinct from old.status then
    new.status := null;
  end if;
  picked := app_private.pick_bid_status(new.company_id, new.stage, new.status);
  new.stage := picked->>'group';
  new.status := nullif(picked->>'id', new.stage);
  return new;
end;
$$;
revoke all on function app_private.guard_workspace_bid() from public, anon, authenticated;

-- Same as 20261211120000_stop_default_todo_lists.sql, plus status, which comes
-- with the stage it belongs to.
create or replace function public.update_workspace_bid(p_company_id uuid,p_id uuid, p_version integer, p_patch jsonb) returns public.workspace_bids
language plpgsql security invoker set search_path = '' as $$
declare result public.workspace_bids; changed_deadline timestamptz;
begin
  if jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb or p_patch - array['stage','outcome','notes','next_action','next_action_due_at','checklist','submitted_at','submission_reference','archive','acknowledge_deadline','briefing_attended_at','status'] <> '{}'::jsonb then raise exception 'Invalid update'; end if;
  if p_patch ? 'acknowledge_deadline' then
    select t.closing_at into changed_deadline from public.workspace_bids b join public.tenders t on t.ocid=b.tender_ocid where b.company_id=p_company_id and b.id=p_id;
    if not found then raise exception 'Tender unavailable' using errcode='P0002'; end if;
  end if;
  if p_patch->>'status' is not null and not exists (
    select 1 from jsonb_array_elements(app_private.workspace_status_list(p_company_id, 'bid')) s
    where s->>'id' = p_patch->>'status' and s->>'group' = p_patch->>'stage') then
    raise exception 'Status unavailable' using errcode = '22023';
  end if;
  update public.workspace_bids b set
    status = case when p_patch ? 'status' then nullif(p_patch->>'status', p_patch->>'stage') when p_patch ? 'stage' then null else b.status end,
    stage = case when p_patch ? 'stage' then p_patch->>'stage' else b.stage end,
    outcome = case when p_patch ? 'outcome' then p_patch->>'outcome' else b.outcome end,
    notes = case when p_patch ? 'notes' then p_patch->>'notes' else b.notes end,
    next_action = case when p_patch ? 'next_action' then nullif(btrim(p_patch->>'next_action'),'') else b.next_action end,
    next_action_due_at = case when p_patch ? 'next_action_due_at' then (p_patch->>'next_action_due_at')::timestamptz else b.next_action_due_at end,
    checklist = case when p_patch ? 'checklist' then p_patch->'checklist' else b.checklist end,
    submitted_at = case when p_patch ? 'stage' and p_patch->>'stage' <> 'submitted' then null when p_patch ? 'submitted_at' then (p_patch->>'submitted_at')::timestamptz else b.submitted_at end,
    submission_reference = case when p_patch ? 'stage' and p_patch->>'stage' <> 'submitted' then null when p_patch ? 'submission_reference' then nullif(btrim(p_patch->>'submission_reference'),'') else b.submission_reference end,
    archived_at = case when p_patch ? 'archive' then case when (p_patch->>'archive')::boolean then now() else null end else b.archived_at end,
    acknowledged_closing_at = case when coalesce((p_patch->>'acknowledge_deadline')::boolean,false) then changed_deadline else b.acknowledged_closing_at end,
    briefing_attended_at = case when p_patch ? 'briefing_attended_at' then (p_patch->>'briefing_attended_at')::timestamptz else b.briefing_attended_at end
  where b.company_id=p_company_id and b.id = p_id and b.version = p_version returning b.* into result;
  -- PT409, never 40001: PostgREST retries 40001 without limit (1 Dec 2026 outage).
  if not found then raise exception 'Workspace changed or unavailable' using errcode = 'PT409'; end if;
  return result;
end;
$$;

create table public.workspace_bid_assignees (
  bid_id uuid not null,
  company_id uuid not null,
  user_id uuid not null,
  assigned_by uuid default auth.uid() references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key (bid_id, user_id),
  foreign key (bid_id, company_id) references public.workspace_bids(id, company_id) on delete cascade,
  foreign key (company_id, user_id) references public.company_memberships(company_id, user_id) on delete cascade
);
comment on table public.workspace_bid_assignees is 'People working on a bid; only members of its workspace';
create index workspace_bid_assignees_person_idx on public.workspace_bid_assignees (company_id, user_id);
create index workspace_bid_assignees_by_idx on public.workspace_bid_assignees (assigned_by) where assigned_by is not null;
alter table public.workspace_bid_assignees enable row level security;
revoke all on public.workspace_bid_assignees from public, anon, authenticated;
grant select, delete on public.workspace_bid_assignees to authenticated;
grant insert (bid_id, company_id, user_id) on public.workspace_bid_assignees to authenticated;
grant all on public.workspace_bid_assignees to service_role;
create policy workspace_member_select on public.workspace_bid_assignees for select to authenticated using ((select app_private.workspace_customer_verified()) and exists(select 1 from public.company_memberships m where m.company_id=workspace_bid_assignees.company_id and m.user_id=(select auth.uid())));
create policy workspace_member_insert on public.workspace_bid_assignees for insert to authenticated with check (assigned_by = (select auth.uid()) and (select app_private.workspace_customer_verified()) and exists(select 1 from public.company_memberships m where m.company_id=workspace_bid_assignees.company_id and m.user_id=(select auth.uid())));
create policy workspace_member_delete on public.workspace_bid_assignees for delete to authenticated using ((select app_private.workspace_customer_verified()) and exists(select 1 from public.company_memberships m where m.company_id=workspace_bid_assignees.company_id and m.user_id=(select auth.uid())));

-- Puts people on bids and takes people off, for one bid or many. Answers who is
-- on each bid now. It leaves the bid's version alone, so it never clashes with
-- someone editing the bid.
create function public.set_workspace_bid_assignees(p_company_id uuid, p_bid_ids uuid[], p_add uuid[] default '{}', p_remove uuid[] default '{}') returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
  if p_bid_ids is null or cardinality(p_bid_ids) not between 1 and 50 or cardinality(coalesce(p_add, '{}')) > 50 or cardinality(coalesce(p_remove, '{}')) > 50 then
    raise exception 'Invalid update' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(p_bid_ids) i(id) where not exists (select 1 from public.workspace_bids b where b.id = i.id and b.company_id = p_company_id)) then
    raise exception 'Bid unavailable' using errcode = 'P0002';
  end if;
  if exists (select 1 from unnest(coalesce(p_add, '{}')) u(id) where not app_private.workspace_todo_assignable(p_company_id, u.id)) then
    raise exception 'Choose someone in this workspace' using errcode = '22023';
  end if;
  delete from public.workspace_bid_assignees a where a.company_id = p_company_id and a.bid_id = any (p_bid_ids) and a.user_id = any (coalesce(p_remove, '{}'));
  insert into public.workspace_bid_assignees (bid_id, company_id, user_id)
    select distinct b.id, p_company_id, u.id from unnest(p_bid_ids) b(id) cross join unnest(coalesce(p_add, '{}')) u(id)
    on conflict (bid_id, user_id) do nothing;
  return (select jsonb_object_agg(b.id, coalesce((select jsonb_agg(a.user_id order by a.assigned_at, a.user_id) from public.workspace_bid_assignees a where a.bid_id = b.id), '[]'::jsonb))
    from (select distinct i.id from unnest(p_bid_ids) i(id)) b);
end;
$$;
revoke all on function public.set_workspace_bid_assignees(uuid, uuid[], uuid[], uuid[]) from public, anon, authenticated;
grant execute on function public.set_workspace_bid_assignees(uuid, uuid[], uuid[], uuid[]) to authenticated;

-- Same as 20261211160000_workspace_todo_assignee_due.sql, with the status and
-- the bid's people appended.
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
  (select count(*) from public.workspace_bid_todos d where d.bid_id = b.id and d.completed_at is null)::integer as todo_open,
  (select min(d.due_on) from public.workspace_bid_todos d where d.bid_id = b.id and d.completed_at is null) as todo_next_due,
  coalesce((select array_agg(a.assignee_id order by a.first_due nulls last, a.assignee_id) from (
    select d.assignee_id, min(d.due_on) as first_due from public.workspace_bid_todos d
    where d.bid_id = b.id and d.completed_at is null and d.assignee_id is not null
    group by d.assignee_id order by min(d.due_on) nulls last, d.assignee_id limit 3) a), '{}'::uuid[]) as todo_assignees,
  b.status,
  coalesce((select array_agg(p.user_id order by p.assigned_at, p.user_id) from public.workspace_bid_assignees p where p.bid_id = b.id), '{}'::uuid[]) as assignees
from public.workspace_bids b left join public.tenders t on t.ocid=b.tender_ocid;
revoke all on public.workspace_bid_entries from public,anon,authenticated;
grant select on public.workspace_bid_entries to authenticated;

-- Same as 20261015124223_shared_workspaces.sql, except: p_stage takes any status,
-- the counts are per status, p_assignee shows one person's bids, and a search
-- also reads the description the list shows as the name (titles.ts).
drop function public.list_workspace_bids(uuid,text,text,text,boolean,text,integer,jsonb);
create function public.list_workspace_bids(p_company_id uuid,p_q text default '',p_state text default 'active',p_stage text default 'all',p_week boolean default false,p_view text default 'list',p_page integer default 1,p_offsets jsonb default '{}'::jsonb,p_assignee uuid default null) returns jsonb
language sql stable security invoker set search_path = '' as $$
with filtered as (
  select e.* from public.workspace_bid_entries e left join public.tenders s on s.ocid=e.tender_ocid where e.company_id=p_company_id and
    case p_state when 'archived' then e.archived_at is not null when 'completed' then e.archived_at is null and e.outcome is not null else e.archived_at is null and e.outcome is null end
    and (p_stage = 'all' or coalesce(e.status,e.stage)=p_stage)
    and (p_assignee is null or p_assignee = any(e.assignees))
    and (coalesce(p_q,'')='' or concat_ws(' ',e.tender->>'title',s.bid_description,s.title_snippet,e.tender->>'buyer_name',e.tender->>'tender_no',e.next_action) ilike '%' || replace(replace(replace(left(p_q,200),'\','\\'),'%','\%'),'_','\_') || '%')
    and (not p_week or ((e.tender->>'closing_at')::timestamptz >= now() and (e.tender->>'closing_at')::timestamptz < ((date_trunc('week',now() at time zone 'Africa/Johannesburg') + interval '1 week') at time zone 'Africa/Johannesburg')))
), ranked as (
  select f.*, row_number() over (partition by case when p_view='board' and p_state='active' then f.stage else '' end order by
    case when p_state in ('completed','archived') then f.updated_at end desc,
    case when p_state='active' then (f.tender->>'closing_at')::timestamptz end asc nulls last, f.id) as rn from filtered f
), selected as (
 select r.* from ranked r where case when p_view='board' and p_state='active' then
   rn > greatest(0,least(coalesce((p_offsets->>r.stage)::int,0),100000)) and rn <= greatest(0,least(coalesce((p_offsets->>r.stage)::int,0),100000))+30
 else rn > (greatest(1,least(p_page,2000))-1)*50 and rn <= greatest(1,least(p_page,2000))*50 end
)
select jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(s)-'rn' order by case when p_view='board' and p_state='active' then s.stage else '' end,s.rn) from selected s),'[]'::jsonb),
  'total',(select count(*) from filtered),
  -- One count per status. The five built-in names are always there, so the previous release keeps working.
  'counts', jsonb_build_object('saved',0,'reviewing',0,'preparing',0,'ready',0,'submitted',0)
    || coalesce((select jsonb_object_agg(c.id,c.n) from (select coalesce(f.status,f.stage) as id,count(*) as n from filtered f group by 1) c),'{}'::jsonb));
$$;
revoke all on function public.list_workspace_bids(uuid,text,text,text,boolean,text,integer,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.list_workspace_bids(uuid,text,text,text,boolean,text,integer,jsonb,uuid) to authenticated;

-- 3. To-dos ------------------------------------------------------------------

alter table public.workspace_bid_todos add column status text check (status ~ '^[a-z0-9][a-z0-9-]{0,39}$');
comment on column public.workspace_bid_todos.status is 'The to-do''s status; null is "To do", or "Done" once completed_at is set';
grant update (status) on public.workspace_bid_todos to authenticated;

-- Same as 20261211221500_todo_reminders.sql, plus the status.
create or replace function app_private.guard_workspace_todo() returns trigger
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
  -- A member signed in sets assignees only to people in the same workspace.
  -- Trusted service work (auth.uid() is null) only ever clears them.
  if new.assignee_id is not null then
    if tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id then
      if (select auth.uid()) is null then
        raise exception 'Choose someone in this workspace' using errcode = '22023';
      elsif not app_private.workspace_todo_assignable(new.company_id, new.assignee_id) then
        raise exception 'Choose someone in this workspace' using errcode = '22023';
      end if;
    end if;
  end if;
  -- Who assigned it and when follow the assignee. Otherwise they only ever
  -- clear (the assigner's account was deleted), never change.
  if tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id then
    if new.assignee_id is null then
      new.assigned_by := null;
      new.assigned_at := null;
    else
      new.assigned_by := (select auth.uid());
      new.assigned_at := now();
    end if;
  else
    if new.assigned_by is not null then new.assigned_by := old.assigned_by; end if;
    new.assigned_at := old.assigned_at;
  end if;
  -- A status that is gone, or that doesn't match whether the to-do is done,
  -- gives way to plain "To do" or "Done".
  if new.status is not null and not exists (
    select 1 from jsonb_array_elements(app_private.workspace_status_list(new.company_id, 'todo')) s
    where s->>'id' = new.status and s->>'id' not in ('todo', 'done') and (s->>'group' = 'done') = (new.completed_at is not null)
  ) then new.status := null; end if;
  return new;
end;
$$;

-- One change to one or many to-dos: status, due_on or assignee_id. All or none.
-- A status in the "done" group completes the to-do, any other one reopens it.
create function public.update_workspace_todos(p_company_id uuid, p_ids uuid[], p_patch jsonb) returns setof public.workspace_bid_todos
language plpgsql security invoker set search_path = '' as $$
declare done boolean; due date;
begin
  if p_ids is null or cardinality(p_ids) not between 1 and 200 or p_patch is null or jsonb_typeof(p_patch) <> 'object' then raise exception 'Invalid update' using errcode = '22023'; end if;
  if p_patch = '{}'::jsonb or p_patch - array['status','due_on','assignee_id'] <> '{}'::jsonb then raise exception 'Invalid update' using errcode = '22023'; end if;
  if p_patch ? 'status' then
    select s->>'group' = 'done' into done from jsonb_array_elements(app_private.workspace_status_list(p_company_id, 'todo')) s where s->>'id' = p_patch->>'status';
    if not found then raise exception 'Status unavailable' using errcode = '22023'; end if;
  end if;
  due := (p_patch->>'due_on')::date;
  return query update public.workspace_bid_todos t set
    completed_at = case when not p_patch ? 'status' then t.completed_at when done then coalesce(t.completed_at, now()) end,
    status = case when not p_patch ? 'status' then t.status when p_patch->>'status' not in ('todo', 'done') then p_patch->>'status' end,
    due_on = case when p_patch ? 'due_on' then due else t.due_on end,
    assignee_id = case when p_patch ? 'assignee_id' then (p_patch->>'assignee_id')::uuid else t.assignee_id end
  where t.company_id = p_company_id and t.id = any (p_ids) returning t.*;
  if not found then raise exception 'To-do unavailable' using errcode = 'P0002'; end if;
end;
$$;

create function public.delete_workspace_todos(p_company_id uuid, p_ids uuid[]) returns integer
language plpgsql security invoker set search_path = '' as $$
declare removed integer;
begin
  if p_ids is null or cardinality(p_ids) not between 1 and 200 then raise exception 'Invalid update' using errcode = '22023'; end if;
  delete from public.workspace_bid_todos t where t.company_id = p_company_id and t.id = any (p_ids);
  get diagnostics removed = row_count;
  return removed;
end;
$$;

-- The to-dos page. p_scope 'mine' is what's yours: assigned to you, or to nobody
-- on a bid you are on (or in a workspace of one). 'all' is the whole workspace.
-- 'open' lists the soonest due first, 'done' the latest done first; at most 200.
-- "mine" counts your open ones whatever is listed, for the tab's number.
-- list_my_workspace_todos stays for the previous release.
create function public.list_workspace_todos(p_company_id uuid, p_scope text default 'mine', p_state text default 'open') returns jsonb
language sql stable security invoker set search_path = '' as $$
  with solo as (
    select app_private.workspace_solo(p_company_id) as value
  ), todos as (
    select t.id, t.bid_id, t.label, t.due_on, t.assignee_id, t.status, t.completed_at, t.position,
      -- The same choice as the bids list (titles.ts): many official titles are only a reference number.
      left(coalesce(nullif(btrim(s.bid_description), ''), nullif(btrim(s.title_snippet), ''), nullif(btrim(e.tender->>'title'), ''), nullif(btrim(e.tender_snapshot->>'title'), '')), 300) as bid_title,
      e.tender->>'tender_no' as tender_no,
      e.tender->>'closing_at' as closing_at,
      (t.assignee_id = (select auth.uid()) or (t.assignee_id is null and ((select value from solo)
        or exists (select 1 from public.workspace_bid_assignees a where a.bid_id = t.bid_id and a.user_id = (select auth.uid()))))) is true as mine
    from public.workspace_bid_todos t
    join public.workspace_bid_entries e on e.id = t.bid_id and e.company_id = t.company_id
    left join public.tenders s on s.ocid = e.tender_ocid
    where t.company_id = p_company_id and e.archived_at is null and e.outcome is null
  ), listed as (
    select d.*, row_number() over (order by case when p_state = 'done' then d.completed_at end desc,
      d.due_on asc nulls last, d.closing_at::timestamptz asc nulls last, d.bid_id, d.position, d.id) as rn
    from todos d where (p_scope = 'all' or d.mine) and (d.completed_at is not null) = (p_state = 'done')
  )
  select jsonb_build_object(
    'solo', coalesce((select value from solo), false),
    'mine', (select count(*) from todos d where d.mine and d.completed_at is null),
    'total', (select count(*) from listed),
    'items', coalesce((select jsonb_agg(to_jsonb(l) - array['rn','position','mine'] order by l.rn) from listed l where l.rn <= 200), '[]'::jsonb)
  );
$$;
revoke all on function public.update_workspace_todos(uuid, uuid[], jsonb), public.delete_workspace_todos(uuid, uuid[]), public.list_workspace_todos(uuid, text, text) from public, anon, authenticated;
grant execute on function public.update_workspace_todos(uuid, uuid[], jsonb), public.delete_workspace_todos(uuid, uuid[]), public.list_workspace_todos(uuid, text, text) to authenticated;

-- 4. Saving a status list ----------------------------------------------------

-- Replaces the whole list. Bids and to-dos on a status that was taken out move
-- to the first one left in the same part of the list. A status keeps its group.
create function public.save_workspace_statuses(p_company_id uuid, p_kind text, p_statuses jsonb, p_version integer) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare before jsonb; gone jsonb; target jsonb; saved public.workspace_statuses;
begin
  if not app_private.workspace_customer_verified() or not exists (select 1 from public.company_memberships m where m.company_id = p_company_id and m.user_id = (select auth.uid())) then
    raise exception 'Workspace unavailable' using errcode = '42501';
  end if;
  if not app_private.valid_statuses(p_kind, p_statuses) then raise exception 'Invalid statuses' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('workspace_statuses:' || p_company_id::text || p_kind, 0));
  if coalesce((select s.version from public.workspace_statuses s where s.company_id = p_company_id and s.kind = p_kind), 0) is distinct from p_version then
    raise exception 'Statuses changed' using errcode = 'PT409';
  end if;
  before := app_private.workspace_status_list(p_company_id, p_kind);
  if exists (select 1 from jsonb_array_elements(before) o join jsonb_array_elements(p_statuses) n on n->>'id' = o->>'id' where n->>'group' <> o->>'group') then
    raise exception 'Invalid statuses' using errcode = '22023';
  end if;
  insert into public.workspace_statuses as s (company_id, kind, statuses) values (p_company_id, p_kind, p_statuses)
    on conflict (company_id, kind) do update set statuses = excluded.statuses, version = s.version + 1, updated_at = now()
    returning * into saved;
  for gone in select o from jsonb_array_elements(before) o where not exists (select 1 from jsonb_array_elements(p_statuses) n where n->>'id' = o->>'id') loop
    if p_kind = 'bid' then
      select s.value into target from jsonb_array_elements(p_statuses) with ordinality s(value, n)
        where s.value->>'group' = gone->>'group' or (gone->>'group' in ('reviewing','preparing','ready') and s.value->>'group' in ('reviewing','preparing','ready'))
        order by s.n limit 1;
      update public.workspace_bids b set stage = target->>'group', status = nullif(target->>'id', target->>'group')
        where b.company_id = p_company_id and coalesce(b.status, b.stage) = gone->>'id';
    else
      select s.value into target from jsonb_array_elements(p_statuses) with ordinality s(value, n)
        where s.value->>'group' = gone->>'group' or s.value->>'id' = 'todo'
        order by (s.value->>'group' = gone->>'group') desc, s.n limit 1;
      update public.workspace_bid_todos t set status = case when target->>'id' not in ('todo', 'done') then target->>'id' end
        where t.company_id = p_company_id and t.status = gone->>'id';
    end if;
  end loop;
  return jsonb_build_object('statuses', saved.statuses, 'version', saved.version);
end;
$$;
revoke all on function public.save_workspace_statuses(uuid, text, jsonb, integer) from public, anon, authenticated;
grant execute on function public.save_workspace_statuses(uuid, text, jsonb, integer) to authenticated;

-- 5. The bell ----------------------------------------------------------------

-- Same as 20261211233000_briefing_reminders_ready_bids.sql, plus: someone put you
-- on a bid, and a due to-do with nobody on it counts as yours on a bid you are on.
create or replace function app_private.workspace_activity_candidates(p_company_id uuid)
returns table(bid_id uuid,event_key text,kind text,payload jsonb,priority integer,detected_at timestamptz,title text,reference text,unread boolean,snoozed_until timestamptz)
language sql stable security invoker set search_path='' as $$
 with scope as (
  select b.id,b.company_id,b.stage,b.created_at,b.checklist,b.briefing_attended_at,b.acknowledged_closing_at,t.closing_at,t.status,
   t.briefing_datetime,coalesce(t.compulsory_briefing,false) as compulsory_briefing,
   coalesce((b.tender_snapshot->>'closing_at')::timestamptz,t.closing_at) as initial_closing_at,
   coalesce(nullif(t.bid_description,''),nullif(t.title_snippet,''),t.title,'Saved tender') as title,t.tender_no as reference,
   m.created_at as joined_at,coalesce(p.changes,true) as changes,coalesce(p.cancellations,true) as cancellations,
   coalesce(p.reminders,true) as reminders,coalesce(p.briefings,true) as briefings,
   make_interval(hours=>coalesce(p.lead_hours,24)) as lead,
   lower(coalesce(t.status,'')) in ('cancelled','canceled','withdrawn') as ended
  from public.workspace_bids b join public.tenders t on t.ocid=b.tender_ocid
  join public.company_memberships m on m.company_id=b.company_id and m.user_id=(select auth.uid())
  left join public.workspace_activity_preferences p on p.company_id=b.company_id and p.user_id=(select auth.uid())
  where b.company_id=p_company_id and b.archived_at is null and b.outcome is null and (select app_private.workspace_customer_verified())
 ), todo_scope as (
  select b.id,b.company_id,
   coalesce(nullif(t.bid_description,''),nullif(t.title_snippet,''),t.title,nullif(b.tender_snapshot->>'title',''),'Saved tender') as title,
   coalesce(t.tender_no,b.tender_snapshot->>'tender_no') as reference
  from public.workspace_bids b left join public.tenders t on t.ocid=b.tender_ocid
  join public.company_memberships m on m.company_id=b.company_id and m.user_id=(select auth.uid())
  left join public.workspace_activity_preferences p on p.company_id=b.company_id and p.user_id=(select auth.uid())
  where b.company_id=p_company_id and b.archived_at is null and b.outcome is null and coalesce(p.todos,true)
   and (select app_private.workspace_customer_verified())
 ), today as (
  select (now() at time zone 'Africa/Johannesburg')::date as value,app_private.workspace_solo(p_company_id) as solo
 ), candidates as (
  select s.id,'event:'||e.id::text as event_key,e.kind,e.payload,
   case when e.kind='cancelled' then 0 when (e.payload->>'current')::timestamptz < (e.payload->>'previous')::timestamptz then 1 else 2 end as priority,
   e.detected_at,s.title,s.reference
  from scope s join public.workspace_activity_events e on e.bid_id=s.id and e.company_id=s.company_id
  where e.detected_at>=s.joined_at
   and ((e.kind='cancelled' and s.cancellations and s.ended)
    or (e.kind='deadline' and s.changes and s.stage<>'submitted' and not s.ended
     and s.closing_at=(e.payload->>'current')::timestamptz
     -- Resolved for everyone once the team accepts the new date on the bid.
     and s.acknowledged_closing_at is distinct from s.closing_at))
  union all
  select s.id,'closing:'||extract(epoch from s.closing_at)::text,'closing',
   jsonb_build_object('closingAt',s.closing_at,'passed',s.closing_at<=now())
    || case when dq.label is null then '{}'::jsonb else jsonb_build_object('draftQuote',dq.label) end,3,
   s.closing_at-s.lead,s.title,s.reference
  from scope s
  -- The bid's latest quote, when it is still a draft and no quote for the bid
  -- has gone out. Same key: the sentence drops once a quote is sent.
  left join lateral (
   select case when q.revision>1 then q.number::text||' Rev '||q.revision::text else q.number::text end as label
   from (select q.number,q.revision,q.status from public.workspace_quotes q
     where q.company_id=s.company_id and q.workspace_bid_id=s.id order by q.number desc,q.revision desc limit 1) q
   where q.status='draft' and not exists(select 1 from public.workspace_quotes o
     where o.company_id=s.company_id and o.workspace_bid_id=s.id and o.status in ('sent','accepted'))
  ) dq on true
  where s.reminders and s.stage in ('reviewing','preparing','ready')
   and s.closing_at<=now()+s.lead and s.closing_at>now()-interval '7 days' and s.created_at<s.initial_closing_at
   and not s.ended
  union all
  -- Missing a compulsory briefing disqualifies the bid, so it is worth a reminder
  -- until it happens or the team marks it attended.
  select s.id,'briefing:'||extract(epoch from s.briefing_datetime)::text,'briefing',
   jsonb_build_object('briefingAt',s.briefing_datetime),2,
   greatest(s.briefing_datetime-s.lead,s.created_at),s.title,s.reference
  from scope s where s.briefings and s.compulsory_briefing and s.stage in ('reviewing','preparing','ready')
   and s.briefing_datetime>now() and s.briefing_datetime<=now()+s.lead and not s.ended
   and s.briefing_attended_at is null
  union all
  -- Someone else gave you an open to-do. A new assignment is a new key.
  select s.id,'todo_assigned:'||d.id::text||':'||extract(epoch from d.assigned_at)::text,'todo_assigned',
   jsonb_build_object('todoId',d.id,'label',d.label,'dueOn',d.due_on,'by',app_private.workspace_member_name(p_company_id,d.assigned_by)),4,
   d.assigned_at,s.title,s.reference
  from todo_scope s join public.workspace_bid_todos d on d.bid_id=s.id and d.company_id=s.company_id
  where d.completed_at is null and d.assignee_id=(select auth.uid())
   and d.assigned_by is not null and d.assigned_by<>(select auth.uid()) and d.assigned_at is not null
  union all
  -- Someone else put you on a bid.
  select s.id,'bid_assigned:'||extract(epoch from p.assigned_at)::text,'bid_assigned',
   jsonb_build_object('by',app_private.workspace_member_name(p_company_id,p.assigned_by)),4,p.assigned_at,s.title,s.reference
  from todo_scope s join public.workspace_bid_assignees p on p.bid_id=s.id and p.user_id=(select auth.uid())
  where p.assigned_by is not null and p.assigned_by<>(select auth.uid())
  union all
  -- An open to-do of yours is due today or earlier. A new due date is a new key.
  select s.id,'todo_due:'||d.id::text||':'||d.due_on::text,'todo_due',
   jsonb_build_object('todoId',d.id,'label',d.label,'dueOn',d.due_on,'overdue',d.due_on<today.value),3,
   d.due_on::timestamp at time zone 'Africa/Johannesburg',s.title,s.reference
  from todo_scope s cross join today join public.workspace_bid_todos d on d.bid_id=s.id and d.company_id=s.company_id
  where d.completed_at is null and d.due_on<=today.value
   and (d.assignee_id=(select auth.uid()) or (d.assignee_id is null and (today.solo or exists(select 1 from public.workspace_bid_assignees p where p.bid_id=s.id and p.user_id=(select auth.uid())))))
 )
 select c.id,c.event_key,c.kind,c.payload,c.priority,c.detected_at,c.title,c.reference,
  r.read_at is null as unread,r.snoozed_until
 from candidates c left join public.workspace_activity_state r on r.company_id=p_company_id
  and r.user_id=(select auth.uid()) and r.bid_id=c.id and r.event_key=c.event_key
 where not coalesce(r.dismissed,false);
$$;

