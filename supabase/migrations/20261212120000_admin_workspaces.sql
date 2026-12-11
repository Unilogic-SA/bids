-- Admin Workspaces: read-only views of workspaces for the admin portal.
-- Counts and membership only: no bid notes, checklists, quote lines,
-- to-do labels or notification payloads leave these functions.
-- Security definer so they can read auth emails; only the service role
-- (used behind the admin session check) may call them.

create or replace function public.admin_list_workspaces(p_query text default '', p_limit integer default 50, p_offset integer default 0)
returns table (
  id uuid,
  name text,
  owner_user_id uuid,
  owner_email text,
  created_at timestamptz,
  member_count integer,
  bid_count integer,
  quotes_enabled boolean,
  failed_invitation_count integer,
  total_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with q as (
    select '%' || replace(replace(replace(lower(btrim(coalesce(p_query, ''))), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern
  ),
  matched as (
    select c.id, c.name, c.owner_user_id, u.email::text as owner_email, c.created_at, c.quotes_enabled
    from public.companies c
    left join auth.users u on u.id = c.owner_user_id
    cross join q
    where q.pattern = '%%'
      or lower(coalesce(c.name, '')) like q.pattern escape '\'
      or lower(coalesce(u.email, '')) like q.pattern escape '\'
  )
  select
    m.id,
    m.name,
    m.owner_user_id,
    m.owner_email,
    m.created_at,
    (select count(*)::integer from public.company_memberships cm where cm.company_id = m.id),
    (select count(*)::integer from public.workspace_bids b where b.company_id = m.id and b.archived_at is null),
    m.quotes_enabled,
    (select count(*)::integer from public.workspace_invitations i
      where i.company_id = m.id and i.accepted_at is null and i.revoked_at is null and i.expires_at > now() and i.send_status = 'failed'),
    count(*) over ()
  from matched m
  order by m.created_at desc, m.id
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

create or replace function public.admin_workspace(p_company_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', c.id,
    'name', c.name,
    'created_at', c.created_at,
    'quotes_enabled', c.quotes_enabled,
    'owner_user_id', c.owner_user_id,
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', cm.user_id,
        'email', u.email,
        'display_name', p.display_name,
        'role', cm.role,
        'joined_at', cm.created_at
      ) order by (cm.role = 'owner') desc, cm.created_at)
      from public.company_memberships cm
      left join auth.users u on u.id = cm.user_id
      left join public.profiles p on p.user_id = cm.user_id
      where cm.company_id = c.id
    ), '[]'::jsonb),
    'invitations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id,
        'email', i.email_normalized,
        'created_at', i.created_at,
        'expires_at', i.expires_at,
        'accepted_at', i.accepted_at,
        'revoked_at', i.revoked_at,
        'last_send_attempt_at', i.last_send_attempt_at,
        'send_status', i.send_status,
        'send_error_code', i.send_error_code
      ) order by i.created_at desc)
      from (
        select * from public.workspace_invitations wi
        where wi.company_id = c.id
        order by wi.created_at desc
        limit 30
      ) i
    ), '[]'::jsonb),
    'counts', jsonb_build_object(
      'bids_active', (select count(*) from public.workspace_bids b where b.company_id = c.id and b.archived_at is null),
      'bids_archived', (select count(*) from public.workspace_bids b where b.company_id = c.id and b.archived_at is not null),
      'bids_submitted', (select count(*) from public.workspace_bids b where b.company_id = c.id and b.submitted_at is not null),
      'todos_open', (select count(*) from public.workspace_bid_todos t where t.company_id = c.id and t.completed_at is null),
      'todos_done', (select count(*) from public.workspace_bid_todos t where t.company_id = c.id and t.completed_at is not null),
      'quotes', (select count(*) from public.workspace_quotes q where q.company_id = c.id),
      'quotes_sent', (select count(*) from public.workspace_quotes q where q.company_id = c.id and q.status <> 'draft')
    ),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object('kind', e.kind, 'detected_at', e.detected_at) order by e.detected_at desc)
      from (
        select ae.kind, ae.detected_at from public.workspace_activity_events ae
        where ae.company_id = c.id
        order by ae.detected_at desc
        limit 20
      ) e
    ), '[]'::jsonb)
  )
  from public.companies c
  where c.id = p_company_id;
$$;

revoke all on function public.admin_list_workspaces(text, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_workspace(uuid) from public, anon, authenticated;
grant execute on function public.admin_list_workspaces(text, integer, integer) to service_role;
grant execute on function public.admin_workspace(uuid) to service_role;
