-- Profile photos. A person's own photo, separate from the workspace's quote
-- logo (workspace_quote_profiles.logo_data_url). Photos are small square images
-- in the public "avatars" bucket, under a folder named after the owner:
--   avatars/<user id>/<random uuid>.(webp|jpg)
-- Each upload gets a new random name, so files never change in place and can
-- be cached for a long time. The URL is only handed to the owner and their
-- workspace teammates; the bucket cannot be listed by anyone else.
-- Additive: the live app keeps working before and after this runs.

alter table public.profiles add column avatar_path text;
alter table public.profiles add constraint profiles_avatar_path_own_folder check (
  avatar_path is null or avatar_path ~ ('^' || user_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg)$')
);
grant update (avatar_path) on public.profiles to authenticated;

-- The bucket enforces type and size on every upload, whatever the client sends.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 524288, array['image/webp', 'image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Signed-in people may add, see and remove files in their own folder only.
-- No update policy: a new photo is a new file, never an overwrite.
-- Reading a photo by URL needs no policy (public bucket); listing does.
create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 1
    and lower(storage.extension(name)) in ('webp', 'jpg')
  );
create policy avatars_select_own on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Teammates see each other's photos: the roster now carries avatarPath.
create or replace function public.read_workspace_members(p_actor_id uuid,p_company_id uuid,p_offset integer default 0) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare owner boolean; roster jsonb; invitations jsonb; next_offset integer;
begin
  if app_private.verified_workspace_email(p_actor_id) is null or not exists(select 1 from public.company_memberships where company_id=p_company_id and user_id=p_actor_id) then raise exception 'Workspace access lost' using errcode='42501'; end if;
  select owner_user_id=p_actor_id into owner from public.companies where id=p_company_id;
  select coalesce(jsonb_agg(jsonb_build_object('userId',m.user_id,'displayName',p.display_name,'avatarPath',p.avatar_path,'role',m.role,
    'email',case when owner then app_private.verified_workspace_email(m.user_id) else null end) order by m.role desc,m.created_at,m.user_id),'[]'::jsonb)
    into roster from public.company_memberships m left join public.profiles p on p.user_id=m.user_id where m.company_id=p_company_id;
  -- Pending seats are bounded; expired invitation history uses explicit pages.
  if owner then
    select coalesce(jsonb_agg(to_jsonb(x) order by x."createdAt" desc,x.id desc),'[]'::jsonb) into invitations from (
      select id,email_normalized as email,expires_at as "expiresAt",created_at as "createdAt",last_send_attempt_at as "lastSendAttemptAt",
        case when send_status='sending' and last_send_attempt_at < now()-interval '1 minute' then 'unknown' else send_status end as "sendStatus"
      from public.workspace_invitations where company_id=p_company_id and accepted_at is null and revoked_at is null order by created_at desc,id desc limit 26 offset greatest(0,least(coalesce(p_offset,0),100000))
    ) x;
  end if;
  if jsonb_array_length(coalesce(invitations,'[]'::jsonb))>25 then
    next_offset:=greatest(0,least(coalesce(p_offset,0),100000))+25;
    select jsonb_agg(value order by n) into invitations from jsonb_array_elements(invitations) with ordinality e(value,n) where n<=25;
  end if;
  return jsonb_build_object('members',roster,'invitations',coalesce(invitations,'[]'::jsonb),'nextOffset',next_offset,'capacity',app_private.workspace_member_limit());
end $$;
