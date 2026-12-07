-- Wisdom Personal OS — Supabase Schema v0.7 (X Post Count + Watch Later)
-- Run this in your Supabase SQL Editor (Dashboard -> SQL Editor -> New Query).
-- Safe to run on existing v0.6 databases (idempotent).

-- ============================================================================
-- 1. SOCIAL ACCOUNTS POST COUNT (X / Twitter)
-- ============================================================================
alter table public.social_accounts add column if not exists posts_count text;

-- ============================================================================
-- 2. WATCH LATER PLAYLISTS
-- ============================================================================
create table if not exists public.watch_later_playlists (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null default 'General',
  created_at bigint not null,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  deleted_at bigint
);

alter table public.watch_later_playlists add column if not exists category text not null default 'General';
alter table public.watch_later_playlists add column if not exists updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint;
alter table public.watch_later_playlists add column if not exists deleted_at bigint;

create index if not exists idx_watch_later_playlists_user_updated
  on public.watch_later_playlists (user_id, updated_at);

-- ============================================================================
-- 3. WATCH LATER ITEMS (YouTube Videos + Instagram Reels)
-- ============================================================================
create table if not exists public.watch_later_items (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  url text not null,
  platform text not null check (platform in ('youtube', 'instagram')),
  title text not null,
  thumbnail_url text,
  duration text,
  category text not null default 'General',
  playlist_id text,
  note text,
  watched boolean not null default false,
  created_at bigint not null,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  deleted_at bigint
);

alter table public.watch_later_items add column if not exists thumbnail_url text;
alter table public.watch_later_items add column if not exists duration text;
alter table public.watch_later_items add column if not exists category text not null default 'General';
alter table public.watch_later_items add column if not exists playlist_id text;
alter table public.watch_later_items add column if not exists note text;
alter table public.watch_later_items add column if not exists watched boolean not null default false;
alter table public.watch_later_items add column if not exists updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint;
alter table public.watch_later_items add column if not exists deleted_at bigint;

create index if not exists idx_watch_later_items_user_updated
  on public.watch_later_items (user_id, updated_at);

-- ============================================================================
-- 4. ROW LEVEL SECURITY
-- ============================================================================
alter table public.watch_later_playlists enable row level security;
alter table public.watch_later_items enable row level security;

drop policy if exists "Users manage own watch_later_playlists" on public.watch_later_playlists;
create policy "Users manage own watch_later_playlists"
  on public.watch_later_playlists for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own watch_later_items" on public.watch_later_items;
create policy "Users manage own watch_later_items"
  on public.watch_later_items for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ============================================================================
-- 5. REALTIME PUBLICATION
-- ============================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'watch_later_playlists'
  ) then
    alter publication supabase_realtime add table public.watch_later_playlists;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'watch_later_items'
  ) then
    alter publication supabase_realtime add table public.watch_later_items;
  end if;
end
$$;
