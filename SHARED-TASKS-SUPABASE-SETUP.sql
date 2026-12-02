-- Shared Tasks v1: Working Life owns definitions; LifeLog submits completion events.
-- Run once in Supabase SQL Editor for the same project used by both apps.
create table if not exists public.shared_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 120),
  task_type text not null default 'task' check (task_type in ('task','habit')),
  schedule_text text,
  due_date date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists shared_tasks_user_active_idx on public.shared_tasks(user_id,is_active,created_at desc);

create table if not exists public.shared_task_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null references public.shared_tasks(id) on delete cascade,
  completed_at timestamptz not null default now(),
  local_date date not null,
  source_app text not null default 'lifelog' check (source_app in ('lifelog','working-life')),
  created_at timestamptz not null default now(),
  unique(task_id,local_date)
);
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
