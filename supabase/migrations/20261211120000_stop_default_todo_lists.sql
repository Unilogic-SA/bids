-- Workspace hardening, slice 1 (#141): stop default to-do lists.
-- * Moving a bid to Preparing no longer seeds six generic items or an
--   "Attend compulsory briefing" item. Each team writes its own list.
-- * Attending a compulsory briefing becomes its own field on the bid,
--   briefing_attended_at, instead of a checklist item.
-- * Existing checklists, including items seeded before, are left exactly as they
--   are. Ticked briefing items are copied into briefing_attended_at, and unticked
--   ones still count when someone ticks them later (fallback below).

alter table public.workspace_bids add column briefing_attended_at timestamptz;
comment on column public.workspace_bids.briefing_attended_at is 'When the team marked the compulsory briefing as attended; null when not attended';
grant update (briefing_attended_at) on public.workspace_bids to authenticated;

-- Same trigger as 20261012112923_bid_workspace.sql without the seeding block.
-- checklist_initialized keeps its meaning: the bid has reached preparation or
-- has had items, so it counts as work in progress.
create or replace function app_private.guard_workspace_bid() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare t public.tenders%rowtype;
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
  return new;
end;
$$;
revoke all on function app_private.guard_workspace_bid() from public, anon, authenticated;

-- Backfill without touching version or updated_at, so open editors don't see a
-- conflict and lists keep their order.
alter table public.workspace_bids disable trigger workspace_bid_guard;
update public.workspace_bids b set briefing_attended_at = b.updated_at
where b.briefing_attended_at is null and exists (select 1 from jsonb_array_elements(b.checklist) x
  where x->>'kind' = 'compulsory_briefing' and (x->>'completed')::boolean);
alter table public.workspace_bids enable trigger workspace_bid_guard;

-- The view expanded b.* when it was created, so the new column is added at the end.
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
  b.briefing_attended_at
from public.workspace_bids b left join public.tenders t on t.ocid=b.tender_ocid;
revoke all on public.workspace_bid_entries from public,anon,authenticated;
grant select on public.workspace_bid_entries to authenticated;

-- Same as 20261015124223_shared_workspaces.sql (with the PT409 conflict code from
-- 20261201170000_stop_conflict_retry_loop.sql) plus briefing_attended_at.
create or replace function public.update_workspace_bid(p_company_id uuid,p_id uuid, p_version integer, p_patch jsonb) returns public.workspace_bids
language plpgsql security invoker set search_path = '' as $$
declare result public.workspace_bids; changed_deadline timestamptz;
begin
  if jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb or p_patch - array['stage','outcome','notes','next_action','next_action_due_at','checklist','submitted_at','submission_reference','archive','acknowledge_deadline','briefing_attended_at'] <> '{}'::jsonb then raise exception 'Invalid update'; end if;
  if p_patch ? 'acknowledge_deadline' then
    select t.closing_at into changed_deadline from public.workspace_bids b join public.tenders t on t.ocid=b.tender_ocid where b.company_id=p_company_id and b.id=p_id;
    if not found then raise exception 'Tender unavailable' using errcode='P0002'; end if;
  end if;
  update public.workspace_bids b set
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

-- Same as 20261206090000_notification_preferences.sql except the briefing
-- reminder: it resolves once briefing_attended_at is set, or (for bids that still
-- have one) once the old checklist item is ticked.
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
   and not exists(select 1 from jsonb_array_elements(s.checklist) x
    where x->>'kind'='compulsory_briefing' and (x->>'completed')::boolean)
 )
 select c.id,c.event_key,c.kind,c.payload,c.priority,c.detected_at,c.title,c.reference,
  r.read_at is null as unread,r.snoozed_until
 from candidates c left join public.workspace_activity_state r on r.company_id=p_company_id
  and r.user_id=(select auth.uid()) and r.bid_id=c.id and r.event_key=c.event_key
 where not coalesce(r.dismissed,false);
$$;
