-- Lets the sync-tenders Edge Function skip unchanged tenders without reading
-- every stored row back. Until now each portal-fallback run (about 50 a day)
-- read all ~2,000 open tenders with select * (~6.6 KB a row, including the
-- raw OCDS payloads) and all their documents, only to find the handful that
-- changed. That read was ~95% of the project's API egress, which went over the
-- Free plan's 5 GB in the 6 Nov to 6 Dec 2026 billing cycle.
--
-- sync_hash is a fingerprint of what the sync last wrote for a tender (mapped
-- row and documents, without per-run timestamps). The sync sets it only after
-- the tender and its documents are written; any other write path leaves it
-- null so the next fallback run writes the tender again.
--
-- Additive and safe to apply before the function deploy: the current function
-- does not read or write sync_hash.

alter table public.tenders add column if not exists sync_hash text;

comment on column public.tenders.sync_hash is
  'Fingerprint of the last complete sync-tenders write for this tender; null means the next portal sync rewrites it.';

-- One JSON object {ocid: sync_hash} so PostgREST''s row limit never truncates it.
create or replace function public.tender_sync_hashes(p_ocids text[])
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(t.ocid, t.sync_hash), '{}'::jsonb)
  from public.tenders t
  where t.ocid = any(p_ocids);
$$;

-- Records fingerprints only on rows this run actually wrote (same capture
-- time), so an older overlapping run cannot mark newer data as synced.
create or replace function public.set_tender_sync_hashes(
  p_ocids text[],
  p_hashes text[],
  p_captured_at timestamptz
)
returns integer
language sql
set search_path = ''
as $$
  with updated as (
    update public.tenders t
    set sync_hash = h.sync_hash
    from unnest(p_ocids, p_hashes) as h(ocid, sync_hash)
    where t.ocid = h.ocid
      and t.captured_at = p_captured_at
      and t.sync_hash is distinct from h.sync_hash
    returning 1
  )
  select count(*)::integer from updated;
$$;

revoke execute on function public.tender_sync_hashes(text[]) from public, anon, authenticated;
revoke execute on function public.set_tender_sync_hashes(text[], text[], timestamptz) from public, anon, authenticated;
grant execute on function public.tender_sync_hashes(text[]) to service_role;
grant execute on function public.set_tender_sync_hashes(text[], text[], timestamptz) to service_role;
