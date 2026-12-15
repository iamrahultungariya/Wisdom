-- Phase 1 & 2: Money Categories + Habit Tracker tables with cross-device RLS + Realtime
create table if not exists public.money_categories (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  icon text not null,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  primary key (user_id, id)
);

alter table public.money_categories add column if not exists deleted_at bigint;
alter table public.money_categories enable row level security;

drop policy if exists "Users can manage own money_categories" on public.money_categories;
create policy "Users can manage own money_categories"
  on public.money_categories
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_money_categories_user_updated on public.money_categories (user_id, updated_at);

create table if not exists public.habits (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  full_target text not null,
  lite_target text not null,
  time_of_day text not null default 'anytime',
  archived boolean not null default false,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  primary key (user_id, id)
);

alter table public.habits add column if not exists time_of_day text not null default 'anytime';
alter table public.habits add column if not exists archived boolean not null default false;
alter table public.habits add column if not exists deleted_at bigint;
alter table public.habits enable row level security;

drop policy if exists "Users can manage own habits" on public.habits;
create policy "Users can manage own habits"
  on public.habits
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_habits_user_updated on public.habits (user_id, updated_at);

create table if not exists public.habit_logs (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  habit_id text not null,
  date text not null,
  level text not null,
  skip_reason text,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  primary key (user_id, id)
);

alter table public.habit_logs add column if not exists skip_reason text;
alter table public.habit_logs add column if not exists deleted_at bigint;
alter table public.habit_logs enable row level security;

drop policy if exists "Users can manage own habit_logs" on public.habit_logs;
create policy "Users can manage own habit_logs"
  on public.habit_logs
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_habit_logs_user_updated on public.habit_logs (user_id, updated_at);
create index if not exists idx_habit_logs_user_date on public.habit_logs (user_id, date);

do $$
begin
  alter publication supabase_realtime add table public.money_categories;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.habits;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.habit_logs;
exception
  when duplicate_object then null;
end $$;

notify pgrst, 'reload schema';
