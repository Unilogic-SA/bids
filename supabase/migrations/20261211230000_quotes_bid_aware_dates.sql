-- Quotes hardening, Slice 3 (#161): bid-aware dates.
-- 1. create_workspace_quote and revise_workspace_quote: a quote for a bid
--    (given, or the source quote's bid for a copy or a new revision) counts
--    Valid until from the bid's closing date when that is today or later in
--    South Africa, so the quote is still valid when the buyer evaluates it.
--    Otherwise from today, as before.
-- 2. The closing reminder carries draftQuote (the label of the bid's latest
--    quote) while that quote is a draft and no quote for the bid is sent or
--    accepted. The reminder's key is unchanged, so nothing shows as new.
--
-- Three re-created functions with the same signatures and grants. No data
-- changes: existing quotes keep their dates.

-- Same as 20261202180000_quotes_guard_rails.sql, plus the closing date.
create or replace function public.create_workspace_quote(p_company_id uuid, p_source uuid default null, p_bid uuid default null)
returns public.workspace_quotes
language plpgsql security invoker set search_path = '' as $$
declare profile public.workspace_quote_profiles; source public.workspace_quotes; bid public.workspace_bids;
  result public.workspace_quotes; n integer; v_subject text := ''; v_client text := ''; v_email text := '';
  v_address text := ''; v_reference text; v_title text; tender jsonb; v_closing date;
  today date := (now() at time zone 'Africa/Johannesburg')::date;
begin
  if not app_private.quote_workspace_member(p_company_id) then raise exception 'Quotes unavailable' using errcode = '42501'; end if;
  if p_source is not null then
    select * into source from public.workspace_quotes where company_id = p_company_id and id = p_source;
    if not found then raise exception 'Quote unavailable' using errcode = 'P0002'; end if;
  end if;
  if p_bid is not null then
    select * into bid from public.workspace_bids where company_id = p_company_id and id = p_bid;
    if not found then raise exception 'Bid unavailable' using errcode = 'P0002'; end if;
    -- The live tender row, when it is still there, has the description; the
    -- snapshot's "title" is often just the reference.
    select jsonb_build_object('tender_no', t.tender_no, 'bid_description', t.bid_description, 'title_snippet', t.title_snippet,
        'title', t.title, 'buyer_name', t.buyer_name, 'department', t.department, 'contact_email', t.contact_email,
        'address_line', t.address_line)
      into tender from public.tenders t where t.ocid = bid.tender_ocid;
    tender := coalesce(tender, '{}'::jsonb);
    v_reference := coalesce(nullif(btrim(bid.tender_snapshot->>'tender_no'), ''), nullif(btrim(tender->>'tender_no'), ''));
    v_title := coalesce(nullif(btrim(tender->>'bid_description'), ''), nullif(btrim(tender->>'title_snippet'), ''),
      nullif(btrim(tender->>'title'), ''), nullif(btrim(bid.tender_snapshot->>'title'), ''));
    if v_title is not null and v_reference is not null and lower(v_title) = lower(v_reference) then v_title := null; end if;
    v_subject := left(concat_ws(' – ', v_reference, regexp_replace(v_title, '\s+', ' ', 'g')), 500);
    v_client := left(coalesce(nullif(btrim(bid.tender_snapshot->>'buyer_name'), ''), nullif(btrim(tender->>'buyer_name'), ''),
      nullif(btrim(tender->>'department'), ''), ''), 200);
    v_email := left(coalesce(nullif(btrim(tender->>'contact_email'), ''), ''), 254);
    v_address := left(coalesce(nullif(btrim(tender->>'address_line'), ''), ''), 1000);
  end if;
  -- A quote for a bid stays valid from the bid's closing date, when the buyer
  -- evaluates it. The live tender has extensions; the snapshot is used only
  -- when the tender has left the catalog. A closed bid counts from today.
  if coalesce(bid.id, source.workspace_bid_id) is not null then
    select (case when t.ocid is not null then t.closing_at
        else (nullif(b.tender_snapshot->>'closing_at', ''))::timestamptz end
        at time zone 'Africa/Johannesburg')::date
      into v_closing
      from public.workspace_bids b left join public.tenders t on t.ocid = b.tender_ocid
      where b.company_id = p_company_id and b.id = coalesce(bid.id, source.workspace_bid_id);
  end if;
  n := app_private.claim_quote_number(p_company_id);
  select * into strict profile from public.workspace_quote_profiles where company_id = p_company_id;
  insert into public.workspace_quotes(company_id, number, issue_date, valid_until, subject, client_name, client_email,
    client_address, notes, vat_rate, lines, workspace_bid_id)
  values (p_company_id, n, today, greatest(today, coalesce(v_closing, today)) + profile.validity_days, coalesce(source.subject, v_subject),
    coalesce(source.client_name, v_client), coalesce(source.client_email, v_email), coalesce(source.client_address, v_address),
    coalesce(source.notes, profile.default_notes),
    case when source.id is not null then source.vat_rate when profile.vat_registered then profile.vat_rate end,
    coalesce(source.lines, '[]'::jsonb), coalesce(bid.id, source.workspace_bid_id))
  returning * into result;
  return result;
end;
$$;

-- Same as 20261202090000_quotes_phase_two.sql, plus the closing date.
create or replace function public.revise_workspace_quote(p_company_id uuid, p_source uuid) returns public.workspace_quotes
language plpgsql security invoker set search_path = '' as $$
declare source public.workspace_quotes; profile public.workspace_quote_profiles; result public.workspace_quotes;
  next_revision integer; v_closing date; today date := (now() at time zone 'Africa/Johannesburg')::date;
begin
  if not app_private.quote_workspace_member(p_company_id) then raise exception 'Quotes unavailable' using errcode = '42501'; end if;
  select * into source from public.workspace_quotes where company_id = p_company_id and id = p_source;
  if not found then raise exception 'Quote unavailable' using errcode = 'P0002'; end if;
  select * into profile from public.workspace_quote_profiles where company_id = p_company_id;
  select coalesce(max(revision), 0) + 1 into next_revision from public.workspace_quotes
    where company_id = p_company_id and number = source.number;
  if next_revision > 99 then raise exception 'Too many revisions' using errcode = '22023'; end if;
  if source.workspace_bid_id is not null then
    select (case when t.ocid is not null then t.closing_at
        else (nullif(b.tender_snapshot->>'closing_at', ''))::timestamptz end
        at time zone 'Africa/Johannesburg')::date
      into v_closing
      from public.workspace_bids b left join public.tenders t on t.ocid = b.tender_ocid
      where b.company_id = p_company_id and b.id = source.workspace_bid_id;
  end if;
  insert into public.workspace_quotes(company_id, number, revision, issue_date, valid_until, subject, client_name,
    client_email, client_address, notes, vat_rate, lines, workspace_bid_id)
  values (p_company_id, source.number, next_revision, today,
    case when source.valid_until is null then null
      else greatest(today, coalesce(v_closing, today)) + coalesce(profile.validity_days, 30) end,
    source.subject, source.client_name, source.client_email, source.client_address, source.notes, source.vat_rate,
    source.lines, source.workspace_bid_id)
  returning * into result;
  return result;
exception when unique_violation then
  raise exception 'Quote changed or unavailable' using errcode = 'PT409';
end;
$$;

-- Same as 20261211220000_todo_reminders.sql, plus draftQuote on the closing
-- reminder.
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
