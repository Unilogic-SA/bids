-- Workspace hardening, slice 4 (#144): one assignee and one due date per to-do.
-- * The columns came in slice 3. This adds the two checked RPCs, a trigger check
--   that an assignee is a current verified member of the to-do's workspace, and
--   clears a member's assignments when they leave or are removed.
-- * workspace_bid_entries gains todo_next_due and todo_assignees for the list.

alter table public.workspace_bid_todos
  add constraint workspace_bid_todos_due_on_range check (due_on is null or due_on between date '2000-01-01' and date '2100-12-31');

-- True when the caller and p_user_id both belong to the workspace and
-- p_user_id's account is verified. It answers nothing about workspaces the
-- caller isn't in.
create function app_private.workspace_todo_assignable(p_company_id uuid, p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.company_memberships m where m.company_id = p_company_id and m.user_id = (select auth.uid()))
    and exists(select 1 from public.company_memberships m where m.company_id = p_company_id and m.user_id = p_user_id)
    and exists(select 1 from auth.users u where u.id = p_user_id and u.email_confirmed_at is not null and not coalesce(u.is_anonymous, false));
$$;
revoke all on function app_private.workspace_todo_assignable(uuid, uuid) from public, anon, authenticated;
grant execute on function app_private.workspace_todo_assignable(uuid, uuid) to authenticated;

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
  return new;
end;
$$;

grant update (assignee_id, due_on) on public.workspace_bid_todos to authenticated;

create function public.set_workspace_todo_assignee(p_company_id uuid, p_id uuid, p_assignee_id uuid)
returns public.workspace_bid_todos
language plpgsql security invoker set search_path = '' as $$
declare result public.workspace_bid_todos;
begin
  update public.workspace_bid_todos t set assignee_id = p_assignee_id
  where t.company_id = p_company_id and t.id = p_id returning t.* into result;
  if not found then raise exception 'To-do unavailable' using errcode = 'P0002'; end if;
  return result;
end;
$$;

create function public.set_workspace_todo_due(p_company_id uuid, p_id uuid, p_due_on date)
returns public.workspace_bid_todos
language plpgsql security invoker set search_path = '' as $$
declare result public.workspace_bid_todos;
begin
  if p_due_on is not null and p_due_on not between date '2000-01-01' and date '2100-12-31' then
    raise exception 'Choose a valid date' using errcode = '22023';
  end if;
  update public.workspace_bid_todos t set due_on = p_due_on
  where t.company_id = p_company_id and t.id = p_id returning t.* into result;
  if not found then raise exception 'To-do unavailable' using errcode = 'P0002'; end if;
  return result;
end;
$$;

revoke all on function public.set_workspace_todo_assignee(uuid, uuid, uuid), public.set_workspace_todo_due(uuid, uuid, date)
  from public, anon, authenticated;
grant execute on function public.set_workspace_todo_assignee(uuid, uuid, uuid), public.set_workspace_todo_due(uuid, uuid, date)
  to authenticated;

-- Same as 20261015124223_shared_workspaces.sql, plus: the person's to-dos in
-- this workspace stay, with no assignee.
create or replace function public.remove_workspace_member(p_actor_id uuid,p_company_id uuid,p_user_id uuid) returns boolean
language plpgsql security invoker set search_path='' as $$
declare owner_id uuid; target_email text;
begin
  select owner_user_id into owner_id from public.companies where id=p_company_id for update;
  if owner_id is null or app_private.verified_workspace_email(p_actor_id) is null or not exists(select 1 from public.company_memberships where company_id=p_company_id and user_id=p_actor_id) or (p_actor_id<>owner_id and p_actor_id<>p_user_id) then raise exception 'Workspace access lost' using errcode='42501'; end if;
  if p_user_id=owner_id then raise exception 'The owner cannot leave or be removed' using errcode='42501'; end if;
  target_email:=app_private.workspace_account_email(p_user_id);
  delete from public.company_memberships where company_id=p_company_id and user_id=p_user_id and role='member';
  update public.workspace_bid_todos set assignee_id=null where company_id=p_company_id and assignee_id=p_user_id;
  update public.workspace_invitations set revoked_at=now(),updated_at=now() where company_id=p_company_id and email_normalized=target_email and accepted_at is null and revoked_at is null;
  return true;
end $$;
revoke all on function public.remove_workspace_member(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.remove_workspace_member(uuid,uuid,uuid) to service_role;

-- Same view as 20261211140000_workspace_bid_todos.sql with two columns appended:
-- the earliest due date among open to-dos, and up to three people with open
-- to-dos, the soonest due first.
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
    group by d.assignee_id order by min(d.due_on) nulls last, d.assignee_id limit 3) a), '{}'::uuid[]) as todo_assignees
from public.workspace_bids b left join public.tenders t on t.ocid=b.tender_ocid;
revoke all on public.workspace_bid_entries from public,anon,authenticated;
grant select on public.workspace_bid_entries to authenticated;
