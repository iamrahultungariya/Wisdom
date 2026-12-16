-- Market v2: Picks, Shree25 vs Nifty comparison, Rebalance History, Circuit/Alert Notifications

alter table public.market_snapshots
  add column if not exists open_value numeric,
  add column if not exists normalized_value numeric,
  add column if not exists nifty_value numeric,
  add column if not exists nifty_normalized numeric,
  add column if not exists nifty_day_change_pct numeric;

alter table public.market_history
  add column if not exists normalized_value numeric,
  add column if not exists nifty_value numeric,
  add column if not exists nifty_normalized numeric,
  add column if not exists nifty_day_change_pct numeric;

create table if not exists public.market_picks (
  date text not null,
  rank int not null,
  symbol text not null,
  name text not null,
  sector text,
  current_price numeric not null,
  price_time timestamptz not null,
  reason text not null,
  buy_low numeric not null,
  buy_high numeric not null,
  target_low numeric not null,
  target_high numeric not null,
  stop_loss numeric not null,
  risk_reward numeric not null,
  conviction text not null,
  chase_warning boolean not null default false,
  gap_pct numeric,
  volume_multiple numeric,
  status text not null default 'pending',
  exit_price numeric,
  result_pct numeric,
  market_context text,
  updated_at timestamptz not null default now(),
  primary key (date, rank)
);

alter table public.market_picks enable row level security;

drop policy if exists "Public read access for market_picks" on public.market_picks;
create policy "Public read access for market_picks"
  on public.market_picks
  for select
  to anon, authenticated
  using (true);

create index if not exists idx_market_picks_date on public.market_picks (date desc, rank asc);

create table if not exists public.market_rebalances (
  date text not null,
  index_id text not null,
  stocks_out jsonb not null default '[]'::jsonb,
  stocks_in jsonb not null default '[]'::jsonb,
  note text,
  updated_at timestamptz not null default now(),
  primary key (date, index_id)
);

alter table public.market_rebalances enable row level security;

drop policy if exists "Public read access for market_rebalances" on public.market_rebalances;
create policy "Public read access for market_rebalances"
  on public.market_rebalances
  for select
  to anon, authenticated
  using (true);

create index if not exists idx_market_rebalances_date on public.market_rebalances (date desc);

create table if not exists public.market_alerts (
  id text primary key,
  symbol text not null,
  name text not null,
  index_id text not null,
  type text not null,
  price numeric not null,
  day_change_pct numeric not null,
  message text not null,
  created_at timestamptz not null,
  is_read boolean not null default false
);

alter table public.market_alerts enable row level security;

drop policy if exists "Public read access for market_alerts" on public.market_alerts;
create policy "Public read access for market_alerts"
  on public.market_alerts
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public mark-read for market_alerts" on public.market_alerts;
create policy "Public mark-read for market_alerts"
  on public.market_alerts
  for update
  to anon, authenticated
  using (true)
  with check (true);

create index if not exists idx_market_alerts_created on public.market_alerts (created_at desc);

do $$
begin
  alter publication supabase_realtime add table public.market_picks;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.market_rebalances;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.market_alerts;
exception
  when duplicate_object then null;
end $$;
