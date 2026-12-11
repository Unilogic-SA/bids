-- SEO slice 5: three more industry hubs (construction, security, cleaning).
-- Extends the subject classifier, lets browse_public_tenders accept the new
-- topics, and rebuilds tenders_seo_topics_open_idx so existing open rows are
-- classified with the new function. Fixtures: src/lib/tenders/seo-topics-database.test.ts.

create or replace function public.tender_seo_topics(p_subject text, p_industry text)
 returns text[]
 language sql
 immutable parallel safe
 set search_path to ''
as $function$
  select array_remove(array[
    case when coalesce(p_industry, '') in ('Supplies: Computer Equipment', 'Computer programming, consultancy and related activities', 'Information service activities', 'Telecommunications')
      or subject ~* '\m(ICT|software|cybersecurity|cyber.security|computer[s]?|laptop[s]?|desktop[s]?|firewall[s]?|broadband.(internet|connectivity|service)|internet.(access|connectivity|service)|Wi-Fi|wifi|optic.fibre|fibre.optic|fibre.(cable|connect|network|termination)|fiber.(cable|connect|network|materials)|data.centre|data.center|cloud.hosting|web.hosting|web.development|website|network.switch(es)?|network.infrastructure|IT.support|IT.services|information.technology|Microsoft|Oracle|SAP.licen[cs]|ERP|PABX|VoIP)\M'
      then 'information-technology' end,
    case when (coalesce(p_industry, '') = 'Advertising and market research' and subject ~* '\m(signage|media|television.commercial|TVC)\M')
      or subject ~* '\m(marketing|advertising|brand(ing)?|media.buying|media.placement|public.relations|social.media|digital.campaign[s]?|market.research|communication[s]?.strateg[yies]+|creative.agenc[yies]+)\M'
      then 'marketing' end,
    case when coalesce(p_industry, '') in ('Construction', 'Construction of buildings', 'Civil engineering', 'Specialised construction activities', 'Services: Building', 'Services: Civil')
      or subject ~* '\m(construction|civil.works|building.works|renovations?|paving|bridges?|storm.?water|CIDB|top.structures?|road.(rehabilitation|resurfacing|upgrade|upgrading|construction)|sewer.(lines?|pipelines?|reticulation)|water.reticulation)\M'
      then 'construction' end,
    case when (coalesce(p_industry, '') = 'Security and investigation activities'
      or subject ~* '\m(security.services|security.guard(s|ing)?|guarding|armed.response|access.control|CCTV|alarm.(system|systems|monitoring)|security.surveillance|aerial.surveillance|security.(personnel|officers)|patrol.duties|physical.security|electronic.security)\M')
      and subject !~* '\m(cyber|information.security|IT.security|network.security|data.security|sewer|pipe)'
      then 'security' end,
    case when subject ~* '\m(cleaning|cleaners|hygiene|sanitary|pest.control|fumigation|janitorial|deep.clean)\M'
      and subject !~* '\moccupational.hygiene\M'
      then 'cleaning' end
  ]::text[], null)
  from (select regexp_replace(coalesce(p_subject,''), '\m(please|special conditions|for more information|download documents|visit our website)\M.*$', '', 'i') as subject) cleaned
$function$;

drop index if exists public.tenders_seo_topics_open_idx;
create index tenders_seo_topics_open_idx on public.tenders
  using gin (public.tender_seo_topics(coalesce(nullif(bid_description, ''), title_snippet, title), industry))
  where derived_status in ('open', 'closing_today');

create or replace function public.browse_public_tenders(
  p_topic text default null,
  p_province text default null,
  p_buyers text[] default null,
  p_page integer default 1
) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare result jsonb;
begin
  if p_page is null or p_page < 1 or p_page > 4000 then raise exception 'Invalid page' using errcode = '22023'; end if;
  if p_topic is not null and p_topic not in ('information-technology','marketing','construction','security','cleaning') then raise exception 'Invalid topic' using errcode = '22023'; end if;
  if p_province is not null and p_province not in ('National','Gauteng','Western Cape','KwaZulu-Natal','Eastern Cape','Free State','Limpopo','Mpumalanga','North West','Northern Cape') then raise exception 'Invalid province' using errcode = '22023'; end if;
  if p_buyers is not null and (cardinality(p_buyers) < 1 or cardinality(p_buyers) > 10 or exists(select 1 from unnest(p_buyers) b where b is null or length(b) > 200)) then raise exception 'Invalid buyers' using errcode = '22023'; end if;
  with eligible as materialized (
    select t.ocid, t.detail_path, t.tender_no, t.tender_type, t.buyer_name, t.department,
      t.bid_description, t.title, t.title_snippet, t.province, t.industry, t.published_at,
      t.closing_at, t.derived_status, t.documents_count, t.is_new
    from public.tenders t
    where t.derived_status in ('open','closing_today') and t.closing_at > now()
      and (p_province is null or t.province = p_province)
      and (p_buyers is null or t.buyer_name = any(p_buyers))
      and (p_topic is null or public.tender_seo_topics(coalesce(nullif(t.bid_description,''),t.title_snippet,t.title), t.industry) @> array[p_topic])
      and not public.tender_is_outcome_notice(coalesce(nullif(t.bid_description,''),t.title_snippet))
      and not public.tender_is_outcome_notice(t.title)
  ), paged as (
    select * from eligible order by closing_at, ocid limit 12 offset ((p_page - 1) * 12)
  ) select jsonb_build_object(
    'items',coalesce((select jsonb_agg(to_jsonb(p) order by p.closing_at,p.ocid) from paged p),'[]'::jsonb),
    'totalCount',(select count(*) from eligible),
    'buyerCount',(select count(distinct buyer_name) from eligible)
  ) into result;
  return result;
end;
$$;
revoke all on function public.browse_public_tenders(text,text,text[],integer) from public;
grant execute on function public.browse_public_tenders(text,text,text[],integer) to anon, authenticated, service_role;
