-- Compulsory briefing reminders also cover bids in Ready (redo of #131 on top
-- of today's work). Settings promise reminders for bids in Reviewing,
-- Preparing or Ready, and a bid can reach Ready before anyone attends the
-- compulsory briefing. Missing it disqualifies the bid.
-- Same as the function now on production, which is the one in
-- 20261211230000_quotes_bid_aware_dates.sql (#189: 20261211221500_todo_reminders.sql
-- plus the draft quote on the closing reminder), with 'ready' added to the
-- briefing stages. Nothing else changes. It needs only tables already on main,
-- so it works whichever of #189 and this lands first.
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
