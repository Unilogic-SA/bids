-- Services, second version: a request becomes a space the customer and the
-- OpenBids team share, with messages, files and quotes. See docs/services.md.
-- * Customers work through their own session, so RLS decides what they can read
--   and write. They only ever reach their own requests.
-- * The team works through the admin area with the service role. admin_note,
--   the team's read time and email times are never granted to customers.
-- * Payments are not built. `chat_open` (who may write) and the accepted quote
--   (what is owed) are the two places a payment step plugs into later.
-- Additive: existing requests keep their service, status and note, and the
-- previous release keeps working if this is applied before the new one ships.

-- 1. Requests ---------------------------------------------------------------

alter table public.service_requests drop constraint service_requests_status_check;
alter table public.service_requests add constraint service_requests_status_check
  check (status in ('new', 'contacted', 'quoted', 'in_progress', 'waiting_on_customer', 'done', 'closed'));
-- Everything happens in the app now, so a phone number is no longer asked for.
alter table public.service_requests drop constraint service_requests_phone_check;
alter table public.service_requests add constraint service_requests_phone_check check (char_length(phone) <= 50);
alter table public.service_requests alter column phone set default '';

alter table public.service_requests
  -- The answers to the service's own questions (src/lib/services/questions.ts).
  add column details jsonb not null default '{}'::jsonb
    constraint service_requests_details_check check (jsonb_typeof(details) = 'object' and char_length(details::text) <= 8000),
  add column tender_ocid text references public.tenders(ocid) on delete set null,
  add column assigned_to uuid references auth.users(id) on delete set null,
  add column chat_open boolean not null default true,
  add column last_customer_at timestamptz,
  add column last_team_at timestamptz,
  add column customer_read_at timestamptz,
  add column team_read_at timestamptz,
  add column team_handled_at timestamptz,
  add column customer_emailed_at timestamptz,
  add column team_emailed_at timestamptz;
comment on column public.service_requests.chat_open is 'False stops both sides writing. Always true until payments exist.';
comment on column public.service_requests.team_handled_at is 'The team decided what came before this needs no reply.';
comment on column public.service_requests.last_customer_at is 'Last message or quote answer from the customer; null means only the request itself.';

-- Requests already finished or waiting on the customer don't come back as unanswered.
update public.service_requests set team_handled_at = now() where status in ('done', 'closed', 'waiting_on_customer');

create index service_requests_tender_idx on public.service_requests (tender_ocid) where tender_ocid is not null;
create index service_requests_assigned_idx on public.service_requests (assigned_to) where assigned_to is not null;

grant select (details, tender_ocid, assigned_to, chat_open, last_customer_at, last_team_at, customer_read_at)
  on public.service_requests to authenticated;
grant insert (details, tender_ocid) on public.service_requests to authenticated;
grant update (customer_read_at) on public.service_requests to authenticated;
create policy service_request_mark_read on public.service_requests for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Every request gets a person: the account owner, until there are more people.
create function app_private.assign_service_request() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.assigned_to is null then
    select a.user_id into new.assigned_to from public.admin_users a
    where a.user_id is not null order by (a.role = 'owner') desc, a.email limit 1;
  end if;
  return new;
end;
$$;
revoke all on function app_private.assign_service_request() from public, anon, authenticated;
create trigger service_requests_assign before insert on public.service_requests
  for each row execute function app_private.assign_service_request();

-- True when the signed-in person owns the request (and, for writing, the chat is open).
create function app_private.owns_service_request(p_request_id uuid, p_writing boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.service_requests r
    where r.id = p_request_id and r.user_id = (select auth.uid()) and (not p_writing or r.chat_open)
  );
$$;
revoke all on function app_private.owns_service_request(uuid, boolean) from public, anon;
grant execute on function app_private.owns_service_request(uuid, boolean) to authenticated, service_role;

-- The team member's name and photo, for the customer. Only ever answers for admins.
create function app_private.service_person(p_user_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', p.display_name, 'avatarPath', p.avatar_path)
  from public.admin_users a join public.profiles p on p.user_id = a.user_id
  where a.user_id = p_user_id;
$$;
revoke all on function app_private.service_person(uuid) from public, anon;
grant execute on function app_private.service_person(uuid) to authenticated, service_role;

-- 2. Quotes -----------------------------------------------------------------

create table public.service_quotes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  created_by uuid references auth.users(id) on delete set null,
  amount_cents bigint not null check (amount_cents between 100 and 1000000000),
  summary text not null check (char_length(btrim(summary)) between 1 and 2000),
  status text not null default 'sent' check (status in ('sent', 'accepted', 'declined', 'replaced')),
  responded_at timestamptz
);
create index service_quotes_request_idx on public.service_quotes (request_id, created_at desc);
create index service_quotes_created_by_idx on public.service_quotes (created_by) where created_by is not null;
-- One quote waits for an answer at a time.
create unique index service_quotes_one_open_idx on public.service_quotes (request_id) where status = 'sent';

alter table public.service_quotes enable row level security;
revoke all on public.service_quotes from public, anon, authenticated;
grant select on public.service_quotes to authenticated;
grant update (status) on public.service_quotes to authenticated;
grant all on public.service_quotes to service_role;
create policy service_quote_read_own on public.service_quotes for select to authenticated
  using ((select app_private.owns_service_request(request_id, false)));
-- An open quote can be accepted or declined, once.
create policy service_quote_answer_own on public.service_quotes for update to authenticated
  using (status = 'sent' and (select app_private.owns_service_request(request_id, false)))
  with check (status in ('accepted', 'declined') and (select app_private.owns_service_request(request_id, false)));

-- 3. Messages and files -----------------------------------------------------

create table public.service_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  -- Both together keep the order of rows written in one transaction.
  created_at timestamptz not null default clock_timestamp(),
  seq bigint generated always as identity,
  sender text not null default 'customer' check (sender in ('customer', 'team', 'system')),
  sender_user_id uuid default auth.uid() references auth.users(id) on delete set null,
  kind text not null default 'text' check (kind in ('text', 'quote', 'status')),
  body text not null default '' check (char_length(body) <= 4000),
  quote_id uuid references public.service_quotes(id) on delete cascade,
  status text,
  -- Chosen by the browser, so sending again after a dropped reply adds nothing.
  client_id uuid,
  unique (request_id, client_id),
  check ((kind = 'quote') = (quote_id is not null)),
  check ((kind = 'status') = (status is not null))
);
create index service_messages_request_idx on public.service_messages (request_id, created_at desc, seq desc);
create index service_messages_sender_idx on public.service_messages (sender_user_id) where sender_user_id is not null;
create index service_messages_quote_idx on public.service_messages (quote_id) where quote_id is not null;

create table public.service_message_files (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.service_messages(id) on delete cascade,
  request_id uuid not null references public.service_requests(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  path text not null unique,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  mime text not null check (char_length(mime) <= 120),
  size_bytes bigint not null default 0
);
create index service_message_files_message_idx on public.service_message_files (message_id);
create index service_message_files_request_idx on public.service_message_files (request_id, created_at desc);

alter table public.service_messages enable row level security;
alter table public.service_message_files enable row level security;
revoke all on public.service_messages from public, anon, authenticated;
revoke all on public.service_message_files from public, anon, authenticated;
grant select on public.service_messages to authenticated;
grant select on public.service_message_files to authenticated;
grant insert (request_id, body, client_id) on public.service_messages to authenticated;
grant insert (message_id, request_id, path, name, mime) on public.service_message_files to authenticated;
grant all on public.service_messages to service_role;
grant all on public.service_message_files to service_role;

create policy service_message_read_own on public.service_messages for select to authenticated
  using ((select app_private.owns_service_request(request_id, false)));
create policy service_message_write_own on public.service_messages for insert to authenticated
  with check (
    sender = 'customer' and kind = 'text' and sender_user_id = (select auth.uid())
    and (select app_private.owns_service_request(request_id, true))
  );
create policy service_file_read_own on public.service_message_files for select to authenticated
  using ((select app_private.owns_service_request(request_id, false)));
create policy service_file_write_own on public.service_message_files for insert to authenticated
  with check (
    (select app_private.owns_service_request(request_id, true))
    and exists (
      select 1 from public.service_messages m
      where m.id = message_id and m.request_id = service_message_files.request_id and m.sender_user_id = (select auth.uid())
    )
  );

-- 30 messages a minute is far above real typing and stops a runaway client.
create function app_private.limit_service_messages() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.sender = 'customer' and (
    select count(*) from public.service_messages m
    where m.request_id = new.request_id and m.sender = 'customer' and m.created_at > now() - interval '1 minute'
  ) >= 30 then
    raise exception 'service_message_rate_limited' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function app_private.limit_service_messages() from public, anon, authenticated;
create trigger service_messages_limit before insert on public.service_messages
  for each row execute function app_private.limit_service_messages();

-- Writing also means the writer has read everything so far.
create function app_private.note_service_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.sender = 'customer' then
    update public.service_requests set last_customer_at = new.created_at, customer_read_at = new.created_at where id = new.request_id;
  elsif new.sender = 'team' then
    update public.service_requests set last_team_at = new.created_at, team_read_at = new.created_at where id = new.request_id;
  end if;
  return null;
end;
$$;
revoke all on function app_private.note_service_message() from public, anon, authenticated;
create trigger service_messages_note after insert on public.service_messages
  for each row execute function app_private.note_service_message();

-- A file row is only accepted for a file that is really stored under this request.
create function app_private.check_service_file() returns trigger
language plpgsql security definer set search_path = '' as $$
declare stored bigint;
begin
  if new.path !~ ('^' || new.request_id::text || '/[0-9a-f-]{36}\.[a-z0-9]{2,5}$') then
    raise exception 'service_file_path' using errcode = 'P0001';
  end if;
  select coalesce((o.metadata->>'size')::bigint, 0) into stored
    from storage.objects o where o.bucket_id = 'service-files' and o.name = new.path;
  if stored is null then raise exception 'service_file_missing' using errcode = 'P0001'; end if;
  new.size_bytes := stored;
  return new;
end;
$$;
revoke all on function app_private.check_service_file() from public, anon, authenticated;
create trigger service_message_files_check before insert on public.service_message_files
  for each row execute function app_private.check_service_file();

-- Every status change shows in the conversation, whoever made it.
create function app_private.note_service_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.service_messages (request_id, sender, sender_user_id, kind, status)
    values (new.id, 'system', null, 'status', new.status);
  if new.status in ('done', 'closed', 'waiting_on_customer') then
    update public.service_requests set team_handled_at = clock_timestamp() where id = new.id;
  end if;
  return null;
end;
$$;
revoke all on function app_private.note_service_status() from public, anon, authenticated;
create trigger service_requests_status_note after update of status on public.service_requests
  for each row when (old.status is distinct from new.status) execute function app_private.note_service_status();

-- The customer's answer to a quote. Accepting starts the work; when payments
-- exist, this is where accepting will ask for payment first.
create function app_private.answer_service_quote() returns trigger
language plpgsql security definer set search_path = '' as $$
declare moment timestamptz := clock_timestamp();
begin
  if old.status = 'sent' and new.status in ('accepted', 'declined') then
    new.responded_at := moment;
    update public.service_requests
      set status = case when new.status = 'accepted' then 'in_progress' else 'contacted' end,
          last_customer_at = moment, customer_read_at = moment
      where id = new.request_id;
  end if;
  return new;
end;
$$;
revoke all on function app_private.answer_service_quote() from public, anon, authenticated;
create trigger service_quotes_answer before update of status on public.service_quotes
  for each row execute function app_private.answer_service_quote();

-- 4. File storage -----------------------------------------------------------
-- Private bucket: files open only through short-lived signed links.
--   service-files/<request id>/<random uuid>.<extension>

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('service-files', 'service-files', false, 10485760, array[
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/plain', 'text/csv',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- At most 100 files per request, so one account can't fill the storage.
create function app_private.can_add_service_file(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.service_requests r
    where p_name ~ ('^' || r.id::text || '/[0-9a-f-]{36}\.[a-z0-9]{2,5}$')
      and r.user_id = (select auth.uid()) and r.chat_open
  ) and (
    select count(*) from storage.objects o
    where o.bucket_id = 'service-files' and o.name like split_part(p_name, '/', 1) || '/%'
  ) < 100;
$$;
revoke all on function app_private.can_add_service_file(text) from public, anon;
grant execute on function app_private.can_add_service_file(text) to authenticated;

create policy service_files_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'service-files' and app_private.can_add_service_file(name));
create policy service_files_select_own on storage.objects for select to authenticated
  using (
    bucket_id = 'service-files'
    and exists (
      select 1 from public.service_requests r
      where r.id::text = (storage.foldername(name))[1] and r.user_id = (select auth.uid())
    )
  );

-- 5. Reads ------------------------------------------------------------------

-- One message with its files, as the app shows it.
create function app_private.service_message_json(m public.service_messages) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'clientId', m.client_id, 'at', m.created_at, 'sender', m.sender, 'kind', m.kind,
    'body', m.body, 'quoteId', m.quote_id, 'status', m.status,
    'files', coalesce((
      select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'mime', f.mime, 'size', f.size_bytes) order by f.created_at, f.id)
      from public.service_message_files f where f.message_id = m.id
    ), '[]'::jsonb)
  );
$$;
revoke all on function app_private.service_message_json(public.service_messages) from public, anon;
grant execute on function app_private.service_message_json(public.service_messages) to authenticated, service_role;

-- A request with its conversation. The same function serves both sides: RLS
-- limits a customer to their own request, the service role sees any.
-- p_after: only what is new (with a few seconds' overlap; callers drop repeats).
-- p_before: the page of older messages.
create function public.service_thread(p_request_id uuid, p_after timestamptz default null, p_before timestamptz default null) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with page as (
    select m.id, m.created_at, m.seq from public.service_messages m
    where m.request_id = p_request_id
      and (p_after is null or m.created_at > p_after - interval '10 seconds')
      and (p_before is null or m.created_at < p_before)
    order by m.created_at desc, m.seq desc limit 61
  ), shown as (
    select id from page order by created_at desc, seq desc limit 60
  )
  select jsonb_build_object(
    'request', jsonb_build_object(
      'id', r.id, 'slug', r.service_slug, 'status', r.status, 'createdAt', r.created_at,
      'contactName', r.contact_name, 'companyName', r.company_name, 'note', r.note, 'details', r.details,
      'tender', (
        select jsonb_build_object('ocid', t.ocid, 'title', coalesce(nullif(t.bid_description, ''), nullif(t.title_snippet, ''), t.title),
          'reference', t.tender_no, 'buyer', t.buyer_name, 'closingAt', t.closing_at)
        from public.tenders t where t.ocid = r.tender_ocid
      ),
      'chatOpen', r.chat_open, 'lastCustomerAt', coalesce(r.last_customer_at, r.created_at), 'lastTeamAt', r.last_team_at,
      'customerReadAt', r.customer_read_at,
      'person', app_private.service_person(r.assigned_to)
    ),
    'messages', coalesce((
      select jsonb_agg(app_private.service_message_json(m) order by m.created_at, m.seq)
      from public.service_messages m join shown s on s.id = m.id
    ), '[]'::jsonb),
    'earlier', (select count(*) from page) > 60,
    'quotes', coalesce((
      select jsonb_agg(jsonb_build_object('id', q.id, 'at', q.created_at, 'amountCents', q.amount_cents, 'summary', q.summary, 'status', q.status, 'respondedAt', q.responded_at) order by q.created_at)
      from public.service_quotes q where q.request_id = r.id
    ), '[]'::jsonb),
    'asOf', now()
  )
  from public.service_requests r where r.id = p_request_id;
$$;
revoke all on function public.service_thread(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.service_thread(uuid, timestamptz, timestamptz) to authenticated, service_role;

-- The customer's own requests, latest activity first, with the last message.
create function public.list_my_service_requests() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(x.item order by x.active desc), '[]'::jsonb) from (
    select greatest(r.created_at, r.last_customer_at, r.last_team_at) as active,
      jsonb_build_object(
        'id', r.id, 'slug', r.service_slug, 'status', r.status, 'createdAt', r.created_at,
        'activeAt', greatest(r.created_at, r.last_customer_at, r.last_team_at),
        'unread', r.last_team_at is not null and r.last_team_at > coalesce(r.customer_read_at, r.created_at),
        'lastCustomerAt', coalesce(r.last_customer_at, r.created_at), 'lastTeamAt', r.last_team_at,
        'tenderTitle', (select coalesce(nullif(t.bid_description, ''), nullif(t.title_snippet, ''), t.title) from public.tenders t where t.ocid = r.tender_ocid),
        'details', r.details,
        'last', (
          select jsonb_build_object('sender', m.sender, 'kind', m.kind, 'body', left(m.body, 160), 'at', m.created_at)
          from public.service_messages m where m.request_id = r.id and m.kind <> 'status'
          order by m.created_at desc, m.seq desc limit 1
        )
      ) as item
    from public.service_requests r where r.user_id = (select auth.uid())
    order by active desc limit 50
  ) x;
$$;
revoke all on function public.list_my_service_requests() from public, anon;
grant execute on function public.list_my_service_requests() to authenticated;

-- Requests with something new from the team, for the badge.
create function public.count_my_service_updates() returns integer
language sql stable security invoker set search_path = '' as $$
  select count(*)::integer from public.service_requests r
  where r.user_id = (select auth.uid()) and r.last_team_at > coalesce(r.customer_read_at, r.created_at);
$$;
revoke all on function public.count_my_service_updates() from public, anon;
grant execute on function public.count_my_service_updates() to authenticated;

-- 6. Customer writes --------------------------------------------------------

-- A message and its files in one step. Runs as the customer, so RLS applies.
create function public.send_service_message(p_request_id uuid, p_client_id uuid, p_body text, p_files jsonb default '[]'::jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid; v_body text := btrim(coalesce(p_body, ''), E' \t\r\n'); v_row public.service_messages;
begin
  if p_client_id is null or p_files is null or jsonb_typeof(p_files) <> 'array' or jsonb_array_length(p_files) > 5 then raise exception 'service_message_invalid' using errcode = 'P0001'; end if;
  if v_body = '' and jsonb_array_length(p_files) = 0 then raise exception 'service_message_empty' using errcode = 'P0001'; end if;
  insert into public.service_messages (request_id, body, client_id) values (p_request_id, v_body, p_client_id)
    on conflict (request_id, client_id) do nothing returning id into v_id;
  if v_id is not null then
    insert into public.service_message_files (message_id, request_id, path, name, mime)
      select v_id, p_request_id, f->>'path', left(btrim(f->>'name'), 200), f->>'mime' from jsonb_array_elements(p_files) f;
  end if;
  select * into v_row from public.service_messages m where m.request_id = p_request_id and m.client_id = p_client_id;
  return app_private.service_message_json(v_row);
end;
$$;
revoke all on function public.send_service_message(uuid, uuid, text, jsonb) from public, anon;
grant execute on function public.send_service_message(uuid, uuid, text, jsonb) to authenticated;

-- 7. Team reads and writes (service role only) ------------------------------

create function public.admin_send_service_message(p_actor_id uuid, p_request_id uuid, p_client_id uuid, p_body text, p_files jsonb default '[]'::jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid; v_body text := btrim(coalesce(p_body, ''), E' \t\r\n'); v_row public.service_messages;
begin
  if p_client_id is null or p_files is null or jsonb_typeof(p_files) <> 'array' or jsonb_array_length(p_files) > 5 then raise exception 'service_message_invalid' using errcode = 'P0001'; end if;
  if v_body = '' and jsonb_array_length(p_files) = 0 then raise exception 'service_message_empty' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.service_requests where id = p_request_id and chat_open) then raise exception 'service_request_unavailable' using errcode = 'P0001'; end if;
  -- The first reply means someone is on it.
  update public.service_requests set status = 'contacted' where id = p_request_id and status = 'new';
  insert into public.service_messages (request_id, sender, sender_user_id, body, client_id) values (p_request_id, 'team', p_actor_id, v_body, p_client_id)
    on conflict (request_id, client_id) do nothing returning id into v_id;
  if v_id is not null then
    insert into public.service_message_files (message_id, request_id, path, name, mime)
      select v_id, p_request_id, f->>'path', left(btrim(f->>'name'), 200), f->>'mime' from jsonb_array_elements(p_files) f;
  end if;
  select * into v_row from public.service_messages m where m.request_id = p_request_id and m.client_id = p_client_id;
  return app_private.service_message_json(v_row);
end;
$$;

-- A new quote replaces one that is still waiting for an answer.
create function public.admin_send_service_quote(p_actor_id uuid, p_request_id uuid, p_client_id uuid, p_amount_cents bigint, p_summary text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare v_quote uuid; v_row public.service_messages;
begin
  if p_client_id is null then raise exception 'service_message_invalid' using errcode = 'P0001'; end if;
  perform 1 from public.service_requests where id = p_request_id and chat_open for update;
  if not found then raise exception 'service_request_unavailable' using errcode = 'P0001'; end if;
  select * into v_row from public.service_messages m where m.request_id = p_request_id and m.client_id = p_client_id;
  if not found then
    update public.service_quotes set status = 'replaced' where request_id = p_request_id and status = 'sent';
    insert into public.service_quotes (request_id, created_by, amount_cents, summary)
      values (p_request_id, p_actor_id, p_amount_cents, btrim(p_summary)) returning id into v_quote;
    insert into public.service_messages (request_id, sender, sender_user_id, kind, quote_id, client_id)
      values (p_request_id, 'team', p_actor_id, 'quote', v_quote, p_client_id) returning * into v_row;
    update public.service_requests set status = 'quoted' where id = p_request_id;
  end if;
  return app_private.service_message_json(v_row);
end;
$$;

-- The requests inbox: one page, with the counts for its tabs.
create function public.admin_list_service_requests(p_view text default 'open', p_query text default '', p_limit integer default 50, p_offset integer default 0) returns jsonb
language sql stable security definer set search_path = '' as $$
  with q as (
    select '%' || replace(replace(replace(lower(btrim(coalesce(p_query, ''))), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern
  ), scope as (
    select r.id, r.service_slug, r.status, r.created_at, r.contact_name, r.company_name, r.last_team_at, r.team_read_at, r.team_handled_at,
      u.email::text as email, p.avatar_path,
      coalesce(r.last_customer_at, r.created_at) as customer_at,
      greatest(r.created_at, r.last_customer_at, r.last_team_at) as active_at,
      r.status in ('done', 'closed') as finished
    from public.service_requests r
    left join auth.users u on u.id = r.user_id
    left join public.profiles p on p.user_id = r.user_id
    cross join q
    where q.pattern = '%%' or lower(r.contact_name) like q.pattern escape '\' or lower(r.company_name) like q.pattern escape '\'
      or lower(coalesce(u.email, '')) like q.pattern escape '\' or lower(coalesce(p.display_name, '')) like q.pattern escape '\'
  ), marked as (
    -- Also true for finished work when the customer writes again.
    select s.*, s.customer_at > coalesce(greatest(s.last_team_at, s.team_handled_at), '-infinity'::timestamptz) as needs_reply from scope s
  ), chosen as (
    select * from marked m where case p_view
      when 'reply' then m.needs_reply
      when 'waiting' then not m.finished and not m.needs_reply
      when 'done' then m.finished
      when 'all' then true
      else not m.finished or m.needs_reply end
  ), page as (
    -- People waiting for a reply come first, the longest wait on top.
    select * from chosen
    order by needs_reply desc, case when needs_reply then customer_at end asc, active_at desc, id
    limit least(greatest(coalesce(p_limit, 50), 1), 100) offset greatest(coalesce(p_offset, 0), 0)
  )
  select jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', x.id, 'slug', x.service_slug, 'status', x.status, 'createdAt', x.created_at, 'activeAt', x.active_at, 'customerAt', x.customer_at,
        'needsReply', x.needs_reply, 'unread', x.customer_at > coalesce(x.team_read_at, '-infinity'::timestamptz),
        'contactName', x.contact_name, 'companyName', x.company_name, 'email', x.email, 'avatarPath', x.avatar_path,
        'last', (
          select jsonb_build_object('sender', m.sender, 'kind', m.kind, 'body', left(m.body, 160), 'at', m.created_at)
          from public.service_messages m where m.request_id = x.id and m.kind <> 'status'
          order by m.created_at desc, m.seq desc limit 1
        )
      ) order by x.needs_reply desc, case when x.needs_reply then x.customer_at end asc, x.active_at desc, x.id) from page x
    ), '[]'::jsonb),
    'total', (select count(*) from chosen),
    'counts', (select jsonb_build_object(
      'reply', count(*) filter (where needs_reply), 'open', count(*) filter (where not finished or needs_reply),
      'waiting', count(*) filter (where not finished and not needs_reply),
      'done', count(*) filter (where finished), 'all', count(*)
    ) from marked)
  );
$$;

-- What the team needs to know about the person behind a request.
create function public.admin_service_request(p_request_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'userId', r.user_id, 'email', u.email, 'displayName', p.display_name, 'avatarPath', p.avatar_path, 'joinedAt', u.created_at,
    'phone', r.phone, 'adminNote', r.admin_note,
    'needsReply', coalesce(r.last_customer_at, r.created_at) > coalesce(greatest(r.last_team_at, r.team_handled_at), '-infinity'::timestamptz),
    'workspace', (select jsonb_build_object('id', c.id, 'name', c.name) from public.companies c where c.id = r.company_id),
    'others', coalesce((
      select jsonb_agg(jsonb_build_object('id', o.id, 'slug', o.service_slug, 'status', o.status, 'createdAt', o.created_at) order by o.created_at desc)
      from (select s.id, s.service_slug, s.status, s.created_at from public.service_requests s where s.user_id = r.user_id and s.id <> r.id order by s.created_at desc limit 10) o
    ), '[]'::jsonb)
  )
  from public.service_requests r
  left join auth.users u on u.id = r.user_id
  left join public.profiles p on p.user_id = r.user_id
  where r.id = p_request_id;
$$;

-- One "you have a new message" email per unread stretch. Answers true, and
-- records it, only when that side has read everything since the last email and
-- is not in the conversation right now.
create function public.claim_service_email(p_request_id uuid, p_to text) returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  if p_to = 'customer' then
    update public.service_requests set customer_emailed_at = now()
      where id = p_request_id
        and (customer_emailed_at is null or customer_emailed_at < customer_read_at)
        and (customer_read_at is null or customer_read_at < now() - interval '2 minutes');
  elsif p_to = 'team' then
    update public.service_requests set team_emailed_at = now()
      where id = p_request_id
        and (team_emailed_at is null or team_emailed_at < team_read_at)
        and (team_read_at is null or team_read_at < now() - interval '2 minutes');
  else
    return false;
  end if;
  return found;
end;
$$;

revoke all on function public.admin_send_service_message(uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;
revoke all on function public.admin_send_service_quote(uuid, uuid, uuid, bigint, text) from public, anon, authenticated;
revoke all on function public.admin_list_service_requests(text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_service_request(uuid) from public, anon, authenticated;
revoke all on function public.claim_service_email(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_send_service_message(uuid, uuid, uuid, text, jsonb) to service_role;
grant execute on function public.admin_send_service_quote(uuid, uuid, uuid, bigint, text) to service_role;
grant execute on function public.admin_list_service_requests(text, text, integer, integer) to service_role;
grant execute on function public.admin_service_request(uuid) to service_role;
grant execute on function public.claim_service_email(uuid, text) to service_role;
