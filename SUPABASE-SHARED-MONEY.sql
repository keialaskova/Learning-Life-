-- Run once in Supabase Dashboard > SQL Editor for the project used by both apps.
create table if not exists public.shared_money_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  origin_app text not null check (origin_app in ('lifelog','working-life')),
  origin_transaction_id text not null,
  kind text not null check (kind in ('income','expense','transfer')),
  description text not null default '',
  amount numeric(14,2) not null check (amount > 0),
  wallet text not null default '',
  from_wallet text not null default '',
  to_wallet text not null default '',
  transaction_date date not null default current_date,
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  unique (user_id, origin_app, origin_transaction_id)
);
alter table public.shared_money_transactions add column if not exists is_deleted boolean not null default false;
alter table public.shared_money_transactions enable row level security;
drop policy if exists "Users can read own shared money" on public.shared_money_transactions;
create policy "Users can read own shared money" on public.shared_money_transactions
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert own shared money" on public.shared_money_transactions;
create policy "Users can insert own shared money" on public.shared_money_transactions
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update own shared money" on public.shared_money_transactions;
create policy "Users can update own shared money" on public.shared_money_transactions
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own shared money" on public.shared_money_transactions;
create policy "Users can delete own shared money" on public.shared_money_transactions
  for delete to authenticated using (auth.uid() = user_id);
-- Enable Realtime for immediate updates across the two apps.
do $$ begin
  alter publication supabase_realtime add table public.shared_money_transactions;
exception when duplicate_object then null;
when undefined_object then null;
end $$;
