-- Admin People: read-only views of accounts for the admin portal.
-- Both functions are security definer so they can read auth tables, and only
-- the service role (used behind the admin session check) may call them.
-- Nothing here reads bids, quotes, to-dos or any other workspace content.

create or replace function public.admin_list_people(p_query text default '', p_limit integer default 50, p_offset integer default 0)
returns table (
  user_id uuid,
  email text,
  display_name text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  banned_until timestamptz,
  workspace_count integer,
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
    select u.id, u.email::text as email, p.display_name, u.created_at, u.last_sign_in_at, u.banned_until
    from auth.users u
    left join public.profiles p on p.user_id = u.id
    cross join q
    where coalesce(u.is_anonymous, false) = false
      and (
        q.pattern = '%%'
        or lower(coalesce(u.email, '')) like q.pattern escape '\'
        or lower(coalesce(p.display_name, '')) like q.pattern escape '\'
      )
  )
  select
    m.id,
    m.email,
    m.display_name,
    m.created_at,
    m.last_sign_in_at,
    m.banned_until,
    (select count(*)::integer from public.company_memberships cm where cm.user_id = m.id),
    count(*) over ()
  from matched m
  order by m.created_at desc, m.id
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

create or replace function public.admin_person(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', u.id,
    'email', u.email,
    'email_confirmed_at', u.email_confirmed_at,
    'created_at', u.created_at,
    'last_sign_in_at', u.last_sign_in_at,
    'banned_until', u.banned_until,
    'display_name', p.display_name,
    'is_admin', exists (
      select 1 from public.admin_users a
      where a.user_id = u.id or (u.email is not null and a.email = lower(u.email))
    ),
    'sign_in_methods', coalesce((
      select jsonb_agg(distinct i.provider order by i.provider) from auth.identities i where i.user_id = u.id
    ), '[]'::jsonb),
    'workspaces', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'name', c.name,
        'role', cm.role,
        'joined_at', cm.created_at,
        'member_count', (select count(*) from public.company_memberships x where x.company_id = c.id)
      ) order by cm.created_at)
      from public.company_memberships cm
      join public.companies c on c.id = cm.company_id
      where cm.user_id = u.id
    ), '[]'::jsonb),
    'requests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'service_slug', r.service_slug,
        'status', r.status,
        'created_at', r.created_at
      ) order by r.created_at desc)
      from (select * from public.service_requests sr where sr.user_id = u.id order by sr.created_at desc limit 50) r
    ), '[]'::jsonb)
  )
  from auth.users u
  left join public.profiles p on p.user_id = u.id
  where u.id = p_user_id;
$$;

revoke all on function public.admin_list_people(text, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_person(uuid) from public, anon, authenticated;
grant execute on function public.admin_list_people(text, integer, integer) to service_role;
grant execute on function public.admin_person(uuid) to service_role;
