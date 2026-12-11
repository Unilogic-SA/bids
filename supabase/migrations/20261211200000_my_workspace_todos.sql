-- Workspace hardening, slice 5 (#145): the "My to-dos" tab on Bids.
-- * list_my_workspace_todos returns the caller's open to-dos in one workspace,
--   on active bids only (not archived, no outcome), soonest due first, at most
--   200. In a workspace with no other members, unassigned to-dos are theirs too.
-- * No new tables or columns.

-- True when the caller belongs to the workspace and nobody else does. It says
-- nothing about workspaces the caller isn't in.
create function app_private.workspace_solo(p_company_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.company_memberships m where m.company_id = p_company_id and m.user_id = (select auth.uid()))
    and not exists(select 1 from public.company_memberships m where m.company_id = p_company_id and m.user_id <> (select auth.uid()));
$$;
revoke all on function app_private.workspace_solo(uuid) from public, anon, authenticated;
grant execute on function app_private.workspace_solo(uuid) to authenticated;

create function public.list_my_workspace_todos(p_company_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with solo as (
    select app_private.workspace_solo(p_company_id) as value
  ), mine as (
    select t.id, t.bid_id, t.label, t.due_on, t.assignee_id,
      coalesce(nullif(btrim(e.tender->>'title'), ''), nullif(btrim(e.tender_snapshot->>'title'), '')) as bid_title,
      e.tender->>'tender_no' as tender_no,
      e.stage as bid_stage,
      e.tender->>'closing_at' as closing_at,
      row_number() over (order by t.due_on asc nulls last, (e.tender->>'closing_at')::timestamptz asc nulls last, t.bid_id, t.position, t.id) as rn
    from public.workspace_bid_todos t
    join public.workspace_bid_entries e on e.id = t.bid_id and e.company_id = t.company_id
    where t.company_id = p_company_id
      and t.completed_at is null
      and e.archived_at is null and e.outcome is null
      and (t.assignee_id = (select auth.uid()) or (t.assignee_id is null and (select value from solo)))
  )
  select jsonb_build_object(
    'solo', coalesce((select value from solo), false),
    'items', coalesce((select jsonb_agg(to_jsonb(m) - 'rn' order by m.rn) from mine m where m.rn <= 200), '[]'::jsonb)
  );
$$;
revoke all on function public.list_my_workspace_todos(uuid) from public, anon, authenticated;
grant execute on function public.list_my_workspace_todos(uuid) to authenticated;
