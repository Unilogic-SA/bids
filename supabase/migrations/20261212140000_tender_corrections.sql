-- Admin corrections to tender notices (admin portal slice 12).
--
-- tender_overrides keeps what admin changed: a hide, a province or an
-- industry. A before-write trigger on tenders re-applies the override every
-- time the sync writes the row, so a fix survives the next sync. The source's
-- own values are kept beside the override so clearing a fix restores them at
-- once, without waiting for a sync.
--
-- Hidden notices leave every public read through row level security: public
-- pages read as anon, and every public listing function is security invoker.
-- A signed-in member can still read a hidden notice their workspace saved, so
-- saved bids keep their titles.

alter table public.tenders add column if not exists admin_hidden_at timestamptz;

create table public.tender_overrides (
  ocid text primary key references public.tenders(ocid) on delete cascade,
  hidden_at timestamptz,
  province text check (province is null or province in ('National','Gauteng','Western Cape','KwaZulu-Natal','Eastern Cape','Free State','Limpopo','Mpumalanga','North West','Northern Cape')),
  industry text check (industry is null or char_length(industry) between 1 and 200),
  reason text check (reason is null or char_length(reason) <= 500),
  source_province text,
  source_industry text,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
alter table public.tender_overrides enable row level security;
revoke all on public.tender_overrides from public, anon, authenticated;
grant select, insert, update, delete on public.tender_overrides to service_role;

-- Applies an override to a row the sync (or anything else) writes.
create or replace function app_private.apply_tender_override()
returns trigger language plpgsql security definer set search_path = '' as $$
declare o public.tender_overrides;
begin
  if current_setting('openbid.applying_tender_override', true) = 'on' then return new; end if;
  select * into o from public.tender_overrides where ocid = new.ocid;
  if not found then
    new.admin_hidden_at := null;
    return new;
  end if;
  -- An upsert's update half sees the values the insert half already
  -- corrected; only a value that differs from the fix is the source's own.
  if new.province is distinct from o.province or o.province is null then
    if new.province is distinct from o.source_province then
      update public.tender_overrides set source_province = new.province where ocid = new.ocid;
    end if;
  end if;
  if new.industry is distinct from o.industry or o.industry is null then
    if new.industry is distinct from o.source_industry then
      update public.tender_overrides set source_industry = new.industry where ocid = new.ocid;
    end if;
  end if;
  new.province := coalesce(o.province, new.province);
  new.industry := coalesce(o.industry, new.industry);
  new.admin_hidden_at := o.hidden_at;
  return new;
end;
$$;
revoke all on function app_private.apply_tender_override() from public, anon, authenticated;

drop trigger if exists tenders_apply_override on public.tenders;
create trigger tenders_apply_override
  before insert or update of province, industry, admin_hidden_at on public.tenders
  for each row execute function app_private.apply_tender_override();

-- Admin's one way to change a correction. Null province or industry means
-- "use the source's value"; a correction with nothing left in it is removed.
create or replace function public.admin_set_tender_override(
  p_ocid text, p_hidden boolean, p_province text, p_industry text, p_reason text, p_actor uuid
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.tenders; o public.tender_overrides; existed boolean;
begin
  select * into t from public.tenders where ocid = p_ocid for update;
  if not found then raise exception 'Tender not found' using errcode = 'P0002'; end if;
  select * into o from public.tender_overrides where ocid = p_ocid for update;
  existed := found;

  if p_hidden or p_province is not null or p_industry is not null then
    insert into public.tender_overrides as x (ocid, hidden_at, province, industry, reason, source_province, source_industry, updated_by, updated_at)
    values (p_ocid, case when p_hidden then now() end, p_province, p_industry, nullif(btrim(p_reason), ''),
      t.province, t.industry, p_actor, now())
    on conflict (ocid) do update set
      hidden_at = case when p_hidden then coalesce(x.hidden_at, now()) end,
      province = excluded.province,
      industry = excluded.industry,
      reason = coalesce(excluded.reason, x.reason),
      updated_by = excluded.updated_by,
      updated_at = now()
    returning * into o;
  elsif existed then
    delete from public.tender_overrides where ocid = p_ocid;
    o.hidden_at := null; o.province := null; o.industry := null;
  else
    return jsonb_build_object('changed', false);
  end if;

  perform set_config('openbid.applying_tender_override', 'on', true);
  update public.tenders set
    province = coalesce(o.province, o.source_province, t.province),
    industry = coalesce(o.industry, o.source_industry, t.industry),
    admin_hidden_at = o.hidden_at
  where ocid = p_ocid;
  perform set_config('openbid.applying_tender_override', 'off', true);

  return jsonb_build_object('changed', true, 'hidden', o.hidden_at is not null, 'province', o.province, 'industry', o.industry);
end;
$$;
revoke all on function public.admin_set_tender_override(text, boolean, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.admin_set_tender_override(text, boolean, text, text, text, uuid) to service_role;

-- Public reads skip hidden notices. Members keep notices their workspace saved.
drop policy if exists "Public tenders are readable" on public.tenders;
create policy "Public tenders are readable" on public.tenders for select to anon
  using (admin_hidden_at is null);
create policy "Signed-in readers see listed and saved tenders" on public.tenders for select to authenticated
  using (
    admin_hidden_at is null
    or exists (
      select 1 from public.workspace_bids b
      join public.company_memberships m on m.company_id = b.company_id
      where b.tender_ocid = tenders.ocid and m.user_id = (select auth.uid())
    )
  );

create index if not exists tenders_admin_hidden_idx on public.tenders (ocid) where admin_hidden_at is not null;
