-- Quotes, phases 2 and 3: link quotes to bids, revisions of a quote, saved
-- clients, no-op saves, and Quotes on for every workspace.
--
-- Additive apart from three re-created functions (create/update/list quotes,
-- same grants) and the unique key on (company_id, number), which widens to
-- (company_id, number, revision).

-- 1. Quotes on for every workspace. The flag stays as a per-workspace kill
--    switch that RLS still enforces.
alter table public.companies alter column quotes_enabled set default true;
update public.companies set quotes_enabled = true where not quotes_enabled;

-- 2. Optional link to a bid in the same workspace, and revisions.
alter table public.workspace_quotes
  add column workspace_bid_id uuid references public.workspace_bids(id) on delete set null,
  add column revision integer not null default 1 check (revision between 1 and 99);
alter table public.workspace_quotes drop constraint workspace_quotes_company_id_number_key;
alter table public.workspace_quotes add constraint workspace_quotes_company_number_revision_key unique (company_id, number, revision);
create index workspace_quotes_bid on public.workspace_quotes(workspace_bid_id) where workspace_bid_id is not null;
grant insert (workspace_bid_id, revision) on public.workspace_quotes to authenticated;
grant update (workspace_bid_id) on public.workspace_quotes to authenticated;

-- Identity is immutable, a bid link must stay inside the workspace, a save that
-- changes nothing is a no-op (no version bump), and totals follow the lines.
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

-- Create a quote: blank, copied from another quote (p_source), or started
-- from a bid (p_bid: client and subject come from the tender).
drop function public.create_workspace_quote(uuid, uuid);
create function public.create_workspace_quote(p_company_id uuid, p_source uuid default null, p_bid uuid default null)
returns public.workspace_quotes
language plpgsql security invoker set search_path = '' as $$
declare profile public.workspace_quote_profiles; source public.workspace_quotes; bid public.workspace_bids;
  result public.workspace_quotes; n integer; v_subject text := ''; v_client text := '';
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
    v_client := left(coalesce(nullif(btrim(bid.tender_snapshot->>'buyer_name'), ''), ''), 200);
    v_subject := left(concat_ws(' – ', nullif(btrim(bid.tender_snapshot->>'tender_no'), ''),
      nullif(btrim(bid.tender_snapshot->>'title'), '')), 500);
  end if;
  n := app_private.claim_quote_number(p_company_id);
  select * into strict profile from public.workspace_quote_profiles where company_id = p_company_id;
  insert into public.workspace_quotes(company_id, number, issue_date, valid_until, subject, client_name, client_email,
    client_address, notes, vat_rate, lines, workspace_bid_id)
  values (p_company_id, n, today, today + profile.validity_days, coalesce(source.subject, v_subject),
    coalesce(source.client_name, v_client), coalesce(source.client_email, ''), coalesce(source.client_address, ''),
    coalesce(source.notes, profile.default_notes),
    case when source.id is not null then source.vat_rate when profile.vat_registered then profile.vat_rate end,
    coalesce(source.lines, '[]'::jsonb), coalesce(bid.id, source.workspace_bid_id))
  returning * into result;
  return result;
end;
$$;
revoke all on function public.create_workspace_quote(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.create_workspace_quote(uuid, uuid, uuid) to authenticated;

-- A new revision keeps the number, copies everything, and starts as a draft
-- dated today. Earlier revisions stay as they were sent.
create function public.revise_workspace_quote(p_company_id uuid, p_source uuid) returns public.workspace_quotes
language plpgsql security invoker set search_path = '' as $$
declare source public.workspace_quotes; profile public.workspace_quote_profiles; result public.workspace_quotes;
  next_revision integer; today date := (now() at time zone 'Africa/Johannesburg')::date;
begin
  if not app_private.quote_workspace_member(p_company_id) then raise exception 'Quotes unavailable' using errcode = '42501'; end if;
  select * into source from public.workspace_quotes where company_id = p_company_id and id = p_source;
  if not found then raise exception 'Quote unavailable' using errcode = 'P0002'; end if;
  select * into profile from public.workspace_quote_profiles where company_id = p_company_id;
  select coalesce(max(revision), 0) + 1 into next_revision from public.workspace_quotes
    where company_id = p_company_id and number = source.number;
  if next_revision > 99 then raise exception 'Too many revisions' using errcode = '22023'; end if;
  insert into public.workspace_quotes(company_id, number, revision, issue_date, valid_until, subject, client_name,
    client_email, client_address, notes, vat_rate, lines, workspace_bid_id)
  values (p_company_id, source.number, next_revision, today,
    case when source.valid_until is null then null else today + coalesce(profile.validity_days, 30) end,
    source.subject, source.client_name, source.client_email, source.client_address, source.notes, source.vat_rate,
    source.lines, source.workspace_bid_id)
  returning * into result;
  return result;
exception when unique_violation then
  raise exception 'Quote changed or unavailable' using errcode = 'PT409';
end;
$$;
revoke all on function public.revise_workspace_quote(uuid, uuid) from public, anon, authenticated;
grant execute on function public.revise_workspace_quote(uuid, uuid) to authenticated;

create or replace function public.update_workspace_quote(p_company_id uuid, p_id uuid, p_version integer, p_patch jsonb) returns public.workspace_quotes
language plpgsql security invoker set search_path = '' as $$
declare result public.workspace_quotes;
begin
  if jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb
    or p_patch - array['status','issue_date','valid_until','subject','client_name','client_email','client_address','notes','vat_rate','lines','workspace_bid_id'] <> '{}'::jsonb then
    raise exception 'Invalid update' using errcode = '22023';
  end if;
  update public.workspace_quotes q set
    status = case when p_patch ? 'status' then p_patch->>'status' else q.status end,
    issue_date = case when p_patch ? 'issue_date' then (p_patch->>'issue_date')::date else q.issue_date end,
    valid_until = case when p_patch ? 'valid_until' then (p_patch->>'valid_until')::date else q.valid_until end,
    subject = case when p_patch ? 'subject' then coalesce(p_patch->>'subject', '') else q.subject end,
    client_name = case when p_patch ? 'client_name' then coalesce(p_patch->>'client_name', '') else q.client_name end,
    client_email = case when p_patch ? 'client_email' then coalesce(p_patch->>'client_email', '') else q.client_email end,
    client_address = case when p_patch ? 'client_address' then coalesce(p_patch->>'client_address', '') else q.client_address end,
    notes = case when p_patch ? 'notes' then coalesce(p_patch->>'notes', '') else q.notes end,
    vat_rate = case when p_patch ? 'vat_rate' then (p_patch->>'vat_rate')::numeric else q.vat_rate end,
    lines = case when p_patch ? 'lines' then p_patch->'lines' else q.lines end,
    workspace_bid_id = case when p_patch ? 'workspace_bid_id' then (p_patch->>'workspace_bid_id')::uuid else q.workspace_bid_id end
  where q.company_id = p_company_id and q.id = p_id and q.version = p_version returning q.* into result;
  -- PT409, never 40001: PostgREST retries 40001 without limit (1 Dec 2026 outage).
  if not found then raise exception 'Quote changed or unavailable' using errcode = 'PT409'; end if;
  return result;
end;
$$;

-- The list shows the latest revision of each number.
create or replace function public.list_workspace_quotes(p_company_id uuid, p_q text default '', p_status text default 'all', p_page integer default 1) returns jsonb
language sql stable security invoker set search_path = '' as $$
with latest as (
  select distinct on (q.number) q.* from public.workspace_quotes q
  where q.company_id = p_company_id order by q.number, q.revision desc
), filtered as (
  select q.id, q.number, q.revision, q.status, q.issue_date, q.valid_until, q.subject, q.client_name, q.cost_cents,
    q.subtotal_cents, q.total_cents, q.version, q.updated_at, q.workspace_bid_id
  from latest q
  where (p_status = 'all' or q.status = p_status)
    and (coalesce(p_q, '') = '' or concat_ws(' ', q.number::text, q.subject, q.client_name)
      ilike '%' || replace(replace(replace(left(p_q, 200), '\', '\\'), '%', '\%'), '_', '\_') || '%')
)
select jsonb_build_object(
  'items', coalesce((select jsonb_agg(to_jsonb(p) order by p.number desc) from (
    select * from filtered order by number desc offset (greatest(1, least(p_page, 2000)) - 1) * 50 limit 50) p), '[]'::jsonb),
  'total', (select count(*) from filtered));
$$;

-- 3. Saved clients: an address book per workspace, shared by its members.
create table public.workspace_quote_clients (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 200 and name = btrim(name)),
  email text not null default '' check (char_length(email) <= 254),
  address text not null default '' check (char_length(address) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index workspace_quote_clients_name on public.workspace_quote_clients(company_id, lower(name));
alter table public.workspace_quote_clients enable row level security;
revoke all on public.workspace_quote_clients from public, anon, authenticated;
grant select, delete on public.workspace_quote_clients to authenticated;
grant all on public.workspace_quote_clients to service_role;
create policy quote_client_member_select on public.workspace_quote_clients for select to authenticated
  using ((select app_private.quote_workspace_member(company_id)));
create policy quote_client_member_insert on public.workspace_quote_clients for insert to authenticated
  with check ((select app_private.quote_workspace_member(company_id)));
create policy quote_client_member_update on public.workspace_quote_clients for update to authenticated
  using ((select app_private.quote_workspace_member(company_id))) with check ((select app_private.quote_workspace_member(company_id)));
create policy quote_client_member_delete on public.workspace_quote_clients for delete to authenticated
  using ((select app_private.quote_workspace_member(company_id)));

-- Save by name: a second save of the same name (any case) updates it.
create function public.save_workspace_quote_client(p_company_id uuid, p_name text, p_email text, p_address text)
returns public.workspace_quote_clients
language plpgsql security invoker set search_path = '' as $$
declare result public.workspace_quote_clients;
begin
  if not app_private.quote_workspace_member(p_company_id) then raise exception 'Quotes unavailable' using errcode = '42501'; end if;
  if (select count(*) from public.workspace_quote_clients where company_id = p_company_id) >= 1000
    and not exists (select 1 from public.workspace_quote_clients where company_id = p_company_id and lower(name) = lower(btrim(p_name))) then
    raise exception 'Client limit reached' using errcode = '22023';
  end if;
  insert into public.workspace_quote_clients as c(company_id, name, email, address)
  values (p_company_id, btrim(p_name), coalesce(btrim(p_email), ''), coalesce(p_address, ''))
  on conflict (company_id, lower(name)) do update set
    name = excluded.name, email = excluded.email, address = excluded.address, updated_at = now()
  returning c.* into result;
  return result;
end;
$$;
grant insert (company_id, name, email, address) on public.workspace_quote_clients to authenticated;
grant update (name, email, address, updated_at) on public.workspace_quote_clients to authenticated;
revoke all on function public.save_workspace_quote_client(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.save_workspace_quote_client(uuid, text, text, text) to authenticated;
