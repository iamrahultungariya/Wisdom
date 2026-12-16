import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { RefreshIcon, SearchIcon } from '../../components/icons/Icons'
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabase'
import { LocalPaperTrade } from './LocalPaperTrade'
import { MarketChart } from './MarketChart'
import type {
  ChartMode,
  MarketAlert,
  MarketHistoryPoint,
  MarketPick,
  MarketRebalance,
  MarketSnapshot,
  MarketStock,
  MarketTab,
  TimeframeKey,
} from './marketTypes'

const TIMEFRAME_MS: Record<TimeframeKey, number | null> = {
  '24H': 24 * 60 * 60 * 1000,
  '7D': 7 * 24 * 60 * 60 * 1000,
  '30D': 30 * 24 * 60 * 60 * 1000,
  ALL: null,
}

type SortKey = 'symbol' | 'price' | 'day_change_pct' | 'volume'

function formatUpdatedTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Unknown'
  return date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

function formatUpdatedDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function getIstDateKey(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
}

function formatCompactVolume(vol: number): string {
  if (!Number.isFinite(vol)) return '0'
  if (vol >= 1e7) return `${(vol / 1e7).toFixed(2)} Cr`
  if (vol >= 1e5) return `${(vol / 1e5).toFixed(2)} L`
  if (vol >= 1e3) return `${(vol / 1e3).toFixed(1)} K`
  return vol.toLocaleString('en-IN')
}

function formatPrice(n: number): string {
  return n.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

const ALERT_TYPE_LABELS: Record<MarketAlert['type'], string> = {
  upper_circuit: 'Upper Circuit',
  lower_circuit: 'Lower Circuit',
  range_break: 'Range Break',
  result: 'Result',
  big_news: 'Big News',
  volume_spike: 'Volume Spike',
}

async function fetchMarketBundle(): Promise<{
  snapshots: MarketSnapshot[]
  history: MarketHistoryPoint[]
  picks: MarketPick[]
  rebalances: MarketRebalance[]
  alerts: MarketAlert[]
  fetchedAtMs: number
}> {
  const supabase = getSupabaseClient()
  if (!supabase) {
    return {
      snapshots: [],
      history: [],
      picks: [],
      rebalances: [],
      alerts: [],
      fetchedAtMs: 0,
    }
  }

  const [snapRes, histRes, picksRes, rebRes, alertRes] = await Promise.all([
    supabase
      .from('market_snapshots')
      .select(
        'id, name, value, open_value, normalized_value, day_change_pct, total_volume, source, updated_at, stocks, top_gainer, top_loser, news_flag, nifty_value, nifty_normalized, nifty_day_change_pct, received_at',
      )
      .order('id', { ascending: true }),
    supabase
      .from('market_history')
      .select(
        'id, index_id, value, normalized_value, day_change_pct, total_volume, source, nifty_value, nifty_normalized, nifty_day_change_pct, recorded_at',
      )
      .order('recorded_at', { ascending: true })
      .limit(2000),
    supabase
      .from('market_picks')
      .select(
        'date, rank, symbol, name, sector, current_price, price_time, reason, buy_low, buy_high, target_low, target_high, stop_loss, risk_reward, conviction, chase_warning, gap_pct, volume_multiple, status, exit_price, result_pct, market_context, updated_at',
      )
      .order('date', { ascending: false })
      .order('rank', { ascending: true })
      .limit(150),
    supabase
      .from('market_rebalances')
      .select('date, index_id, stocks_out, stocks_in, note, updated_at')
      .order('date', { ascending: false })
      .limit(50),
    supabase
      .from('market_alerts')
      .select('id, symbol, name, index_id, type, price, day_change_pct, message, created_at, is_read')
      .order('created_at', { ascending: false })
      .limit(100),
  ])

  if (snapRes.error) throw new Error(snapRes.error.message)
  if (histRes.error) throw new Error(histRes.error.message)

  return {
    snapshots: (snapRes.data ?? []) as MarketSnapshot[],
    history: (histRes.data ?? []) as MarketHistoryPoint[],
    picks: picksRes.error ? [] : ((picksRes.data ?? []) as MarketPick[]),
    rebalances: rebRes.error ? [] : ((rebRes.data ?? []) as MarketRebalance[]),
    alerts: alertRes.error ? [] : ((alertRes.data ?? []) as MarketAlert[]),
    fetchedAtMs: Date.now(),
  }
}

export function MarketView() {
  const queryClient = useQueryClient()
  const configured = isSupabaseConfigured()

  const [activeTab, setActiveTab] = useState<MarketTab>('overview')
  const [selectedIndexId, setSelectedIndexId] = useState<string>('shree25')
  const [timeframe, setTimeframe] = useState<TimeframeKey>('7D')
  const [chartMode, setChartMode] = useState<ChartMode>('value')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('day_change_pct')
  const [sortAsc, setSortAsc] = useState(false)
  const [selectedPickDate, setSelectedPickDate] = useState<string>('')

  const [visibleCountByIndex, setVisibleCountByIndex] = useState<Record<string, number>>({})

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['market-bundle'],
    queryFn: fetchMarketBundle,
    enabled: configured,
    refetchInterval: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
  })

  useEffect(() => {
    const supabase = getSupabaseClient()
    if (!supabase) return

    const invalidate = () => {
      void queryClient.invalidateQueries({ queryKey: ['market-bundle'] })
    }

    const channel = supabase
      .channel('market-live-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'market_snapshots' }, invalidate)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'market_history' }, invalidate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'market_picks' }, invalidate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'market_rebalances' }, invalidate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'market_alerts' }, invalidate)
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [queryClient])

  const snapshots = useMemo(() => data?.snapshots ?? [], [data?.snapshots])
  const history = useMemo(() => data?.history ?? [], [data?.history])
  const picks = useMemo(() => data?.picks ?? [], [data?.picks])
  const rebalances = useMemo(() => data?.rebalances ?? [], [data?.rebalances])
  const alerts = useMemo(() => data?.alerts ?? [], [data?.alerts])
  const fetchedAtMs = data?.fetchedAtMs ?? 0

  const activeSnapshot = useMemo(() => {
    if (snapshots.length === 0) return null
    return snapshots.find((s) => s.id === selectedIndexId) ?? snapshots[0]
  }, [snapshots, selectedIndexId])

  const openByIndex = useMemo(() => {
    const map = new Map<string, number>()
    for (const snap of snapshots) {
      if (snap.open_value !== null && Number.isFinite(Number(snap.open_value))) {
        map.set(snap.id, Number(snap.open_value))
        continue
      }
      const targetDay = getIstDateKey(snap.updated_at)
      const firstToday = history.find(
        (h) => h.index_id === snap.id && getIstDateKey(h.recorded_at) === targetDay,
      )
      if (firstToday) {
        map.set(snap.id, Number(firstToday.value))
      }
    }
    return map
  }, [snapshots, history])

  const filteredHistory = useMemo(() => {
    if (!activeSnapshot) return []
    const indexPoints = history.filter((h) => h.index_id === activeSnapshot.id)
    const windowMs = TIMEFRAME_MS[timeframe]
    if (!windowMs || fetchedAtMs === 0) return indexPoints
    const cutoff = fetchedAtMs - windowMs
    const recent = indexPoints.filter(
      (h) => new Date(h.recorded_at).getTime() >= cutoff,
    )
    return recent.length > 0 ? recent : indexPoints
  }, [history, activeSnapshot, timeframe, fetchedAtMs])

  const hasNiftyCompare = useMemo(
    () =>
      filteredHistory.some(
        (h) => h.nifty_normalized !== null && h.nifty_normalized !== undefined,
      ),
    [filteredHistory],
  )

  const stocks = useMemo(() => {
    const list: MarketStock[] = Array.isArray(activeSnapshot?.stocks)
      ? activeSnapshot.stocks
      : []
    const q = searchQuery.trim().toLowerCase()
    const filtered = q
      ? list.filter(
          (s) =>
            s.symbol.toLowerCase().includes(q) ||
            s.name.toLowerCase().includes(q),
        )
      : list

    return [...filtered].sort((a, b) => {
      const mul = sortAsc ? 1 : -1
      if (sortKey === 'symbol') return a.symbol.localeCompare(b.symbol) * mul
      return (Number(a[sortKey]) - Number(b[sortKey])) * mul
    })
  }, [activeSnapshot, searchQuery, sortKey, sortAsc])

  const breadth = useMemo(() => {
    const list: MarketStock[] = Array.isArray(activeSnapshot?.stocks)
      ? activeSnapshot.stocks
      : []
    let up = 0
    let down = 0
    for (const s of list) {
      if (Number(s.day_change_pct) > 0) up++
      else if (Number(s.day_change_pct) < 0) down++
    }
    const flat = Math.max(0, list.length - up - down)
    return { up, down, flat, total: list.length }
  }, [activeSnapshot])

  const activeIndexKey = activeSnapshot?.id ?? selectedIndexId
  const visibleLimit = visibleCountByIndex[activeIndexKey] ?? 8
  const visibleStocks = useMemo(
    () => stocks.slice(0, visibleLimit),
    [stocks, visibleLimit],
  )
  const hasMoreStocks = stocks.length > visibleStocks.length

  const pickDates = useMemo(
    () => Array.from(new Set(picks.map((p) => p.date))),
    [picks],
  )
  const activePickDate = selectedPickDate || pickDates[0] || ''
  const visiblePicks = useMemo(
    () => picks.filter((p) => p.date === activePickDate),
    [picks, activePickDate],
  )

  const scorecard = useMemo(() => {
    const total = picks.length
    const targetHit = picks.filter((p) => p.status === 'target_hit').length
    const slHit = picks.filter((p) => p.status === 'sl_hit').length
    const decided = targetHit + slHit
    const accuracyPct = decided > 0 ? (targetHit / decided) * 100 : null
    const withResult = picks.filter(
      (p) => p.result_pct !== null && Number.isFinite(Number(p.result_pct)),
    )
    const avgResultPct =
      withResult.length > 0
        ? withResult.reduce((sum, p) => sum + Number(p.result_pct), 0) /
          withResult.length
        : null
    return { total, targetHit, slHit, accuracyPct, avgResultPct }
  }, [picks])

  const unreadAlertsCount = useMemo(
    () => alerts.filter((a) => !a.is_read).length,
    [alerts],
  )

  const latestUpdatedAt = activeSnapshot?.updated_at ?? snapshots[0]?.updated_at
  const stale = useMemo(() => {
    if (!latestUpdatedAt || fetchedAtMs === 0) return false
    const ts = new Date(latestUpdatedAt).getTime()
    return Number.isNaN(ts) || fetchedAtMs - ts > 2 * 60 * 60 * 1000
  }, [latestUpdatedAt, fetchedAtMs])

  function handleSort(nextKey: SortKey) {
    if (sortKey === nextKey) {
      setSortAsc((prev) => !prev)
    } else {
      setSortKey(nextKey)
      setSortAsc(nextKey === 'symbol')
    }
  }

  async function markAlertRead(id: string) {
    const supabase = getSupabaseClient()
    if (!supabase) return
    const { error: updErr } = await supabase
      .from('market_alerts')
      .update({ is_read: true })
      .eq('id', id)
    if (updErr) {
      toast.error(updErr.message)
      return
    }
    void queryClient.invalidateQueries({ queryKey: ['market-bundle'] })
  }

  const activeOpenValue = activeSnapshot
    ? (openByIndex.get(activeSnapshot.id) ?? null)
    : null

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--color-ink)]">
              Market
            </h1>
            {activeSnapshot && (
              <span className="rounded-[6px] bg-[var(--color-elevated)] px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-[var(--color-ink-muted)]">
                {activeSnapshot.source}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            {latestUpdatedAt ? (
              <span className="inline-flex flex-wrap items-center gap-2">
                <span className="font-medium text-[var(--color-ink)]">
                  Last updated: {formatUpdatedTime(latestUpdatedAt)}
                </span>
                <span>({formatUpdatedDate(latestUpdatedAt)})</span>
                {stale && (
                  <span className="rounded-[6px] bg-[var(--color-warning)]/12 px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-warning)]">
                    Older than 2h
                  </span>
                )}
              </span>
            ) : (
              'Waiting for first hourly snapshot from Muse'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching || !configured}
          className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-surface)] disabled:opacity-50"
        >
          <RefreshIcon size={14} className={isFetching ? 'animate-spin' : ''} />
          <span>{isFetching ? 'Refreshing' : 'Refresh'}</span>
        </button>
      </div>

      {/* Section Tabs (Wisdom segmented pill bar — no inner borders) */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-[10px] bg-[var(--color-surface)] p-1">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'picks', label: `Top Picks${picks.length ? ` (${visiblePicks.length})` : ''}` },
            { id: 'rebalances', label: 'Rebalances' },
            { id: 'alerts', label: 'Alerts', badge: unreadAlertsCount },
            { id: 'paper', label: 'Paper Trade (7D)' },
          ] as Array<{ id: MarketTab; label: string; badge?: number }>
        ).map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-xs font-medium transition ${
                isActive
                  ? 'bg-[var(--color-canvas)] text-[var(--color-ink)] shadow-xs'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="rounded-full bg-[var(--color-debit)] px-1.5 py-0.2 text-[10px] font-semibold text-white tabular-nums">
                  {tab.badge}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {!configured && (
        <div className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-5 text-sm text-[var(--color-ink-muted)]">
          Supabase is not configured in this environment.
        </div>
      )}

      {error && (
        <div className="rounded-[12px] border border-[var(--color-debit)]/25 bg-[var(--color-debit)]/5 p-4 text-xs text-[var(--color-debit)]">
          Could not load market data: {(error as Error).message}
        </div>
      )}

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <>
          {isLoading && configured && (
            <div className="grid gap-4 sm:grid-cols-2">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="h-32 animate-pulse rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)]"
                />
              ))}
            </div>
          )}

          {!isLoading && configured && snapshots.length === 0 && !error && (
            <div className="rounded-[12px] border border-dashed border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-8 text-center">
              <p className="text-sm font-medium text-[var(--color-ink)]">
                No market snapshot received yet
              </p>
              <p className="mt-1.5 text-xs text-[var(--color-ink-muted)]">
                Send a <code className="text-[var(--color-ink)]">PUT /api/market/snapshot</code>{' '}
                update with <code className="text-[var(--color-ink)]">X-API-Key</code> to populate Shree25, Kuberji11, and charts.
              </p>
            </div>
          )}

          {/* Index Cards (clean Wisdom surface-specular, zero thick borders) */}
          {snapshots.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {snapshots.map((idx) => {
                const isSelected = activeSnapshot?.id === idx.id
                const isPos = Number(idx.day_change_pct) >= 0
                const idxOpen = openByIndex.get(idx.id) ?? null
                return (
                  <button
                    key={idx.id}
                    type="button"
                    onClick={() => setSelectedIndexId(idx.id)}
                    className={`relative text-left rounded-[12px] border border-[var(--color-border-hairline)] p-4 transition surface-specular ${
                      isSelected
                        ? 'bg-[var(--color-surface)]'
                        : 'bg-[var(--color-canvas)] opacity-80 hover:opacity-100 hover:bg-[var(--color-surface)]/60'
                    }`}
                  >
                    {isSelected && (
                      <span
                        className="absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full"
                        style={{
                          backgroundColor: isPos
                            ? 'var(--color-credit)'
                            : 'var(--color-debit)',
                        }}
                      />
                    )}
                    <div className="flex items-start justify-between gap-2 pl-1">
                      <div>
                        <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-ink-muted)]">
                          {idx.name}
                        </span>
                        <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-[var(--color-ink)]">
                          {formatPrice(Number(idx.value))}
                        </div>
                      </div>
                      <span
                        className="rounded-[6px] px-2 py-1 text-xs font-semibold tabular-nums"
                        style={{
                          color: isPos ? 'var(--color-credit)' : 'var(--color-debit)',
                          backgroundColor: isPos
                            ? 'color-mix(in srgb, var(--color-credit) 12%, transparent)'
                            : 'color-mix(in srgb, var(--color-debit) 12%, transparent)',
                        }}
                      >
                        {isPos ? '+' : ''}
                        {Number(idx.day_change_pct).toFixed(2)}%
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pl-1 text-[11px] text-[var(--color-ink-muted)] tabular-nums">
                      <span>
                        Open: {idxOpen !== null ? formatPrice(idxOpen) : '—'}
                      </span>
                      <span>Vol: {formatCompactVolume(Number(idx.total_volume))}</span>
                      <span>
                        {Array.isArray(idx.stocks) ? idx.stocks.length : 0} stocks
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {/* Nifty Benchmark Strip + News Flag */}
          {activeSnapshot?.nifty_value != null && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2.5 tabular-nums">
                <span className="font-medium text-[var(--color-ink-muted)]">
                  Nifty 50
                </span>
                <span className="font-semibold text-[var(--color-ink)]">
                  {formatPrice(Number(activeSnapshot.nifty_value))}
                </span>
                {activeSnapshot.nifty_day_change_pct != null && (
                  <span
                    className="font-semibold"
                    style={{
                      color:
                        Number(activeSnapshot.nifty_day_change_pct) >= 0
                          ? 'var(--color-credit)'
                          : 'var(--color-debit)',
                    }}
                  >
                    {Number(activeSnapshot.nifty_day_change_pct) >= 0 ? '+' : ''}
                    {Number(activeSnapshot.nifty_day_change_pct).toFixed(2)}%
                  </span>
                )}
              </div>
              {activeSnapshot.nifty_normalized != null && (
                <span className="text-[11px] text-[var(--color-ink-muted)] tabular-nums">
                  1000-Base: {activeSnapshot.name}{' '}
                  {formatPrice(
                    Number(activeSnapshot.normalized_value ?? activeSnapshot.value),
                  )}{' '}
                  vs Nifty {formatPrice(Number(activeSnapshot.nifty_normalized))}
                </span>
              )}
            </div>
          )}

          {activeSnapshot?.news_flag && (
            <div className="rounded-[12px] border border-[var(--color-warning)]/30 bg-[var(--color-warning)]/8 px-4 py-3 text-xs text-[var(--color-ink)]">
              <span className="font-semibold text-[var(--color-warning)]">
                Market Note:{' '}
              </span>
              {activeSnapshot.news_flag}
            </div>
          )}

          {/* Chart Card */}
          {activeSnapshot && (
            <div className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-4 sm:p-5 space-y-4 surface-specular">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--color-ink)]">
                    {activeSnapshot.name} Performance
                  </h2>
                  <p className="text-[11px] text-[var(--color-ink-muted)]">
                    {filteredHistory.length} recorded{' '}
                    {filteredHistory.length === 1 ? 'point' : 'points'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {hasNiftyCompare && (
                    <div className="inline-flex rounded-[8px] bg-[var(--color-elevated)] p-0.5">
                      {(
                        [
                          { id: 'value', label: 'Index' },
                          { id: 'nifty_compare', label: 'vs Nifty %' },
                        ] as Array<{ id: ChartMode; label: string }>
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setChartMode(m.id)}
                          className={`rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition ${
                            chartMode === m.id
                              ? 'bg-[var(--color-canvas)] text-[var(--color-ink)] shadow-xs'
                              : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="inline-flex rounded-[8px] bg-[var(--color-elevated)] p-0.5">
                    {(['24H', '7D', '30D', 'ALL'] as TimeframeKey[]).map((tf) => (
                      <button
                        key={tf}
                        type="button"
                        onClick={() => setTimeframe(tf)}
                        className={`rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition ${
                          timeframe === tf
                            ? 'bg-[var(--color-canvas)] text-[var(--color-ink)] shadow-xs'
                            : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                        }`}
                      >
                        {tf}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <MarketChart
                points={filteredHistory}
                timeframe={timeframe}
                mode={chartMode}
                isPositive={Number(activeSnapshot.day_change_pct) >= 0}
                indexName={activeSnapshot.name}
                openValue={activeOpenValue}
              />

              {/* Breadth Bar */}
              {breadth.total > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-[11px] text-[var(--color-ink-muted)] tabular-nums">
                    <span>
                      Breadth: <strong className="text-[var(--color-credit)]">{breadth.up} up</strong> ·{' '}
                      <strong className="text-[var(--color-debit)]">{breadth.down} down</strong>
                      {breadth.flat > 0 ? ` · ${breadth.flat} flat` : ''}
                    </span>
                    <span>
                      {Math.round((breadth.up / breadth.total) * 100)}% advancing
                    </span>
                  </div>
                  <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-elevated)]">
                    <div
                      style={{
                        width: `${(breadth.up / breadth.total) * 100}%`,
                        backgroundColor: 'var(--color-credit)',
                      }}
                    />
                    <div
                      style={{
                        width: `${(breadth.down / breadth.total) * 100}%`,
                        backgroundColor: 'var(--color-debit)',
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Top Gainer / Top Loser */}
          {activeSnapshot && (activeSnapshot.top_gainer || activeSnapshot.top_loser) && (
            <div className="grid gap-4 sm:grid-cols-2">
              {activeSnapshot.top_gainer && (
                <div className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-4 surface-specular">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-credit)]">
                    Top Gainer
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <div>
                      <span className="text-sm font-semibold text-[var(--color-ink)]">
                        {activeSnapshot.top_gainer.symbol}
                      </span>
                      <span className="ml-2 text-xs text-[var(--color-ink-muted)]">
                        {activeSnapshot.top_gainer.name}
                      </span>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-sm font-semibold text-[var(--color-ink)]">
                        ₹{formatPrice(Number(activeSnapshot.top_gainer.price))}
                      </div>
                      <div className="text-xs font-medium text-[var(--color-credit)]">
                        +{Number(activeSnapshot.top_gainer.day_change_pct).toFixed(2)}%
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeSnapshot.top_loser && (
                <div className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-4 surface-specular">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-debit)]">
                    Top Loser
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <div>
                      <span className="text-sm font-semibold text-[var(--color-ink)]">
                        {activeSnapshot.top_loser.symbol}
                      </span>
                      <span className="ml-2 text-xs text-[var(--color-ink-muted)]">
                        {activeSnapshot.top_loser.name}
                      </span>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-sm font-semibold text-[var(--color-ink)]">
                        ₹{formatPrice(Number(activeSnapshot.top_loser.price))}
                      </div>
                      <div className="text-xs font-medium text-[var(--color-debit)]">
                        {Number(activeSnapshot.top_loser.day_change_pct).toFixed(2)}%
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Constituents List (8 per page, Load More per index) */}
          {activeSnapshot && (
            <div className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] overflow-hidden surface-specular">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-hairline)] px-4 py-3">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--color-ink)]">
                    {activeSnapshot.name} Constituents
                  </h2>
                  <p className="text-[11px] text-[var(--color-ink-muted)] tabular-nums">
                    Showing {visibleStocks.length} of {stocks.length} stocks
                  </p>
                </div>

                <div className="relative w-full sm:w-56">
                  <SearchIcon
                    size={14}
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-ink-muted)]"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter symbol or name..."
                    className="w-full rounded-[6px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] py-1.5 pl-8 pr-3 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)] focus:outline-none"
                  />
                </div>
              </div>

              {stocks.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-[var(--color-ink-muted)]">
                  {searchQuery
                    ? 'No matching stocks found.'
                    : 'No constituent stocks included in this snapshot.'}
                </div>
              ) : (
                <div>
                  <div className="grid grid-cols-12 items-center border-b border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-4 py-2 text-[11px] font-medium text-[var(--color-ink-muted)]">
                    <div className="col-span-5">
                      <button
                        type="button"
                        onClick={() => handleSort('symbol')}
                        className="hover:text-[var(--color-ink)]"
                      >
                        Stock {sortKey === 'symbol' ? (sortAsc ? '↑' : '↓') : ''}
                      </button>
                    </div>
                    <div className="col-span-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('price')}
                        className="hover:text-[var(--color-ink)]"
                      >
                        Price {sortKey === 'price' ? (sortAsc ? '↑' : '↓') : ''}
                      </button>
                    </div>
                    <div className="col-span-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('day_change_pct')}
                        className="hover:text-[var(--color-ink)]"
                      >
                        Day %{' '}
                        {sortKey === 'day_change_pct'
                          ? sortAsc
                            ? '↑'
                            : '↓'
                          : ''}
                      </button>
                    </div>
                    <div className="col-span-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('volume')}
                        className="hover:text-[var(--color-ink)]"
                      >
                        Vol {sortKey === 'volume' ? (sortAsc ? '↑' : '↓') : ''}
                      </button>
                    </div>
                  </div>

                  <div className="divide-y divide-[var(--color-border-hairline)]">
                    {visibleStocks.map((stock) => {
                      const pos = Number(stock.day_change_pct) >= 0
                      return (
                        <div
                          key={stock.symbol}
                          className="grid grid-cols-12 items-center px-4 py-3 text-xs hover:bg-[var(--color-canvas)]/60"
                        >
                          <div className="col-span-5 min-w-0 pr-2">
                            <div className="truncate font-semibold text-[var(--color-ink)]">
                              {stock.symbol}
                            </div>
                            <div className="truncate text-[11px] text-[var(--color-ink-muted)]">
                              {stock.name}
                            </div>
                          </div>
                          <div className="col-span-3 text-right tabular-nums">
                            <div className="font-medium text-[var(--color-ink)]">
                              ₹{formatPrice(Number(stock.price))}
                            </div>
                            {stock.open !== undefined && (
                              <div className="text-[10px] text-[var(--color-ink-muted)]">
                                Open ₹{formatPrice(Number(stock.open))}
                              </div>
                            )}
                          </div>
                          <div
                            className="col-span-2 text-right font-semibold tabular-nums"
                            style={{
                              color: pos
                                ? 'var(--color-credit)'
                                : 'var(--color-debit)',
                            }}
                          >
                            {pos ? '+' : ''}
                            {Number(stock.day_change_pct).toFixed(2)}%
                          </div>
                          <div className="col-span-2 text-right tabular-nums text-[var(--color-ink-muted)]">
                            {formatCompactVolume(Number(stock.volume))}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  {hasMoreStocks && (
                    <div className="flex items-center justify-between border-t border-[var(--color-border-hairline)] bg-[var(--color-canvas)]/40 px-4 py-2.5">
                      <span className="text-[11px] text-[var(--color-ink-muted)] tabular-nums">
                        Showing {visibleStocks.length} of {stocks.length}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setVisibleCountByIndex((prev) => ({
                            ...prev,
                            [activeIndexKey]: (prev[activeIndexKey] ?? 8) + 8,
                          }))
                        }
                        className="rounded-[7px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-surface)]"
                      >
                        Load more (+{Math.min(8, stocks.length - visibleStocks.length)})
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* TOP PICKS TAB */}
      {activeTab === 'picks' && (
        <div className="space-y-4">
          {/* Scorecard */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: 'Total Picks', value: String(scorecard.total) },
              {
                label: 'Target Hit',
                value: String(scorecard.targetHit),
                color: 'var(--color-credit)',
              },
              {
                label: 'SL Hit',
                value: String(scorecard.slHit),
                color: 'var(--color-debit)',
              },
              {
                label: 'Accuracy',
                value:
                  scorecard.accuracyPct !== null
                    ? `${scorecard.accuracyPct.toFixed(0)}%`
                    : '—',
              },
              {
                label: 'Avg Result',
                value:
                  scorecard.avgResultPct !== null
                    ? `${scorecard.avgResultPct >= 0 ? '+' : ''}${scorecard.avgResultPct.toFixed(2)}%`
                    : '—',
                color:
                  scorecard.avgResultPct !== null
                    ? scorecard.avgResultPct >= 0
                      ? 'var(--color-credit)'
                      : 'var(--color-debit)'
                    : undefined,
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-3.5 surface-specular"
              >
                <div className="text-[11px] text-[var(--color-ink-muted)]">
                  {stat.label}
                </div>
                <div
                  className="mt-1 text-lg font-semibold tabular-nums text-[var(--color-ink)]"
                  style={stat.color ? { color: stat.color } : undefined}
                >
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          {pickDates.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap gap-1 rounded-[8px] bg-[var(--color-surface)] p-1">
                {pickDates.slice(0, 7).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedPickDate(d)}
                    className={`rounded-[6px] px-2.5 py-1 text-[11px] font-medium tabular-nums transition ${
                      activePickDate === d
                        ? 'bg-[var(--color-canvas)] text-[var(--color-ink)] shadow-xs'
                        : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          )}

          {visiblePicks[0]?.market_context && (
            <div className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] px-4 py-3 text-xs text-[var(--color-ink)]">
              <span className="font-semibold text-[var(--color-ink-muted)]">
                Market Context:{' '}
              </span>
              {visiblePicks[0].market_context}
            </div>
          )}

          {visiblePicks.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-8 text-center text-xs text-[var(--color-ink-muted)]">
              No daily picks received yet. Muse will push them via{' '}
              <code className="text-[var(--color-ink)]">PUT /api/market/picks</code>.
            </div>
          ) : (
            <div className="space-y-3">
              {visiblePicks.map((pick) => (
                <div
                  key={`${pick.date}-${pick.rank}`}
                  className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-4 space-y-3 surface-specular"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] bg-[var(--color-elevated)] text-[11px] font-semibold tabular-nums text-[var(--color-ink)]">
                        #{pick.rank}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--color-ink)]">
                            {pick.symbol}
                          </span>
                          <span className="text-xs text-[var(--color-ink-muted)]">
                            {pick.name}
                          </span>
                          {pick.sector && (
                            <span className="rounded-[6px] bg-[var(--color-elevated)] px-2 py-0.5 text-[10px] text-[var(--color-ink-muted)]">
                              {pick.sector}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                          {pick.reason}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {pick.chase_warning && (
                        <span className="rounded-[6px] bg-[var(--color-warning)]/14 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-warning)]">
                          Chase Warning
                        </span>
                      )}
                      <span className="rounded-[6px] bg-[var(--color-elevated)] px-2 py-0.5 text-[10px] font-medium uppercase text-[var(--color-ink)]">
                        {pick.conviction}
                      </span>
                      <span
                        className="rounded-[6px] px-2 py-0.5 text-[10px] font-semibold uppercase"
                        style={{
                          color:
                            pick.status === 'target_hit'
                              ? 'var(--color-credit)'
                              : pick.status === 'sl_hit'
                                ? 'var(--color-debit)'
                                : 'var(--color-ink-muted)',
                          backgroundColor:
                            pick.status === 'target_hit'
                              ? 'color-mix(in srgb, var(--color-credit) 12%, transparent)'
                              : pick.status === 'sl_hit'
                                ? 'color-mix(in srgb, var(--color-debit) 12%, transparent)'
                                : 'var(--color-elevated)',
                        }}
                      >
                        {pick.status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-[8px] bg-[var(--color-canvas)] p-3 text-xs tabular-nums sm:grid-cols-5">
                    <div>
                      <div className="text-[10px] text-[var(--color-ink-muted)]">
                        Current
                      </div>
                      <div className="font-semibold text-[var(--color-ink)]">
                        ₹{formatPrice(Number(pick.current_price))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--color-ink-muted)]">
                        Buy Zone
                      </div>
                      <div className="font-medium text-[var(--color-ink)]">
                        ₹{formatPrice(Number(pick.buy_low))} – ₹
                        {formatPrice(Number(pick.buy_high))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--color-ink-muted)]">
                        Target
                      </div>
                      <div className="font-medium text-[var(--color-credit)]">
                        ₹{formatPrice(Number(pick.target_low))} – ₹
                        {formatPrice(Number(pick.target_high))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--color-ink-muted)]">
                        Stop Loss
                      </div>
                      <div className="font-medium text-[var(--color-debit)]">
                        ₹{formatPrice(Number(pick.stop_loss))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--color-ink-muted)]">
                        R:R / Result
                      </div>
                      <div className="font-medium text-[var(--color-ink)]">
                        1:{Number(pick.risk_reward).toFixed(1)}
                        {pick.result_pct != null && (
                          <span
                            className="ml-1.5 font-semibold"
                            style={{
                              color:
                                Number(pick.result_pct) >= 0
                                  ? 'var(--color-credit)'
                                  : 'var(--color-debit)',
                            }}
                          >
                            ({Number(pick.result_pct) >= 0 ? '+' : ''}
                            {Number(pick.result_pct).toFixed(2)}%)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REBALANCES TAB */}
      {activeTab === 'rebalances' && (
        <div className="space-y-4">
          {rebalances.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-8 text-center text-xs text-[var(--color-ink-muted)]">
              No Saturday rebalance history yet. Updates sent to{' '}
              <code className="text-[var(--color-ink)]">PUT /api/market/rebalance</code>{' '}
              will appear here.
            </div>
          ) : (
            rebalances.map((reb) => (
              <div
                key={`${reb.date}-${reb.index_id}`}
                className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-4 space-y-3 surface-specular"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--color-ink)] tabular-nums">
                      {reb.date}
                    </span>
                    <span className="rounded-[6px] bg-[var(--color-elevated)] px-2 py-0.5 text-[11px] font-medium uppercase text-[var(--color-ink-muted)]">
                      {reb.index_id}
                    </span>
                  </div>
                  {reb.note && (
                    <span className="text-xs text-[var(--color-ink-muted)]">
                      {reb.note}
                    </span>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[8px] bg-[var(--color-canvas)] p-3 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-debit)]">
                      Out ({reb.stocks_out.length})
                    </div>
                    {reb.stocks_out.length === 0 ? (
                      <p className="text-xs text-[var(--color-ink-muted)]">None</p>
                    ) : (
                      reb.stocks_out.map((s) => (
                        <div key={s.symbol} className="text-xs border-t border-[var(--color-border-hairline)] pt-2 first:border-t-0 first:pt-0">
                          <div className="flex justify-between font-semibold text-[var(--color-ink)]">
                            <span>{s.symbol}</span>
                            <span className="tabular-nums">₹{formatPrice(Number(s.price))}</span>
                          </div>
                          <div className="text-[11px] text-[var(--color-ink-muted)]">
                            {s.reason}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="rounded-[8px] bg-[var(--color-canvas)] p-3 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-credit)]">
                      In ({reb.stocks_in.length})
                    </div>
                    {reb.stocks_in.length === 0 ? (
                      <p className="text-xs text-[var(--color-ink-muted)]">None</p>
                    ) : (
                      reb.stocks_in.map((s) => (
                        <div key={s.symbol} className="text-xs border-t border-[var(--color-border-hairline)] pt-2 first:border-t-0 first:pt-0">
                          <div className="flex justify-between font-semibold text-[var(--color-ink)]">
                            <span>{s.symbol}</span>
                            <span className="tabular-nums">₹{formatPrice(Number(s.price))}</span>
                          </div>
                          <div className="text-[11px] text-[var(--color-ink-muted)]">
                            {s.reason}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ALERTS TAB */}
      {activeTab === 'alerts' && (
        <div className="space-y-3">
          {alerts.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-8 text-center text-xs text-[var(--color-ink-muted)]">
              No circuit or breakout alerts yet. Muse will send them via{' '}
              <code className="text-[var(--color-ink)]">PUT /api/market/alerts</code>.
            </div>
          ) : (
            alerts.map((alert) => {
              const pos = Number(alert.day_change_pct) >= 0
              return (
                <div
                  key={alert.id}
                  className={`rounded-[12px] border border-[var(--color-border-hairline)] p-4 flex flex-wrap items-start justify-between gap-3 surface-specular ${
                    alert.is_read
                      ? 'bg-[var(--color-canvas)] opacity-75'
                      : 'bg-[var(--color-surface)]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--color-ink)]">
                        {alert.symbol}
                      </span>
                      <span className="rounded-[6px] bg-[var(--color-elevated)] px-2 py-0.5 text-[10px] font-medium uppercase text-[var(--color-ink-muted)]">
                        {ALERT_TYPE_LABELS[alert.type] ?? alert.type}
                      </span>
                      <span
                        className="text-xs font-semibold tabular-nums"
                        style={{
                          color: pos ? 'var(--color-credit)' : 'var(--color-debit)',
                        }}
                      >
                        ₹{formatPrice(Number(alert.price))} ({pos ? '+' : ''}
                        {Number(alert.day_change_pct).toFixed(2)}%)
                      </span>
                    </div>
                    <p className="text-xs text-[var(--color-ink)]">
                      {alert.message}
                    </p>
                    <p className="text-[11px] text-[var(--color-ink-muted)]">
                      {formatUpdatedTime(alert.created_at)} · {formatUpdatedDate(alert.created_at)}
                    </p>
                  </div>

                  {!alert.is_read && (
                    <button
                      type="button"
                      onClick={() => void markAlertRead(alert.id)}
                      className="rounded-[6px] bg-[var(--color-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-ink)] hover:bg-[var(--color-canvas)]"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}
      {/* TEMPORARY 1-WEEK LOCAL PAPER TRADE TAB */}
      {activeTab === 'paper' && <LocalPaperTrade snapshots={snapshots} />}
    </div>
  )
}
