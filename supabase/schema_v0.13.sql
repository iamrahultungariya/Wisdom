-- Market Snapshots + Market History for Wisdom Market Page
-- Written by PUT /api/market/snapshot (via Supabase service_role key)
-- Read by Wisdom frontend (public read-only, no personal data exposed)

create table if not exists public.market_snapshots (
  id text primary key,
  name text not null,
  value numeric not null,
  day_change_pct numeric not null,
  total_volume bigint not null default 0,
  source text not null default 'delayed',
  updated_at timestamptz not null,
  stocks jsonb not null default '[]'::jsonb,
  top_gainer jsonb,
  top_loser jsonb,
  news_flag text,
  received_at timestamptz not null default now()
);

alter table public.market_snapshots enable row level security;

drop policy if exists "Public read access for market_snapshots" on public.market_snapshots;
create policy "Public read access for market_snapshots"
  on public.market_snapshots
  for select
  to anon, authenticated
  using (true);

create table if not exists public.market_history (
  id bigint generated always as identity primary key,
  index_id text not null,
  value numeric not null,
  day_change_pct numeric not null,
  total_volume bigint not null default 0,
  source text not null default 'delayed',
  recorded_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (index_id, recorded_at)
);

alter table public.market_history enable row level security;

drop policy if exists "Public read access for market_history" on public.market_history;
create policy "Public read access for market_history"
  on public.market_history
  for select
  to anon, authenticated
  using (true);

create index if not exists idx_market_history_index_recorded
  on public.market_history (index_id, recorded_at desc);

do $$
begin
  alter publication supabase_realtime add table public.market_snapshots;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.market_history;
exception
  when duplicate_object then null;
end $$;
