-- Wisdom Personal OS — Supabase Schema v0.11 (Vision Studio & Manifest)
-- Run this in your Supabase SQL Editor (Dashboard -> SQL Editor -> New Query).
-- Safe to run on existing v0.10 databases (idempotent).

-- ============================================================================
-- 1. VISION BOARDS
-- ============================================================================
create table if not exists public.vision_boards (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null default 'Dream Life',
  cover_color text not null default '#EEF0F2',
  viewport jsonb not null default '{"x": 80, "y": 60, "zoom": 1}'::jsonb,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  deleted_at bigint
);

create index if not exists idx_vision_boards_user
  on public.vision_boards (user_id, updated_at desc);

alter table public.vision_boards enable row level security;

drop policy if exists "Users manage own vision_boards" on public.vision_boards;
create policy "Users manage own vision_boards"
  on public.vision_boards for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ============================================================================
-- 2. VISION NODES (Canvas Elements & Timeline/Achievements)
-- ============================================================================
create table if not exists public.vision_nodes (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  board_id text not null references public.vision_boards(id) on delete cascade,
  type text not null check (type in ('sticky', 'richtext', 'image', 'audio', 'voicenote', 'goal', 'frame', 'link', 'drawing')),
  x double precision not null default 0,
  y double precision not null default 0,
  width double precision not null default 220,
  height double precision not null default 180,
  z_index integer not null default 1,
  locked boolean not null default false,
  frame_id text,
  timeline_stage text not null default 'working_on' check (timeline_stage in ('someday', 'this_year', 'next_90_days', 'working_on', 'achieved')),
  achieved_at bigint,
  linked_habit_ids jsonb not null default '[]'::jsonb,
  data jsonb not null default '{}'::jsonb,
  archived_at bigint,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  deleted_at bigint
);

create index if not exists idx_vision_nodes_board
  on public.vision_nodes (user_id, board_id, updated_at desc);

create index if not exists idx_vision_nodes_stage
  on public.vision_nodes (user_id, timeline_stage);

alter table public.vision_nodes enable row level security;

drop policy if exists "Users manage own vision_nodes" on public.vision_nodes;
create policy "Users manage own vision_nodes"
  on public.vision_nodes for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ============================================================================
-- 3. VISION EDGES (Canvas Connections)
-- ============================================================================
create table if not exists public.vision_edges (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  board_id text not null references public.vision_boards(id) on delete cascade,
  from_node_id text not null,
  to_node_id text not null,
  label text,
  style text not null default 'solid' check (style in ('solid', 'dashed')),
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  deleted_at bigint
);

create index if not exists idx_vision_edges_board
  on public.vision_edges (user_id, board_id);

alter table public.vision_edges enable row level security;

drop policy if exists "Users manage own vision_edges" on public.vision_edges;
create policy "Users manage own vision_edges"
  on public.vision_edges for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ============================================================================
-- 4. MANIFEST ENTRIES (Daily Journal & Future Self Letters)
-- ============================================================================
create table if not exists public.manifest_entries (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date text not null,
  mode text not null check (mode in ('morning', 'night', 'free')),
  method text not null check (method in ('scripting', 'gratitude', 'affirmations', 'future_self', 'intention', 'reflection', 'free_writing')),
  prompts jsonb not null default '[]'::jsonb,
  body text not null default '',
  word_count integer not null default 0,
  linked_vision_node_id text,
  unlock_at bigint,
  is_locked_letter boolean not null default false,
  archived_at bigint,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  deleted_at bigint
);

create index if not exists idx_manifest_entries_user_date
  on public.manifest_entries (user_id, date desc);

alter table public.manifest_entries enable row level security;

drop policy if exists "Users manage own manifest_entries" on public.manifest_entries;
create policy "Users manage own manifest_entries"
  on public.manifest_entries for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ============================================================================
-- 5. PERSONAL AFFIRMATIONS
-- ============================================================================
create table if not exists public.affirmations (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null,
  category text not null default 'Mindset',
  audio_asset_id text,
  is_favorite boolean not null default false,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  deleted_at bigint
);

create index if not exists idx_affirmations_user
  on public.affirmations (user_id, created_at desc);

alter table public.affirmations enable row level security;

drop policy if exists "Users manage own affirmations" on public.affirmations;
create policy "Users manage own affirmations"
  on public.affirmations for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ============================================================================
-- 6. PRIVATE MEDIA STORAGE BUCKET (Optional Vision/Manifest Images & Audio)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('wisdom-media', 'wisdom-media', false)
on conflict (id) do nothing;

drop policy if exists "Users manage own wisdom-media objects" on storage.objects;
create policy "Users manage own wisdom-media objects"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'wisdom-media' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'wisdom-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ============================================================================
-- 7. ENABLE SUPABASE REALTIME FOR VISION & MANIFEST TABLES
-- ============================================================================
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'vision_boards',
    'vision_nodes',
    'vision_edges',
    'manifest_entries',
    'affirmations'
  ] loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;
