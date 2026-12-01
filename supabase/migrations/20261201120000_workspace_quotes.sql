-- Workspace quotes: a quote profile per workspace (From details, numbering,
-- markup tiers, VAT) and quotes whose lines keep both the supplier cost and the
-- customer price. Additive only: no existing table, row or policy changes.
--
-- Quotes are off for every workspace until a trusted operator sets
-- companies.quotes_enabled. RLS enforces that flag at the data boundary, so the
-- application gate is a convenience, not the control.
--
-- Money is integer cents. Quantities allow two decimals. Totals are recomputed
-- by the database from the lines on every write, so stored totals always match.

alter table public.companies add column quotes_enabled boolean not null default false;
grant select (quotes_enabled) on public.companies to authenticated;

-- Live membership of a quotes-enabled workspace (invoker: reads only rows the
-- caller can already see through the membership and company policies).
create function app_private.quote_workspace_member(p_company_id uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select app_private.workspace_customer_verified() and exists (
    select 1 from public.company_memberships m join public.companies c on c.id = m.company_id
    where m.company_id = p_company_id and m.user_id = (select auth.uid()) and c.quotes_enabled);
$$;
create function app_private.quote_workspace_owner(p_company_id uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select app_private.workspace_customer_verified() and exists (
    select 1 from public.company_memberships m join public.companies c on c.id = m.company_id
    where m.company_id = p_company_id and m.user_id = (select auth.uid()) and m.role = 'owner'
      and c.owner_user_id = (select auth.uid()) and c.quotes_enabled);
$$;
revoke all on function app_private.quote_workspace_member(uuid) from public, anon, authenticated;
revoke all on function app_private.quote_workspace_owner(uuid) from public, anon, authenticated;
grant execute on function app_private.quote_workspace_member(uuid) to authenticated;
grant execute on function app_private.quote_workspace_owner(uuid) to authenticated;

-- Markup tiers: ascending exclusive upper bounds in cents, the last one open.
create function app_private.valid_markup_tiers(tiers jsonb) returns boolean
language plpgsql immutable security invoker set search_path = '' as $$
declare item jsonb; previous numeric := 0; position integer := 0; total integer;
begin
  if jsonb_typeof(tiers) <> 'array' then return false; end if;
  total := jsonb_array_length(tiers);
  if total not between 1 and 8 then return false; end if;
  for item in select value from jsonb_array_elements(tiers) loop
    position := position + 1;
    if jsonb_typeof(item) <> 'object' or item - array['up_to','percent'] <> '{}'::jsonb
      or jsonb_typeof(item->'percent') is distinct from 'number'
      or (item->>'percent')::numeric not between 0 and 1000 then return false; end if;
    if position = total then
      if jsonb_typeof(item->'up_to') is distinct from 'null' then return false; end if;
    else
      if jsonb_typeof(item->'up_to') is distinct from 'number' or (item->>'up_to')::numeric <> trunc((item->>'up_to')::numeric)
        or (item->>'up_to')::numeric <= previous or (item->>'up_to')::numeric > 100000000000 then return false; end if;
      previous := (item->>'up_to')::numeric;
    end if;
  end loop;
  return true;
end;
$$;

-- Quote lines: at most 100, each with a supplier cost and a customer price.
create function app_private.valid_quote_lines(lines jsonb) returns boolean
language plpgsql immutable security invoker set search_path = '' as $$
begin
  if jsonb_typeof(lines) <> 'array' or jsonb_array_length(lines) > 100 then return false; end if;
  if exists (select 1 from jsonb_array_elements(lines) x where
    jsonb_typeof(x) <> 'object'
    or x - array['id','item','description','quantity','unit_cost_cents','unit_price_cents','markup_percent','pricing','supplier'] <> '{}'::jsonb
    or jsonb_typeof(x->'id') is distinct from 'string'
    or (x->>'id') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    or jsonb_typeof(x->'item') is distinct from 'string' or char_length(x->>'item') > 300
    or jsonb_typeof(x->'description') is distinct from 'string' or char_length(x->>'description') > 2000
    or (x ? 'supplier' and (jsonb_typeof(x->'supplier') is distinct from 'string' or char_length(x->>'supplier') > 200))
    or jsonb_typeof(x->'quantity') is distinct from 'number'
    or (x->>'quantity')::numeric <= 0 or (x->>'quantity')::numeric > 1000000
    or (x->>'quantity')::numeric * 100 <> trunc((x->>'quantity')::numeric * 100)
    or jsonb_typeof(x->'unit_cost_cents') is distinct from 'number'
    or (x->>'unit_cost_cents')::numeric <> trunc((x->>'unit_cost_cents')::numeric)
    or (x->>'unit_cost_cents')::numeric not between 0 and 100000000000
    or jsonb_typeof(x->'unit_price_cents') is distinct from 'number'
    or (x->>'unit_price_cents')::numeric <> trunc((x->>'unit_price_cents')::numeric)
    or (x->>'unit_price_cents')::numeric not between 0 and 100000000000
    or (jsonb_typeof(x->'markup_percent') not in ('number','null'))
    or (jsonb_typeof(x->'markup_percent') = 'number' and (x->>'markup_percent')::numeric not between -100 and 100000)
    or (x->>'pricing') is null or (x->>'pricing') not in ('tier','markup','price')) then return false; end if;
  return (select count(*) = count(distinct (x->>'id')::uuid) from jsonb_array_elements(lines) x);
end;
$$;
revoke all on function app_private.valid_markup_tiers(jsonb) from public, anon, authenticated;
revoke all on function app_private.valid_quote_lines(jsonb) from public, anon, authenticated;
grant execute on function app_private.valid_markup_tiers(jsonb) to authenticated, service_role;
grant execute on function app_private.valid_quote_lines(jsonb) to authenticated, service_role;

create table public.workspace_quote_profiles (
  company_id uuid primary key references public.companies(id) on delete cascade,
  business_name text not null default '' check (char_length(business_name) <= 200),
  registration_number text not null default '' check (char_length(registration_number) <= 100),
  vat_number text not null default '' check (char_length(vat_number) <= 50),
  email text not null default '' check (char_length(email) <= 254),
  phone text not null default '' check (char_length(phone) <= 50),
  address text not null default '' check (char_length(address) <= 1000),
  logo_data_url text check (logo_data_url is null or (char_length(logo_data_url) <= 300000
    and logo_data_url ~ '^data:image/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$')),
  next_number integer not null default 1 check (next_number between 1 and 999999999),
  validity_days integer not null default 30 check (validity_days between 0 and 365),
  vat_registered boolean not null default false,
  vat_rate numeric(5,2) not null default 15 check (vat_rate between 0 and 100),
  markup_tiers jsonb not null default '[{"up_to":1000000,"percent":25},{"up_to":5000000,"percent":20},{"up_to":25000000,"percent":15},{"up_to":null,"percent":12}]'::jsonb
    check (app_private.valid_markup_tiers(markup_tiers)),
  tier_floor boolean not null default true,
  round_to_rand boolean not null default true,
  low_margin_percent numeric(5,2) not null default 10 check (low_margin_percent between 0 and 100),
  payment_details text not null default '' check (char_length(payment_details) <= 1000),
  default_notes text not null default '' check (char_length(default_notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.workspace_quote_profiles enable row level security;
revoke all on public.workspace_quote_profiles from public, anon, authenticated;
grant select on public.workspace_quote_profiles to authenticated;
grant insert (company_id, business_name, registration_number, vat_number, email, phone, address, logo_data_url, next_number,
  validity_days, vat_registered, vat_rate, markup_tiers, tier_floor, round_to_rand, low_margin_percent, payment_details, default_notes)
  on public.workspace_quote_profiles to authenticated;
grant update (business_name, registration_number, vat_number, email, phone, address, logo_data_url, next_number,
  validity_days, vat_registered, vat_rate, markup_tiers, tier_floor, round_to_rand, low_margin_percent, payment_details, default_notes, updated_at)
  on public.workspace_quote_profiles to authenticated;
grant all on public.workspace_quote_profiles to service_role;
create policy quote_profile_member_read on public.workspace_quote_profiles for select to authenticated
  using ((select app_private.quote_workspace_member(company_id)));
create policy quote_profile_owner_insert on public.workspace_quote_profiles for insert to authenticated
  with check ((select app_private.quote_workspace_owner(company_id)));
create policy quote_profile_owner_update on public.workspace_quote_profiles for update to authenticated
  using ((select app_private.quote_workspace_owner(company_id))) with check ((select app_private.quote_workspace_owner(company_id)));

create table public.workspace_quotes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  number integer not null check (number between 1 and 999999999),
  status text not null default 'draft' check (status in ('draft','sent','accepted','declined')),
  issue_date date not null default ((now() at time zone 'Africa/Johannesburg')::date),
  valid_until date,
  subject text not null default '' check (char_length(subject) <= 500),
  client_name text not null default '' check (char_length(client_name) <= 200),
  client_email text not null default '' check (char_length(client_email) <= 254),
  client_address text not null default '' check (char_length(client_address) <= 1000),
  notes text not null default '' check (char_length(notes) <= 2000),
  vat_rate numeric(5,2) check (vat_rate is null or vat_rate between 0 and 100),
  lines jsonb not null default '[]'::jsonb check (app_private.valid_quote_lines(lines) and pg_column_size(lines) <= 262144),
  cost_cents bigint not null default 0,
  subtotal_cents bigint not null default 0,
  vat_cents bigint not null default 0,
  total_cents bigint not null default 0,
  sent_at timestamptz,
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, number),
  check (valid_until is null or valid_until >= issue_date)
);
alter table public.workspace_quotes enable row level security;
revoke all on public.workspace_quotes from public, anon, authenticated;
grant select, delete on public.workspace_quotes to authenticated;
grant insert (company_id, number, issue_date, valid_until, subject, client_name, client_email, client_address, notes, vat_rate, lines)
  on public.workspace_quotes to authenticated;
grant update (status, issue_date, valid_until, subject, client_name, client_email, client_address, notes, vat_rate, lines)
  on public.workspace_quotes to authenticated;
grant all on public.workspace_quotes to service_role;
create policy quote_member_select on public.workspace_quotes for select to authenticated
  using ((select app_private.quote_workspace_member(company_id)));
create policy quote_member_insert on public.workspace_quotes for insert to authenticated
  with check ((select app_private.quote_workspace_member(company_id)));
create policy quote_member_update on public.workspace_quotes for update to authenticated
  using ((select app_private.quote_workspace_member(company_id))) with check ((select app_private.quote_workspace_member(company_id)));
create policy quote_member_delete on public.workspace_quotes for delete to authenticated
  using ((select app_private.quote_workspace_member(company_id)));

-- Identity is immutable, every write bumps the version, totals follow the lines.
create function app_private.guard_workspace_quote() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare cost numeric := 0; subtotal numeric := 0;
begin
  if not app_private.valid_quote_lines(new.lines) then raise exception 'Invalid quote lines' using errcode = '22023'; end if;
  if tg_op = 'UPDATE' then
    if new.id <> old.id or new.company_id <> old.company_id or new.number <> old.number or new.created_at <> old.created_at then
      raise exception 'Quote identity is immutable';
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
revoke all on function app_private.guard_workspace_quote() from public, anon, authenticated;
create trigger workspace_quote_guard before insert or update on public.workspace_quotes
  for each row execute function app_private.guard_workspace_quote();

-- The only elevation: numbering must advance the profile counter for members
-- who cannot edit the profile. It checks live membership, locks the profile
-- row so concurrent creates never share a number, and skips numbers in use.
create function app_private.claim_quote_number(p_company_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not app_private.quote_workspace_member(p_company_id) then raise exception 'Quotes unavailable' using errcode = '42501'; end if;
  insert into public.workspace_quote_profiles(company_id) values (p_company_id) on conflict (company_id) do nothing;
  select next_number into strict n from public.workspace_quote_profiles where company_id = p_company_id for update;
  while exists (select 1 from public.workspace_quotes q where q.company_id = p_company_id and q.number = n) loop
    n := n + 1;
  end loop;
  update public.workspace_quote_profiles set next_number = n + 1 where company_id = p_company_id;
  return n;
end;
$$;
revoke all on function app_private.claim_quote_number(uuid) from public, anon, authenticated;
grant execute on function app_private.claim_quote_number(uuid) to authenticated;

create function public.create_workspace_quote(p_company_id uuid, p_source uuid default null) returns public.workspace_quotes
language plpgsql security invoker set search_path = '' as $$
declare profile public.workspace_quote_profiles; source public.workspace_quotes; result public.workspace_quotes; n integer;
  today date := (now() at time zone 'Africa/Johannesburg')::date;
begin
  if not app_private.quote_workspace_member(p_company_id) then raise exception 'Quotes unavailable' using errcode = '42501'; end if;
  if p_source is not null then
    select * into source from public.workspace_quotes where company_id = p_company_id and id = p_source;
    if not found then raise exception 'Quote unavailable' using errcode = 'P0002'; end if;
  end if;
  n := app_private.claim_quote_number(p_company_id);
  select * into strict profile from public.workspace_quote_profiles where company_id = p_company_id;
  insert into public.workspace_quotes(company_id, number, issue_date, valid_until, subject, client_name, client_email, client_address, notes, vat_rate, lines)
  values (p_company_id, n, today, today + profile.validity_days, coalesce(source.subject, ''), coalesce(source.client_name, ''),
    coalesce(source.client_email, ''), coalesce(source.client_address, ''), coalesce(source.notes, profile.default_notes),
    case when source.id is not null then source.vat_rate when profile.vat_registered then profile.vat_rate end,
    coalesce(source.lines, '[]'::jsonb))
  returning * into result;
  return result;
end;
$$;

create function public.update_workspace_quote(p_company_id uuid, p_id uuid, p_version integer, p_patch jsonb) returns public.workspace_quotes
language plpgsql security invoker set search_path = '' as $$
declare result public.workspace_quotes;
begin
  if jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb
    or p_patch - array['status','issue_date','valid_until','subject','client_name','client_email','client_address','notes','vat_rate','lines'] <> '{}'::jsonb then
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
    lines = case when p_patch ? 'lines' then p_patch->'lines' else q.lines end
  where q.company_id = p_company_id and q.id = p_id and q.version = p_version returning q.* into result;
  if not found then raise exception 'Quote changed or unavailable' using errcode = '40001'; end if;
  return result;
end;
$$;

create function public.delete_workspace_quote(p_company_id uuid, p_id uuid, p_version integer) returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.workspace_quotes where company_id = p_company_id and id = p_id and version = p_version;
  if not found then raise exception 'Quote changed or unavailable' using errcode = '40001'; end if;
  return true;
end;
$$;

create function public.list_workspace_quotes(p_company_id uuid, p_q text default '', p_status text default 'all', p_page integer default 1) returns jsonb
language sql stable security invoker set search_path = '' as $$
with filtered as (
  select q.id, q.number, q.status, q.issue_date, q.valid_until, q.subject, q.client_name, q.cost_cents, q.subtotal_cents,
    q.total_cents, q.version, q.updated_at
  from public.workspace_quotes q
  where q.company_id = p_company_id and (p_status = 'all' or q.status = p_status)
    and (coalesce(p_q, '') = '' or concat_ws(' ', q.number::text, q.subject, q.client_name)
      ilike '%' || replace(replace(replace(left(p_q, 200), '\', '\\'), '%', '\%'), '_', '\_') || '%')
)
select jsonb_build_object(
  'items', coalesce((select jsonb_agg(to_jsonb(p) order by p.number desc) from (
    select * from filtered order by number desc offset (greatest(1, least(p_page, 2000)) - 1) * 50 limit 50) p), '[]'::jsonb),
  'total', (select count(*) from filtered));
$$;

create function public.save_workspace_quote_profile(p_company_id uuid, p_profile jsonb) returns public.workspace_quote_profiles
language plpgsql security invoker set search_path = '' as $$
declare result public.workspace_quote_profiles;
begin
  if jsonb_typeof(p_profile) <> 'object' or p_profile - array['business_name','registration_number','vat_number','email','phone','address',
    'logo_data_url','next_number','validity_days','vat_registered','vat_rate','markup_tiers','tier_floor','round_to_rand',
    'low_margin_percent','payment_details','default_notes'] <> '{}'::jsonb then
    raise exception 'Invalid profile' using errcode = '22023';
  end if;
  if not app_private.quote_workspace_owner(p_company_id) then raise exception 'Only the workspace owner can change quote settings' using errcode = '42501'; end if;
  insert into public.workspace_quote_profiles as p(company_id, business_name, registration_number, vat_number, email, phone, address,
    logo_data_url, next_number, validity_days, vat_registered, vat_rate, markup_tiers, tier_floor, round_to_rand, low_margin_percent,
    payment_details, default_notes)
  values (p_company_id, coalesce(p_profile->>'business_name', ''), coalesce(p_profile->>'registration_number', ''),
    coalesce(p_profile->>'vat_number', ''), coalesce(p_profile->>'email', ''), coalesce(p_profile->>'phone', ''),
    coalesce(p_profile->>'address', ''), p_profile->>'logo_data_url', coalesce((p_profile->>'next_number')::integer, 1),
    coalesce((p_profile->>'validity_days')::integer, 30), coalesce((p_profile->>'vat_registered')::boolean, false),
    coalesce((p_profile->>'vat_rate')::numeric, 15),
    coalesce(p_profile->'markup_tiers', '[{"up_to":1000000,"percent":25},{"up_to":5000000,"percent":20},{"up_to":25000000,"percent":15},{"up_to":null,"percent":12}]'::jsonb),
    coalesce((p_profile->>'tier_floor')::boolean, true), coalesce((p_profile->>'round_to_rand')::boolean, true),
    coalesce((p_profile->>'low_margin_percent')::numeric, 10), coalesce(p_profile->>'payment_details', ''),
    coalesce(p_profile->>'default_notes', ''))
  on conflict (company_id) do update set
    business_name = excluded.business_name, registration_number = excluded.registration_number, vat_number = excluded.vat_number,
    email = excluded.email, phone = excluded.phone, address = excluded.address, logo_data_url = excluded.logo_data_url,
    next_number = excluded.next_number, validity_days = excluded.validity_days, vat_registered = excluded.vat_registered,
    vat_rate = excluded.vat_rate, markup_tiers = excluded.markup_tiers, tier_floor = excluded.tier_floor,
    round_to_rand = excluded.round_to_rand, low_margin_percent = excluded.low_margin_percent,
    payment_details = excluded.payment_details, default_notes = excluded.default_notes, updated_at = now()
  returning p.* into result;
  return result;
end;
$$;

revoke all on function public.create_workspace_quote(uuid, uuid) from public, anon, authenticated;
revoke all on function public.update_workspace_quote(uuid, uuid, integer, jsonb) from public, anon, authenticated;
revoke all on function public.delete_workspace_quote(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.list_workspace_quotes(uuid, text, text, integer) from public, anon, authenticated;
revoke all on function public.save_workspace_quote_profile(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.create_workspace_quote(uuid, uuid) to authenticated;
grant execute on function public.update_workspace_quote(uuid, uuid, integer, jsonb) to authenticated;
grant execute on function public.delete_workspace_quote(uuid, uuid, integer) to authenticated;
grant execute on function public.list_workspace_quotes(uuid, text, text, integer) to authenticated;
grant execute on function public.save_workspace_quote_profile(uuid, jsonb) to authenticated;
