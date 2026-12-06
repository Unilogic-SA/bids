-- Notifications rethink.
-- * Preferences become per category: closing-date changes and cancellations are
--   separate, closing reminders gain a lead time, and compulsory briefings get
--   their own reminder. Existing opt-outs are preserved.
-- * A deadline change resolves once anyone in the workspace acknowledges the new
--   date on the bid, so the bell and the bid panel never disagree.
-- * A briefing reminder resolves once its checklist item is ticked.
-- * The bell reads a cheap unread count instead of the full list, and "Mark all
--   as read" only consumes what the reader had already been shown.

alter table public.workspace_activity_preferences
  add column cancellations boolean not null default true,
  add column briefings boolean not null default true,
  add column lead_hours integer not null default 24 check (lead_hours in (24, 72, 168));
-- One switch used to cover both kinds of change; keep anyone who turned it off quiet.
update public.workspace_activity_preferences set cancellations = changes;
comment on column public.workspace_activity_preferences.changes is 'Closing date changes';
comment on column public.workspace_activity_preferences.reminders is 'Closing deadline reminders';
comment on column public.workspace_activity_preferences.lead_hours is 'How far ahead closing and briefing reminders appear';
grant update(cancellations, briefings, lead_hours) on public.workspace_activity_preferences to authenticated;

create or replace function app_private.workspace_activity_candidates(p_company_id uuid)
returns table(bid_id uuid,event_key text,kind text,payload jsonb,priority integer,detected_at timestamptz,title text,reference text,unread boolean,snoozed_until timestamptz)
language sql stable security invoker set search_path='' as $$
 with scope as (
  select b.id,b.company_id,b.stage,b.created_at,b.checklist,b.acknowledged_closing_at,t.closing_at,t.status,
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
  -- until it happens or the team ticks it off the checklist.
  select s.id,'briefing:'||extract(epoch from s.briefing_datetime)::text,'briefing',
   jsonb_build_object('briefingAt',s.briefing_datetime),2,
   greatest(s.briefing_datetime-s.lead,s.created_at),s.title,s.reference
  from scope s where s.briefings and s.compulsory_briefing and s.stage in ('reviewing','preparing')
   and s.briefing_datetime>now() and s.briefing_datetime<=now()+s.lead and not s.ended
   and not exists(select 1 from jsonb_array_elements(s.checklist) x
    where x->>'kind'='compulsory_briefing' and (x->>'completed')::boolean)
 )
 select c.id,c.event_key,c.kind,c.payload,c.priority,c.detected_at,c.title,c.reference,
  r.read_at is null as unread,r.snoozed_until
 from candidates c left join public.workspace_activity_state r on r.company_id=p_company_id
  and r.user_id=(select auth.uid()) and r.bid_id=c.id and r.event_key=c.event_key
 where not coalesce(r.dismissed,false);
$$;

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
   'leadHours',coalesce(prefs.lead_hours,24))
 ) into result;
 return result;
end $$;

-- The bell only needs a number; this skips building and shipping the list.
create function public.count_workspace_activity(p_company_id uuid) returns integer
language plpgsql stable security invoker set search_path='' as $$
begin
 if not app_private.workspace_customer_verified() or not exists(select 1 from public.company_memberships where company_id=p_company_id and user_id=(select auth.uid())) then
  raise exception 'Workspace unavailable' using errcode='42501';
 end if;
 return (select count(distinct bid_id)::integer from app_private.workspace_activity_candidates(p_company_id)
  where unread and (snoozed_until is null or snoozed_until<=now()));
end $$;
revoke all on function public.count_workspace_activity(uuid) from public,anon;
grant execute on function public.count_workspace_activity(uuid) to authenticated;

-- Marks everything the reader had been shown (detected at or before p_seen_at)
-- as read. Anything that arrived after that stays unread.
create function public.read_all_workspace_activity(p_company_id uuid,p_seen_at timestamptz) returns void
language plpgsql security invoker set search_path='' as $$
begin
 if not app_private.workspace_customer_verified() or not exists(select 1 from public.company_memberships where company_id=p_company_id and user_id=(select auth.uid())) then
  raise exception 'Workspace unavailable' using errcode='42501';
 end if;
 if p_seen_at is null or p_seen_at>now() then raise exception 'Invalid activity action'; end if;
 insert into public.workspace_activity_state(user_id,company_id,bid_id,event_key,read_at)
 select (select auth.uid()),p_company_id,c.bid_id,c.event_key,now()
 from app_private.workspace_activity_candidates(p_company_id) c
 where c.unread and c.detected_at<=p_seen_at and (c.snoozed_until is null or c.snoozed_until<=now())
 on conflict(user_id,company_id,bid_id,event_key) do update set read_at=now();
end $$;
revoke all on function public.read_all_workspace_activity(uuid,timestamptz) from public,anon;
grant execute on function public.read_all_workspace_activity(uuid,timestamptz) to authenticated;

drop function public.set_workspace_activity_preferences(uuid,boolean,boolean);
create function public.set_workspace_activity_preferences(p_company_id uuid,p_changes boolean,p_cancellations boolean,p_reminders boolean,p_briefings boolean,p_lead_hours integer) returns void
language plpgsql security invoker set search_path='' as $$
begin
 if p_changes is null or p_cancellations is null or p_reminders is null or p_briefings is null or p_lead_hours is null or p_lead_hours not in (24,72,168) then
  raise exception 'Invalid preferences';
 end if;
 if not app_private.workspace_customer_verified() or not exists(select 1 from public.company_memberships where company_id=p_company_id and user_id=(select auth.uid())) then raise exception 'Workspace unavailable' using errcode='42501'; end if;
 insert into public.workspace_activity_preferences(user_id,company_id,changes,cancellations,reminders,briefings,lead_hours)
 values((select auth.uid()),p_company_id,p_changes,p_cancellations,p_reminders,p_briefings,p_lead_hours)
 on conflict(user_id,company_id) do update set changes=excluded.changes,cancellations=excluded.cancellations,
  reminders=excluded.reminders,briefings=excluded.briefings,lead_hours=excluded.lead_hours;
end $$;
revoke all on function public.set_workspace_activity_preferences(uuid,boolean,boolean,boolean,boolean,integer) from public,anon;
grant execute on function public.set_workspace_activity_preferences(uuid,boolean,boolean,boolean,boolean,integer) to authenticated;
