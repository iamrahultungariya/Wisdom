-- Wisdom Personal OS — Supabase Schema (with Row Level Security)
-- Run this in Supabase SQL Editor when ready to enable cloud sync.

create table if not exists public.transactions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('credit', 'debit')),
  amount_in_paise bigint not null check (amount_in_paise > 0),
  account text not null check (account in ('bank', 'cash')),
  note text not null,
  category text not null,
  date text not null,
  linked_plan_id text,
  created_at bigint not null
);

create table if not exists public.schedule_blocks (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  date text not null,
  start_time text not null,
  duration_minutes integer not null check (duration_minutes >= 5),
  completed boolean not null default false,
  notes text,
  created_at bigint not null
);

create table if not exists public.calendar_plans (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  date text not null,
  kind text not null check (kind in ('event', 'milestone', 'expected_payment')),
  expected_amount_in_paise bigint,
  expected_type text check (expected_type in ('credit', 'debit')),
  completed boolean not null default false,
  notes text,
  created_at bigint not null
);

create table if not exists public.posts (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  content text not null default '',
  status text not null check (status in ('idea', 'draft', 'scheduled', 'published')),
  platform text not null check (platform in ('x', 'linkedin', 'youtube', 'blog', 'other')),
  scheduled_date text,
  created_at bigint not null,
  updated_at bigint not null
);

alter table public.transactions enable row level security;
alter table public.schedule_blocks enable row level security;
alter table public.calendar_plans enable row level security;
alter table public.posts enable row level security;

create policy "Users manage own transactions"
  on public.transactions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own schedule_blocks"
  on public.schedule_blocks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own calendar_plans"
  on public.calendar_plans for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own posts"
  on public.posts for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
