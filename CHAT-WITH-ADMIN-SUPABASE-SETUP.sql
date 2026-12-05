-- Learning Life: secure one-to-one user ↔ central-admin support chat.
-- Run once in the existing Supabase project. This does not reset or modify existing app records.

create table if not exists public.learning_life_support_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.learning_life_support_admins enable row level security;
drop policy if exists "Support admins can read own admin grant" on public.learning_life_support_admins;
create policy "Support admins can read own admin grant"
  on public.learning_life_support_admins for select to authenticated
  using (user_id = auth.uid());
revoke all on public.learning_life_support_admins from anon, authenticated;
grant select on public.learning_life_support_admins to authenticated;

create or replace function public.is_learning_life_support_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.learning_life_support_admins a
    where a.user_id = auth.uid()
  );
$$;
revoke all on function public.is_learning_life_support_admin() from public, anon;
grant execute on function public.is_learning_life_support_admin() to authenticated;

create table if not exists public.learning_life_support_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  display_name text not null default 'Learning Life user',
  user_email text not null default '',
  status text not null default 'open' check (status in ('open','resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);
create index if not exists learning_life_support_conversations_recent
  on public.learning_life_support_conversations(last_message_at desc);
create or replace function public.set_learning_life_support_owner_email()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  new.user_email := coalesce(auth.jwt() ->> 'email', '');
  return new;
end;
$$;
revoke all on function public.set_learning_life_support_owner_email() from public, anon, authenticated;
drop trigger if exists trg_set_learning_life_support_owner_email on public.learning_life_support_conversations;
create trigger trg_set_learning_life_support_owner_email
  before insert on public.learning_life_support_conversations
  for each row execute function public.set_learning_life_support_owner_email();
alter table public.learning_life_support_conversations enable row level security;
drop policy if exists "Users and support admins can view support conversations" on public.learning_life_support_conversations;
create policy "Users and support admins can view support conversations"
  on public.learning_life_support_conversations for select to authenticated
  using (user_id = auth.uid() or public.is_learning_life_support_admin());
drop policy if exists "Users can start their own support conversation" on public.learning_life_support_conversations;
create policy "Users can start their own support conversation"
  on public.learning_life_support_conversations for insert to authenticated
  with check (user_id = auth.uid());
revoke all on public.learning_life_support_conversations from anon, authenticated;
grant select, insert on public.learning_life_support_conversations to authenticated;

create table if not exists public.learning_life_support_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.learning_life_support_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_role text not null check (sender_role in ('user','admin')),
  body text not null default '' check (length(body) <= 4000),
  attachment_path text,
  attachment_name text,
  created_at timestamptz not null default now(),
  delivered_at timestamptz not null default now(),
  read_at timestamptz,
  constraint learning_life_support_message_content check (length(trim(body)) > 0 or attachment_path is not null)
);
create index if not exists learning_life_support_messages_thread
  on public.learning_life_support_messages(conversation_id, created_at);
alter table public.learning_life_support_messages enable row level security;
drop policy if exists "Conversation members and support admins can read messages" on public.learning_life_support_messages;
create policy "Conversation members and support admins can read messages"
  on public.learning_life_support_messages for select to authenticated
  using (
    exists (
      select 1 from public.learning_life_support_conversations c
      where c.id = conversation_id
        and (c.user_id = auth.uid() or public.is_learning_life_support_admin())
    )
  );
drop policy if exists "Conversation members can send messages with their own role" on public.learning_life_support_messages;
create policy "Conversation members can send messages with their own role"
  on public.learning_life_support_messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.learning_life_support_conversations c
      where c.id = conversation_id
        and (
          (sender_role = 'user' and c.user_id = auth.uid())
          or (sender_role = 'admin' and public.is_learning_life_support_admin())
        )
    )
  );
revoke all on public.learning_life_support_messages from anon, authenticated;
grant select, insert on public.learning_life_support_messages to authenticated;

create or replace function public.touch_learning_life_support_conversation()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  update public.learning_life_support_conversations
     set last_message_at = new.created_at,
         updated_at = now(),
         status = 'open'
   where id = new.conversation_id;
  return new;
end;
$$;
revoke all on function public.touch_learning_life_support_conversation() from public, anon, authenticated;
drop trigger if exists trg_touch_learning_life_support_conversation on public.learning_life_support_messages;
create trigger trg_touch_learning_life_support_conversation
  after insert on public.learning_life_support_messages
  for each row execute function public.touch_learning_life_support_conversation();

create or replace function public.mark_learning_life_support_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if not exists (
    select 1 from public.learning_life_support_conversations c
    where c.id = p_conversation_id
      and (c.user_id = auth.uid() or public.is_learning_life_support_admin())
  ) then
    raise exception 'You do not have access to this conversation.';
  end if;
  update public.learning_life_support_messages
     set read_at = now()
   where conversation_id = p_conversation_id
     and sender_id <> auth.uid()
     and read_at is null;
end;
$$;
revoke all on function public.mark_learning_life_support_read(uuid) from public, anon;
grant execute on function public.mark_learning_life_support_read(uuid) to authenticated;

create or replace function public.set_learning_life_support_status(p_conversation_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if not public.is_learning_life_support_admin() then
    raise exception 'Only the support administrator can change conversation status.';
  end if;
  if p_status not in ('open','resolved') then
    raise exception 'Invalid conversation status.';
  end if;
  update public.learning_life_support_conversations
     set status = p_status, updated_at = now()
   where id = p_conversation_id;
end;
$$;
revoke all on function public.set_learning_life_support_status(uuid, text) from public, anon;
grant execute on function public.set_learning_life_support_status(uuid, text) to authenticated;

-- Private storage for user/admin screenshots. Files are stored under: conversation_id/auth_user_id/file.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('learning-life-support', 'learning-life-support', false, 5242880,
        array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Support participants can view conversation attachments" on storage.objects;
create policy "Support participants can view conversation attachments"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'learning-life-support'
    and exists (
      select 1 from public.learning_life_support_conversations c
      where c.id::text = (storage.foldername(name))[1]
        and (c.user_id = auth.uid() or public.is_learning_life_support_admin())
    )
  );
drop policy if exists "Support participants can upload their own attachments" on storage.objects;
create policy "Support participants can upload their own attachments"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'learning-life-support'
    and (storage.foldername(name))[2] = auth.uid()::text
    and exists (
      select 1 from public.learning_life_support_conversations c
      where c.id::text = (storage.foldername(name))[1]
        and (c.user_id = auth.uid() or public.is_learning_life_support_admin())
    )
  );

-- Enable Realtime updates. Existing publication/table entries are left intact.
do $$ begin
  alter publication supabase_realtime add table public.learning_life_support_conversations;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.learning_life_support_messages;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- No existing Learning Life, LifeLog, wallet, or work-session rows are deleted or changed.

-- Ask the Supabase REST API to refresh its table/function schema cache.
notify pgrst, 'reload schema';
