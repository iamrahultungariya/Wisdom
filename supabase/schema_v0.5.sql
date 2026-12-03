-- Wisdom Personal OS — Supabase Schema v0.5 (Cross-Device Sync + Social Accounts + RLS + Realtime)
-- Run this in your Supabase SQL Editor (Dashboard -> SQL Editor -> New Query).
-- Safe to run on both fresh projects and existing v0.1-v0.4 databases (idempotent).

-- ============================================================================
-- 1. TRANSACTIONS
-- ============================================================================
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
  created_at bigint not null,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  deleted_at bigint
);

alter table public.transactions add column if not exists updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint;
alter table public.transactions add column if not exists deleted_at bigint;

create index if not exists idx_transactions_user_updated on public.transactions (user_id, updated_at);

-- ============================================================================
-- 2. SCHEDULE BLOCKS
-- ============================================================================
create table if not exists public.schedule_blocks (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  date text not null,
  start_time text not null,
  duration_minutes integer check (duration_minutes is null or duration_minutes >= 5),
  completed boolean not null default false,
  notes text,
  created_at bigint not null,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  deleted_at bigint
);

alter table public.schedule_blocks alter column duration_minutes drop not null;
alter table public.schedule_blocks drop constraint if exists schedule_blocks_duration_minutes_check;
alter table public.schedule_blocks add constraint schedule_blocks_duration_minutes_check
  check (duration_minutes is null or duration_minutes >= 5);
alter table public.schedule_blocks add column if not exists updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint;
alter table public.schedule_blocks add column if not exists deleted_at bigint;

create index if not exists idx_schedule_blocks_user_updated on public.schedule_blocks (user_id, updated_at);

-- ============================================================================
-- 3. CALENDAR PLANS
-- ============================================================================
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
  created_at bigint not null,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  deleted_at bigint
);

alter table public.calendar_plans add column if not exists updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint;
alter table public.calendar_plans add column if not exists deleted_at bigint;

create index if not exists idx_calendar_plans_user_updated on public.calendar_plans (user_id, updated_at);

-- ============================================================================
-- 4. SOCIAL ACCOUNTS (New in v0.5 — Instagram, X, YouTube, Threads)
-- ============================================================================
create table if not exists public.social_accounts (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('instagram', 'x', 'youtube', 'threads')),
  profile_url text not null,
  username text not null,
  display_name text not null,
  bio text not null default '',
  avatar_url text,
  banner_url text,
  followers_count text,
  fetched_at bigint not null,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint
);

create index if not exists idx_social_accounts_user_updated on public.social_accounts (user_id, updated_at);

-- ============================================================================
-- 5. POSTS (Updated in v0.5: instagram/threads platforms + social_account_id)
-- ============================================================================
create table if not exists public.posts (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  content text not null default '',
  status text not null check (status in ('idea', 'draft', 'scheduled', 'published')),
  platform text not null,
  scheduled_date text,
  social_account_id text,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint
);

alter table public.posts add column if not exists social_account_id text;
alter table public.posts add column if not exists deleted_at bigint;
alter table public.posts drop constraint if exists posts_platform_check;
alter table public.posts add constraint posts_platform_check
  check (platform in ('x', 'instagram', 'youtube', 'threads', 'linkedin', 'blog', 'other'));

create index if not exists idx_posts_user_updated on public.posts (user_id, updated_at);

-- ============================================================================
-- 6. ROW LEVEL SECURITY (Strict authenticated ownership)
-- ============================================================================
alter table public.transactions enable row level security;
alter table public.schedule_blocks enable row level security;
alter table public.calendar_plans enable row level security;
alter table public.social_accounts enable row level security;
alter table public.posts enable row level security;

-- Drop legacy policies if upgrading from v0.1-v0.4
drop policy if exists "Users manage own transactions" on public.transactions;
drop policy if exists "Users manage own schedule_blocks" on public.schedule_blocks;
drop policy if exists "Users manage own calendar_plans" on public.calendar_plans;
drop policy if exists "Users manage own posts" on public.posts;
drop policy if exists "Users manage own social_accounts" on public.social_accounts;

create policy "Users manage own transactions"
  on public.transactions for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own schedule_blocks"
  on public.schedule_blocks for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own calendar_plans"
  on public.calendar_plans for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own social_accounts"
  on public.social_accounts for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own posts"
  on public.posts for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ============================================================================
-- 7. REALTIME PUBLICATION (Cross-device instant sync)
-- ============================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'transactions'
  ) then
    alter publication supabase_realtime add table public.transactions;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'schedule_blocks'
  ) then
    alter publication supabase_realtime add table public.schedule_blocks;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'calendar_plans'
  ) then
    alter publication supabase_realtime add table public.calendar_plans;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'social_accounts'
  ) then
    alter publication supabase_realtime add table public.social_accounts;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'posts'
  ) then
    alter publication supabase_realtime add table public.posts;
  end if;
end
$$;
