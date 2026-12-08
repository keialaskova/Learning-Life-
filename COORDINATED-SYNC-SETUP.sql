-- Coordinated Learning Life + LifeLog sync additions.
-- Run once in Supabase SQL Editor for the project used by both apps.

create table if not exists public.shared_wallets (
  user_id uuid not null references auth.users(id) on delete cascade,
  wallet_id text not null,
  name text not null check (length(trim(name)) > 0),
  icon text not null default '👛',
  status text not null default 'active' check (status in ('active','archived','deleted')),
  aliases text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, wallet_id)
);
alter table public.shared_wallets drop constraint if exists shared_wallets_status_check;
alter table public.shared_wallets add constraint shared_wallets_status_check check (status in ('active','archived','deleted'));
create unique index if not exists shared_wallets_unique_active_name
  on public.shared_wallets (user_id, lower(name)) where status = 'active';
create index if not exists shared_wallets_user_updated on public.shared_wallets(user_id, updated_at desc);
alter table public.shared_wallets enable row level security;
drop policy if exists "Users can read own shared wallets" on public.shared_wallets;
create policy "Users can read own shared wallets" on public.shared_wallets for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert own shared wallets" on public.shared_wallets;
create policy "Users can insert own shared wallets" on public.shared_wallets for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update own shared wallets" on public.shared_wallets;
create policy "Users can update own shared wallets" on public.shared_wallets for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own shared wallets" on public.shared_wallets;
create policy "Users can delete own shared wallets" on public.shared_wallets for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.shared_wallets to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.shared_wallets;
exception when duplicate_object then null; when undefined_object then null; end $$;

create table if not exists public.shared_work_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id text not null,
  time_in timestamptz not null,
  time_out timestamptz,
  note text not null default '',
  status text not null default 'active' check (status in ('active','completed','deleted')),
  updated_at timestamptz not null default now(),
  reset_marker_id text,
  primary key (user_id, session_id),
  check (time_out is null or time_out > time_in)
);
create index if not exists shared_work_sessions_user_time on public.shared_work_sessions(user_id, time_in desc);
create unique index if not exists shared_work_sessions_one_active_per_user
  on public.shared_work_sessions(user_id) where status = 'active';

-- When the account-reset setup has been installed, serialize work-session writes with resets.
DO $$
BEGIN
  IF to_regprocedure('public.lock_account_sync_writes()') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS trg_lock_shared_work_sessions_writes ON public.shared_work_sessions';
    EXECUTE 'CREATE TRIGGER trg_lock_shared_work_sessions_writes BEFORE INSERT OR UPDATE OR DELETE ON public.shared_work_sessions FOR EACH STATEMENT EXECUTE FUNCTION public.lock_account_sync_writes()';
  END IF;
END;
$$;
alter table public.shared_work_sessions enable row level security;
drop policy if exists "Users can read own work sessions" on public.shared_work_sessions;
create policy "Users can read own work sessions" on public.shared_work_sessions for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert own work sessions" on public.shared_work_sessions;
create policy "Users can insert own work sessions" on public.shared_work_sessions for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update own work sessions" on public.shared_work_sessions;
create policy "Users can update own work sessions" on public.shared_work_sessions for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own work sessions" on public.shared_work_sessions;
create policy "Users can delete own work sessions" on public.shared_work_sessions for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.shared_work_sessions to authenticated;

-- Prevent an offline LifeLog copy from restoring pre-reset sessions after a reset.
create or replace function public.enforce_shared_work_session_reset_marker()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_marker text;
begin
  select payload ->> 'id' into v_marker
    from public.user_app_data
   where user_id = new.user_id and app_id = 'lifelog'
     and data_key = '__account_reset_marker_v1__';
  if v_marker is not null and new.reset_marker_id is distinct from v_marker then
    raise exception 'This device has not applied the latest LifeLog reset. Reload and sign in again before syncing work sessions.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_shared_work_session_reset_marker on public.shared_work_sessions;
create trigger trg_enforce_shared_work_session_reset_marker
  before insert or update on public.shared_work_sessions
  for each row execute function public.enforce_shared_work_session_reset_marker();
revoke all on function public.enforce_shared_work_session_reset_marker() from public, anon, authenticated;

do $$ begin
  alter publication supabase_realtime add table public.shared_work_sessions;
exception when duplicate_object then null; when undefined_object then null; end $$;
