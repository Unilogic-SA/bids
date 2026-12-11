-- Workspace hardening, slice 7 (#147): to-do reminders in the bell.
-- * Two new bell reasons, both personal:
--   - todo_assigned: someone else assigned you an open to-do.
--   - todo_due: an open to-do of yours is due today or earlier (South African
--     time). In a workspace of one, unassigned to-dos count as yours.
-- * workspace_bid_todos gains assigned_by and assigned_at. The to-do trigger
--   sets them whenever the assignee changes and clears them with it, so the
--   assignee RPC and member removal need no change. Existing assignments keep
--   both empty: nothing is backfilled and no old assignment shows as new.
-- * workspace_activity_preferences gains todos (on by default), and
--   set_workspace_activity_preferences takes p_todos. p_todos defaults to null,
--   which keeps the saved value, so the app already running keeps working.
-- * update_workspace_activity takes up to 120 keys: one bid can now hold many
--   to-do reasons, and the bell marks them all read together.

alter table public.workspace_bid_todos
  add column assigned_by uuid references auth.users(id) on delete set null,
  add column assigned_at timestamptz;
comment on column public.workspace_bid_todos.assigned_by is 'Who last set the assignee; set by the to-do trigger';
comment on column public.workspace_bid_todos.assigned_at is 'When the assignee was last set; set by the to-do trigger';
-- Not granted to authenticated: only the trigger writes them.

-- Same as 20261211160000_workspace_todo_assignee_due.sql, plus assigned_by and
-- assigned_at.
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
  return new;
end;
$$;

-- The display name of p_user_id, only when the caller and p_user_id share the
-- workspace. Members already see each other's names on the team page.
create function app_private.workspace_member_name(p_company_id uuid, p_user_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select left(p.display_name, 80) from public.profiles p
  where p.user_id = p_user_id
    and exists(select 1 from public.company_memberships m where m.company_id = p_company_id and m.user_id = (select auth.uid()))
    and exists(select 1 from public.company_memberships m where m.company_id = p_company_id and m.user_id = p_user_id);
$$;
revoke all on function app_private.workspace_member_name(uuid, uuid) from public, anon, authenticated;
grant execute on function app_private.workspace_member_name(uuid, uuid) to authenticated;

alter table public.workspace_activity_preferences add column todos boolean not null default true;
comment on column public.workspace_activity_preferences.todos is 'To-dos assigned to me and to-dos due';
grant update(todos) on public.workspace_activity_preferences to authenticated;

-- Same as 20261211120000_stop_default_todo_lists.sql, plus the two to-do
-- reasons. Their scope also covers bids whose tender left the catalog.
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
   jsonb_build_object('closingAt',s.closing_at,'passed',s.closing_at<=now()),3,
   s.closing_at-s.lead,s.title,s.reference
  from scope s where s.reminders and s.stage in ('reviewing','preparing','ready')
   and s.closing_at<=now()+s.lead and s.closing_at>now()-interval '7 days' and s.created_at<s.initial_closing_at
   and not s.ended
  union all
  -- Missing a compulsory briefing disqualifies the bid, so it is worth a reminder
  -- until it happens or the team marks it attended.
  select s.id,'briefing:'||extract(epoch from s.briefing_datetime)::text,'briefing',
   jsonb_build_object('briefingAt',s.briefing_datetime),2,
   greatest(s.briefing_datetime-s.lead,s.created_at),s.title,s.reference
  from scope s where s.briefings and s.compulsory_briefing and s.stage in ('reviewing','preparing')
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
  -- An open to-do of yours is due today or earlier. A new due date is a new key.
  select s.id,'todo_due:'||d.id::text||':'||d.due_on::text,'todo_due',
   jsonb_build_object('todoId',d.id,'label',d.label,'dueOn',d.due_on,'overdue',d.due_on<today.value),3,
   d.due_on::timestamp at time zone 'Africa/Johannesburg',s.title,s.reference
  from todo_scope s cross join today join public.workspace_bid_todos d on d.bid_id=s.id and d.company_id=s.company_id
  where d.completed_at is null and d.due_on<=today.value
   and (d.assignee_id=(select auth.uid()) or (d.assignee_id is null and today.solo))
 )
 select c.id,c.event_key,c.kind,c.payload,c.priority,c.detected_at,c.title,c.reference,
  r.read_at is null as unread,r.snoozed_until
 from candidates c left join public.workspace_activity_state r on r.company_id=p_company_id
  and r.user_id=(select auth.uid()) and r.bid_id=c.id and r.event_key=c.event_key
 where not coalesce(r.dismissed,false);
$$;

-- Same as 20261206090000_notification_preferences.sql, plus todos.
create or replace function public.list_workspace_activity(p_company_id uuid,p_page integer default 1,p_view text default 'inbox') returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare result jsonb; prefs public.workspace_activity_preferences;
begin
 if not app_private.workspace_customer_verified() or not exists(select 1 from public.company_memberships where company_id=p_company_id and user_id=(select auth.uid())) then
  raise exception 'Workspace unavailable' using errcode='42501';
 end if;
 if p_page is null or p_page not between 1 and 10000 or p_view is null or p_view not in ('inbox','snoozed') then raise exception 'Invalid activity page'; end if;
 select * into prefs from public.workspace_activity_preferences p where p.company_id=p_company_id and p.user_id=(select auth.uid());
 with candidates as materialized (select * from app_private.workspace_activity_candidates(p_company_id)),
 grouped as (
  select c.bid_id,max(c.title) as title,max(c.reference) as reference,min(c.priority) as priority,max(c.detected_at) as detected_at,
   bool_or(c.unread) as unread,
   jsonb_agg(jsonb_build_object('key',c.event_key,'kind',c.kind,'payload',c.payload,'unread',c.unread,'detectedAt',c.detected_at,'snoozedUntil',c.snoozed_until) order by c.priority,c.detected_at desc,c.event_key) as reasons
  from candidates c where case when p_view='snoozed' then c.snoozed_until>now() else c.snoozed_until is null or c.snoozed_until<=now() end
  group by c.bid_id
 ), page as (select * from grouped order by priority,detected_at desc,bid_id limit 20 offset ((p_page-1)*20))
 select jsonb_build_object(
  'items',coalesce((select jsonb_agg(jsonb_build_object('bidId',bid_id,'title',title,'reference',reference,'unread',unread,'detectedAt',detected_at,'reasons',reasons) order by priority,detected_at desc,bid_id) from page),'[]'::jsonb),
  'total',(select count(*) from grouped),
  'unread',(select count(distinct bid_id) from candidates where unread and (snoozed_until is null or snoozed_until<=now())),
  'page',p_page,
  'asOf',now(),
  'preferences',jsonb_build_object(
   'changes',coalesce(prefs.changes,true),'cancellations',coalesce(prefs.cancellations,true),
   'reminders',coalesce(prefs.reminders,true),'briefings',coalesce(prefs.briefings,true),
   'todos',coalesce(prefs.todos,true),'leadHours',coalesce(prefs.lead_hours,24))
 ) into result;
 return result;
end $$;

-- Same as 20261206090000_notification_preferences.sql, plus p_todos. Null
-- keeps the saved value (true for someone who never saved).
drop function public.set_workspace_activity_preferences(uuid,boolean,boolean,boolean,boolean,integer);
create function public.set_workspace_activity_preferences(p_company_id uuid,p_changes boolean,p_cancellations boolean,p_reminders boolean,p_briefings boolean,p_lead_hours integer,p_todos boolean default null) returns void
language plpgsql security invoker set search_path='' as $$
begin
 if p_changes is null or p_cancellations is null or p_reminders is null or p_briefings is null or p_lead_hours is null or p_lead_hours not in (24,72,168) then
  raise exception 'Invalid preferences';
 end if;
 if not app_private.workspace_customer_verified() or not exists(select 1 from public.company_memberships where company_id=p_company_id and user_id=(select auth.uid())) then raise exception 'Workspace unavailable' using errcode='42501'; end if;
 insert into public.workspace_activity_preferences as saved(user_id,company_id,changes,cancellations,reminders,briefings,lead_hours,todos)
 values((select auth.uid()),p_company_id,p_changes,p_cancellations,p_reminders,p_briefings,p_lead_hours,coalesce(p_todos,true))
 on conflict(user_id,company_id) do update set changes=excluded.changes,cancellations=excluded.cancellations,
  reminders=excluded.reminders,briefings=excluded.briefings,lead_hours=excluded.lead_hours,
  todos=case when p_todos is null then saved.todos else excluded.todos end;
end $$;
revoke all on function public.set_workspace_activity_preferences(uuid,boolean,boolean,boolean,boolean,integer,boolean) from public,anon;
grant execute on function public.set_workspace_activity_preferences(uuid,boolean,boolean,boolean,boolean,integer,boolean) to authenticated;

-- Same as 20261020184000_activity_inbox.sql with room for 120 keys.
create or replace function public.update_workspace_activity(p_company_id uuid,p_bid_id uuid,p_keys text[],p_action text) returns void
language plpgsql security invoker set search_path='' as $$
declare k text; valid_keys text[];
begin
 if not app_private.workspace_customer_verified() or not exists(select 1 from public.workspace_bids b join public.company_memberships m on m.company_id=b.company_id
  where b.id=p_bid_id and b.company_id=p_company_id and m.user_id=(select auth.uid())) then raise exception 'Workspace unavailable' using errcode='42501'; end if;
 if p_action is null or p_action not in ('read','dismiss','snooze','unsnooze') or p_keys is null or cardinality(p_keys) not between 1 and 120 then raise exception 'Invalid activity action'; end if;
 -- Only exact keys the client actually saw can be acknowledged. A newer source
 -- event has a different key, so a stale request cannot consume that change.
 select array_agg(event_key) into valid_keys from app_private.workspace_activity_candidates(p_company_id) where bid_id=p_bid_id;
 foreach k in array p_keys loop
  if k is null or not coalesce(k=any(valid_keys),false) then continue; end if;
  insert into public.workspace_activity_state(user_id,company_id,bid_id,event_key,read_at,dismissed,snoozed_until)
  values((select auth.uid()),p_company_id,p_bid_id,k,case when p_action='read' then now() end,p_action='dismiss',case when p_action='snooze' then now()+interval '1 hour' end)
  on conflict(user_id,company_id,bid_id,event_key) do update set
   read_at=case when p_action='read' then now() else workspace_activity_state.read_at end,
   dismissed=workspace_activity_state.dismissed or p_action='dismiss',
   snoozed_until=case when p_action='snooze' then now()+interval '1 hour' when p_action='unsnooze' then null else workspace_activity_state.snoozed_until end;
 end loop;
end $$;
