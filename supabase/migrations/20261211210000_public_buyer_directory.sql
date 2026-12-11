-- Buyer directory (SEO slice 3): which buyers get a public page.
--
-- public_buyer_activity() returns, per exact buyer name in the feed, how many
-- notices are open now and how many were published in the last 12 months.
-- The open count does not run tender_is_outcome_notice: that regex costs about
-- half a second across all open rows, and the handful of award notices it would
-- remove does not change which buyers pass the threshold. Buyer pages list
-- their notices through browse_public_tenders, which does exclude them. The rule that
-- decides which buyers are indexable lives in src/lib/tenders/directory.ts.
--
-- public_buyer_recently_closed() lists a buyer's most recently closed notices
-- for the short "Recently closed" list on its page.

-- Lets the 12-month count use an index-only scan instead of reading the wide
-- tenders rows.
create index if not exists tenders_buyer_published_idx
  on public.tenders using btree (buyer_name, published_at);

create or replace function public.public_buyer_activity()
returns table (buyer_name text, open_count integer, recent_count integer)
language sql stable security invoker set search_path = '' as $$
  with recent as (
    select t.buyer_name, count(*)::integer as n
    from public.tenders t
    where t.buyer_name is not null and t.published_at > now() - interval '12 months'
    group by t.buyer_name
  ), open_now as (
    select t.buyer_name, count(*)::integer as n
    from public.tenders t
    where t.buyer_name is not null
      and t.derived_status in ('open','closing_today') and t.closing_at > now()
    group by t.buyer_name
  )
  select coalesce(r.buyer_name, o.buyer_name), coalesce(o.n, 0), coalesce(r.n, 0)
  from recent r full join open_now o on o.buyer_name = r.buyer_name
$$;
revoke all on function public.public_buyer_activity() from public;
grant execute on function public.public_buyer_activity() to anon, authenticated, service_role;

create or replace function public.public_buyer_recently_closed(p_buyers text[], p_limit integer default 5)
returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare result jsonb;
begin
  if p_buyers is null or cardinality(p_buyers) < 1 or cardinality(p_buyers) > 10
    or exists(select 1 from unnest(p_buyers) b where b is null or length(b) > 200)
  then raise exception 'Invalid buyers' using errcode = '22023'; end if;
  if p_limit is null or p_limit < 1 or p_limit > 10 then raise exception 'Invalid limit' using errcode = '22023'; end if;
  select coalesce(jsonb_agg(to_jsonb(c) order by c.closing_at desc, c.ocid), '[]'::jsonb) into result
  from (
    select t.ocid, t.detail_path, t.tender_no, t.tender_type, t.buyer_name, t.department,
      t.bid_description, t.title, t.title_snippet, t.province, t.industry, t.published_at,
      t.closing_at, t.derived_status, t.documents_count, t.is_new
    from public.tenders t
    where t.buyer_name = any(p_buyers)
      and t.closing_at <= now() and t.closing_at > now() - interval '12 months'
      and not public.tender_is_outcome_notice(coalesce(nullif(t.bid_description,''),t.title_snippet))
      and not public.tender_is_outcome_notice(t.title)
    order by t.closing_at desc, t.ocid
    limit p_limit
  ) c;
  return result;
end;
$$;
revoke all on function public.public_buyer_recently_closed(text[], integer) from public;
grant execute on function public.public_buyer_recently_closed(text[], integer) to anon, authenticated, service_role;
