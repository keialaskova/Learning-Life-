-- Shared Tasks v2: Learning Life owns definitions; LifeLog records completions.
-- Safe to run more than once. Run after (or before) RESET-DATA-SUPABASE-SETUP.sql.
create table if not exists public.shared_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 120),
  task_type text not null default 'task' check (task_type in ('task','habit')),
  schedule_text text,
  due_date date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reset_marker_id text
);
create table if not exists public.shared_task_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null references public.shared_tasks(id) on delete cascade,
  completed_at timestamptz not null default now(),
  local_date date not null,
  source_app text not null default 'lifelog' check (source_app in ('lifelog','working-life')),
  created_at timestamptz not null default now(),
  reset_marker_id text,
  unique(task_id,local_date)
);

alter table public.shared_tasks add column if not exists reset_marker_id text;
alter table public.shared_task_completions add column if not exists reset_marker_id text;
alter table public.shared_tasks add column if not exists legacy_source_key text;
alter table public.shared_tasks add column if not exists legacy_source_id text;
alter table public.shared_tasks add column if not exists legacy_snapshot jsonb not null default '{}'::jsonb;
create unique index if not exists shared_tasks_legacy_source_uidx
  on public.shared_tasks(user_id, legacy_source_key, legacy_source_id);
create index if not exists shared_tasks_user_active_idx on public.shared_tasks(user_id,is_active,created_at desc);
create index if not exists shared_task_completions_user_date_idx on public.shared_task_completions(user_id,local_date desc);

alter table public.shared_tasks enable row level security;
alter table public.shared_task_completions enable row level security;
drop policy if exists "Users manage their own shared tasks" on public.shared_tasks;
create policy "Users manage their own shared tasks" on public.shared_tasks
 for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage their own task completions" on public.shared_task_completions;
create policy "Users manage their own task completions" on public.shared_task_completions
 for all to authenticated using (auth.uid() = user_id) with check (
   auth.uid() = user_id and exists (
     select 1 from public.shared_tasks t where t.id = task_id and t.user_id = auth.uid()
   )
 );
grant select,insert,update,delete on public.shared_tasks to authenticated;
grant select,insert,update,delete on public.shared_task_completions to authenticated;

-- Prevent old/offline clients from recreating task rows or completions after a reset.
create or replace function public.enforce_shared_task_reset_marker()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_app text;
  v_marker text;
begin
  if TG_TABLE_NAME = 'shared_tasks' then
    v_app := 'working-life';
  else
    v_app := coalesce(NEW.source_app, 'lifelog');
  end if;
  select payload ->> 'id' into v_marker
    from public.user_app_data
   where user_id = NEW.user_id and app_id = v_app
     and data_key = '__account_reset_marker_v1__';
  if v_marker is not null and NEW.reset_marker_id is distinct from v_marker then
    raise exception 'This device has not applied the latest % reset. Reload and sign in again before syncing.', v_app;
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_enforce_shared_tasks_reset_marker on public.shared_tasks;
create trigger trg_enforce_shared_tasks_reset_marker
  before insert or update on public.shared_tasks
  for each row execute function public.enforce_shared_task_reset_marker();
drop trigger if exists trg_enforce_shared_task_completions_reset_marker on public.shared_task_completions;
create trigger trg_enforce_shared_task_completions_reset_marker
  before insert or update on public.shared_task_completions
  for each row execute function public.enforce_shared_task_reset_marker();
revoke all on function public.enforce_shared_task_reset_marker() from public, anon, authenticated;

-- Serialize task writes with the account reset RPC when it is installed.
create or replace function public.lock_account_sync_writes()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform pg_advisory_xact_lock(16789, 9001);
  return null;
end;
$$;
drop trigger if exists trg_lock_shared_tasks_writes on public.shared_tasks;
create trigger trg_lock_shared_tasks_writes
  before insert or update or delete on public.shared_tasks
  for each statement execute function public.lock_account_sync_writes();
drop trigger if exists trg_lock_shared_task_completions_writes on public.shared_task_completions;
create trigger trg_lock_shared_task_completions_writes
  before insert or update or delete on public.shared_task_completions
  for each statement execute function public.lock_account_sync_writes();
revoke all on function public.lock_account_sync_writes() from public, anon, authenticated;

do $$ begin
  alter publication supabase_realtime add table public.shared_tasks;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.shared_task_completions;
exception when duplicate_object then null; when undefined_object then null; end $$;
