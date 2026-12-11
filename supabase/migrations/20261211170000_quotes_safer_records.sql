-- Quotes hardening, Slice 2: safer records and list.
--
-- 1. Only drafts can be deleted. A sent, accepted or declined quote is what the
--    client has; moving it back to draft (which already asks for confirmation)
--    unlocks delete. Enforced in the RPC and in the delete policy, so a direct
--    table delete can't skip it either.
-- 2. The list filter knows "expired": sent and past Valid until in South
--    Africa. "sent" then means sent and not expired, so each quote matches
--    exactly one filter, like the status pill.
--
-- Two re-created functions with the same signatures and grants, and one
-- re-created policy. No data changes.

create or replace function public.delete_workspace_quote(p_company_id uuid, p_id uuid, p_version integer) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare v_status text;
begin
  delete from public.workspace_quotes
  where company_id = p_company_id and id = p_id and version = p_version and status = 'draft';
  if found then return true; end if;
  select status into v_status from public.workspace_quotes
  where company_id = p_company_id and id = p_id and version = p_version;
  if found then raise exception 'Quote is locked' using errcode = '22023'; end if;
  -- PT409, never 40001: PostgREST retries 40001 without limit (1 Dec 2026 outage).
  raise exception 'Quote changed or unavailable' using errcode = 'PT409';
end;
$$;

drop policy quote_member_delete on public.workspace_quotes;
create policy quote_member_delete on public.workspace_quotes for delete to authenticated
  using ((select app_private.quote_workspace_member(company_id)) and status = 'draft');

create or replace function public.list_workspace_quotes(p_company_id uuid, p_q text default '', p_status text default 'all', p_page integer default 1) returns jsonb
language sql stable security invoker set search_path = '' as $$
with latest as (
  select distinct on (q.number) q.* from public.workspace_quotes q
  where q.company_id = p_company_id order by q.number, q.revision desc
), filtered as (
  select q.id, q.number, q.revision, q.status, q.issue_date, q.valid_until, q.subject, q.client_name, q.cost_cents,
    q.subtotal_cents, q.total_cents, q.version, q.updated_at, q.workspace_bid_id
  from latest q
  where (p_status = 'all'
      or (p_status = 'expired' and q.status = 'sent' and q.valid_until < (now() at time zone 'Africa/Johannesburg')::date)
      or (p_status = 'sent' and q.status = 'sent'
        and (q.valid_until is null or q.valid_until >= (now() at time zone 'Africa/Johannesburg')::date))
      or (p_status not in ('expired', 'sent') and q.status = p_status))
    and (coalesce(p_q, '') = '' or concat_ws(' ', q.number::text, q.subject, q.client_name)
      ilike '%' || replace(replace(replace(left(p_q, 200), '\', '\\'), '%', '\%'), '_', '\_') || '%')
)
select jsonb_build_object(
  'items', coalesce((select jsonb_agg(to_jsonb(p) order by p.number desc) from (
    select * from filtered order by number desc offset (greatest(1, least(p_page, 2000)) - 1) * 50 limit 50) p), '[]'::jsonb),
  'total', (select count(*) from filtered));
$$;
