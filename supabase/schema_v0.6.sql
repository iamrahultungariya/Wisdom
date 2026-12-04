-- Wisdom Personal OS — Supabase Schema v0.6 (YouTube Scripts + Streak View)
-- Run this in your Supabase SQL Editor (Dashboard -> SQL Editor -> New Query).
-- Safe to run on existing v0.5 databases (idempotent).

-- ============================================================================
-- 1. YOUTUBE SCRIPTS (New in v0.6)
-- ============================================================================
create table if not exists public.youtube_scripts (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  script text not null default '',
  timestamps jsonb not null default '[]'::jsonb,
  status text not null check (status in ('idea', 'scripting', 'filming', 'editing', 'scheduled', 'published')),
  scheduled_date text,
  social_account_id text,
  created_at bigint not null,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  deleted_at bigint
);

alter table public.youtube_scripts add column if not exists description text not null default '';
alter table public.youtube_scripts add column if not exists script text not null default '';
alter table public.youtube_scripts add column if not exists timestamps jsonb not null default '[]'::jsonb;
alter table public.youtube_scripts add column if not exists scheduled_date text;
alter table public.youtube_scripts add column if not exists social_account_id text;
alter table public.youtube_scripts add column if not exists updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint;
alter table public.youtube_scripts add column if not exists deleted_at bigint;

create index if not exists idx_youtube_scripts_user_updated
  on public.youtube_scripts (user_id, updated_at);

-- ============================================================================
-- 2. ROW LEVEL SECURITY (Strict authenticated ownership)
-- ============================================================================
alter table public.youtube_scripts enable row level security;

drop policy if exists "Users manage own youtube_scripts" on public.youtube_scripts;

create policy "Users manage own youtube_scripts"
  on public.youtube_scripts for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ============================================================================
-- 3. REALTIME PUBLICATION (Cross-device instant sync)
-- ============================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'youtube_scripts'
  ) then
    alter publication supabase_realtime add table public.youtube_scripts;
  end if;
end
$$;

-- ============================================================================
-- 4. OPTIONAL STREAK VIEW (Derived from schedule_blocks; no extra table needed)
--    Qualifies a scheduled day if total_tasks >= 1 AND completed / total >= 0.40
-- ============================================================================
create or replace view public.daily_streak_days
with (security_invoker = true) as
select
  user_id,
  date,
  count(*)::int as total_tasks,
  count(*) filter (where completed)::int as completed_tasks,
  (
    count(*) >= 1
    and (count(*) filter (where completed))::numeric / count(*)::numeric >= 0.40
  ) as qualified
from public.schedule_blocks
where deleted_at is null
group by user_id, date;
