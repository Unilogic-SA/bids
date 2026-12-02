-- Quotes guard-rails.
--
-- 1. A quote that is sent, accepted or declined is locked: only its status and
--    bid link can change. Moving it back to draft unlocks it; a revision is
--    the way to change what the client already has.
-- 2. A quote started from a bid takes the tender's description (not its
--    reference twice), and the buyer's contact email and address.
--
-- Two re-created functions with the same signatures and grants. No data
-- changes; existing quotes keep their content.

create or replace function app_private.guard_workspace_quote() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare cost numeric := 0; subtotal numeric := 0;
begin
  if not app_private.valid_quote_lines(new.lines) then raise exception 'Invalid quote lines' using errcode = '22023'; end if;
  if new.workspace_bid_id is not null and (tg_op = 'INSERT' or new.workspace_bid_id is distinct from old.workspace_bid_id)
    and not exists (select 1 from public.workspace_bids b where b.id = new.workspace_bid_id and b.company_id = new.company_id) then
    raise exception 'Bid unavailable' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' then
    if new.id <> old.id or new.company_id <> old.company_id or new.number <> old.number
      or new.revision <> old.revision or new.created_at <> old.created_at then
      raise exception 'Quote identity is immutable';
    end if;
    if (new.status, new.issue_date, new.valid_until, new.subject, new.client_name, new.client_email, new.client_address,
        new.notes, new.vat_rate, new.lines, new.workspace_bid_id)
      is not distinct from (old.status, old.issue_date, old.valid_until, old.subject, old.client_name, old.client_email,
        old.client_address, old.notes, old.vat_rate, old.lines, old.workspace_bid_id) then
      return old;
    end if;
    -- Locked once it left draft, unless this same save moves it back to draft.
    if old.status <> 'draft' and new.status <> 'draft'
      and (new.issue_date, new.valid_until, new.subject, new.client_name, new.client_email, new.client_address,
        new.notes, new.vat_rate, new.lines)
      is distinct from (old.issue_date, old.valid_until, old.subject, old.client_name, old.client_email,
        old.client_address, old.notes, old.vat_rate, old.lines) then
      raise exception 'Quote is locked' using errcode = '22023';
    end if;
    new.version := old.version + 1;
    new.updated_at := now();
    new.sent_at := case when new.status = 'draft' then null when old.sent_at is not null then old.sent_at
      when new.status <> 'draft' then now() end;
  else
    new.version := 1;
    new.sent_at := case when new.status = 'draft' then null else now() end;
  end if;
  select coalesce(sum(round((x->>'quantity')::numeric * (x->>'unit_cost_cents')::numeric)), 0),
         coalesce(sum(round((x->>'quantity')::numeric * (x->>'unit_price_cents')::numeric)), 0)
    into cost, subtotal from jsonb_array_elements(new.lines) x;
  new.cost_cents := cost;
  new.subtotal_cents := subtotal;
  new.vat_cents := case when new.vat_rate is null then 0 else round(subtotal * new.vat_rate / 100) end;
  new.total_cents := new.subtotal_cents + new.vat_cents;
  return new;
end;
$$;

create or replace function public.create_workspace_quote(p_company_id uuid, p_source uuid default null, p_bid uuid default null)
returns public.workspace_quotes
language plpgsql security invoker set search_path = '' as $$
declare profile public.workspace_quote_profiles; source public.workspace_quotes; bid public.workspace_bids;
  result public.workspace_quotes; n integer; v_subject text := ''; v_client text := ''; v_email text := '';
  v_address text := ''; v_reference text; v_title text; tender jsonb;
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
  n := app_private.claim_quote_number(p_company_id);
  select * into strict profile from public.workspace_quote_profiles where company_id = p_company_id;
  insert into public.workspace_quotes(company_id, number, issue_date, valid_until, subject, client_name, client_email,
    client_address, notes, vat_rate, lines, workspace_bid_id)
  values (p_company_id, n, today, today + profile.validity_days, coalesce(source.subject, v_subject),
    coalesce(source.client_name, v_client), coalesce(source.client_email, v_email), coalesce(source.client_address, v_address),
    coalesce(source.notes, profile.default_notes),
    case when source.id is not null then source.vat_rate when profile.vat_registered then profile.vat_rate end,
    coalesce(source.lines, '[]'::jsonb), coalesce(bid.id, source.workspace_bid_id))
  returning * into result;
  return result;
end;
$$;
revoke all on function public.create_workspace_quote(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.create_workspace_quote(uuid, uuid, uuid) to authenticated;
