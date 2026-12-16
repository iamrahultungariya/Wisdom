import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { RefreshIcon, SearchIcon } from '../../components/icons/Icons'
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabase'
import { MarketChart } from './MarketChart'
import type {
  MarketHistoryPoint,
  MarketSnapshot,
  MarketStock,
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

function isStaleSnapshot(iso: string): boolean {
  const ts = new Date(iso).getTime()
  if (Number.isNaN(ts)) return true
  return Date.now() - ts > 2 * 60 * 60 * 1000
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

async function fetchMarketData(): Promise<{
  snapshots: MarketSnapshot[]
  history: MarketHistoryPoint[]
}> {
  const supabase = getSupabaseClient()
  if (!supabase) {
    return { snapshots: [], history: [] }
  }

  const [snapRes, histRes] = await Promise.all([
    supabase
      .from('market_snapshots')
      .select(
        'id, name, value, day_change_pct, total_volume, source, updated_at, stocks, top_gainer, top_loser, news_flag, received_at',
      )
      .order('id', { ascending: true }),
    supabase
      .from('market_history')
      .select('id, index_id, value, day_change_pct, total_volume, source, recorded_at')
      .order('recorded_at', { ascending: true })
      .limit(2000),
  ])

  if (snapRes.error) throw new Error(snapRes.error.message)
  if (histRes.error) throw new Error(histRes.error.message)

  return {
    snapshots: (snapRes.data ?? []) as MarketSnapshot[],
    history: (histRes.data ?? []) as MarketHistoryPoint[],
  }
}

export function MarketView() {
  const queryClient = useQueryClient()
  const configured = isSupabaseConfigured()

  const [selectedIndexId, setSelectedIndexId] = useState<string>('shree25')
  const [timeframe, setTimeframe] = useState<TimeframeKey>('7D')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('day_change_pct')
  const [sortAsc, setSortAsc] = useState(false)

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['market-data'],
    queryFn: fetchMarketData,
    enabled: configured,
    refetchInterval: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
  })

  useEffect(() => {
    const supabase = getSupabaseClient()
    if (!supabase) return

    const channel = supabase
      .channel('market-live-updates')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'market_snapshots' },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['market-data'] })
        },
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'market_history' },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['market-data'] })
        },
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [queryClient])

  const snapshots = useMemo(() => data?.snapshots ?? [], [data?.snapshots])
  const history = useMemo(() => data?.history ?? [], [data?.history])

  const activeSnapshot = useMemo(() => {
    if (snapshots.length === 0) return null
    return (
      snapshots.find((s) => s.id === selectedIndexId) ?? snapshots[0]
    )
  }, [snapshots, selectedIndexId])

  const filteredHistory = useMemo(() => {
    if (!activeSnapshot) return []
    const indexPoints = history.filter((h) => h.index_id === activeSnapshot.id)
    const windowMs = TIMEFRAME_MS[timeframe]
    if (!windowMs) return indexPoints
    const cutoff = Date.now() - windowMs
    const recent = indexPoints.filter(
      (h) => new Date(h.recorded_at).getTime() >= cutoff,
    )
    return recent.length > 0 ? recent : indexPoints
  }, [history, activeSnapshot, timeframe])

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

  const latestUpdatedAt = activeSnapshot?.updated_at ?? snapshots[0]?.updated_at
  const stale = latestUpdatedAt ? isStaleSnapshot(latestUpdatedAt) : false

  function handleSort(nextKey: SortKey) {
    if (sortKey === nextKey) {
      setSortAsc((prev) => !prev)
    } else {
      setSortKey(nextKey)
      setSortAsc(nextKey === 'symbol')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--color-ink)]">
              Market
            </h1>
            {activeSnapshot && (
              <span className="rounded-full border border-[var(--color-border-hairline)] bg-[var(--color-surface)] px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-[var(--color-ink-muted)]">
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
                  <span className="rounded bg-[var(--color-warning)]/15 px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-warning)]">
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
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border-hairline)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-elevated)] disabled:opacity-50"
        >
          <RefreshIcon
            size={14}
            className={isFetching ? 'animate-spin' : ''}
          />
          <span>{isFetching ? 'Refreshing' : 'Refresh'}</span>
        </button>
      </div>

      {!configured && (
        <div className="rounded-xl border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-5 text-sm text-[var(--color-ink-muted)]">
          Supabase is not configured in this environment. Set{' '}
          <code className="text-[var(--color-ink)]">VITE_SUPABASE_URL</code> and{' '}
          <code className="text-[var(--color-ink)]">VITE_SUPABASE_ANON_KEY</code>{' '}
          to load live market snapshots.
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[var(--color-debit)]/30 bg-[var(--color-debit)]/5 p-4 text-xs text-[var(--color-debit)]">
          Could not load market data: {(error as Error).message}
        </div>
      )}

      {isLoading && configured && (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-[var(--color-border-hairline)] bg-[var(--color-surface)]"
            />
          ))}
        </div>
      )}

      {!isLoading && configured && snapshots.length === 0 && !error && (
        <div className="rounded-xl border border-dashed border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-8 text-center">
          <p className="text-sm font-medium text-[var(--color-ink)]">
            No market snapshot received yet
          </p>
          <p className="mt-1.5 text-xs text-[var(--color-ink-muted)]">
            Send a <code className="text-[var(--color-ink)]">PUT /api/market/snapshot</code>{' '}
            update with <code className="text-[var(--color-ink)]">X-API-Key</code> to populate Shree25, Kuberji11, and historical charts.
          </p>
        </div>
      )}

      {/* Index Cards */}
      {snapshots.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {snapshots.map((idx) => {
            const isSelected = activeSnapshot?.id === idx.id
            const isPos = Number(idx.day_change_pct) >= 0
            return (
              <button
                key={idx.id}
                type="button"
                onClick={() => setSelectedIndexId(idx.id)}
                className={`text-left rounded-xl border p-4 transition ${
                  isSelected
                    ? 'border-[var(--color-ink)] bg-[var(--color-surface)]'
                    : 'border-[var(--color-border-hairline)] bg-[var(--color-canvas)] hover:bg-[var(--color-surface)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-medium uppercase tracking-wider text-[var(--color-ink-muted)]">
                      {idx.name}
                    </span>
                    <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-[var(--color-ink)]">
                      {formatPrice(Number(idx.value))}
                    </div>
                  </div>
                  <span
                    className="rounded-md px-2 py-1 text-xs font-semibold tabular-nums"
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

                <div className="mt-3 flex items-center justify-between text-[11px] text-[var(--color-ink-muted)] tabular-nums">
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

      {/* News Flag */}
      {activeSnapshot?.news_flag && (
        <div className="rounded-xl border border-[var(--color-warning)]/35 bg-[var(--color-warning)]/10 px-4 py-3 text-xs text-[var(--color-ink)]">
          <span className="font-semibold text-[var(--color-warning)]">
            Market Note:{' '}
          </span>
          {activeSnapshot.news_flag}
        </div>
      )}

      {/* Chart Section */}
      {activeSnapshot && (
        <div className="rounded-xl border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-4 sm:p-5 space-y-4">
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

            <div className="inline-flex rounded-lg border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] p-0.5">
              {(['24H', '7D', '30D', 'ALL'] as TimeframeKey[]).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                    timeframe === tf
                      ? 'bg-[var(--color-ink)] text-[var(--color-canvas)]'
                      : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>

          <MarketChart
            points={filteredHistory}
            timeframe={timeframe}
            isPositive={Number(activeSnapshot.day_change_pct) >= 0}
            indexName={activeSnapshot.name}
          />
        </div>
      )}

      {/* Top Gainer / Top Loser */}
      {activeSnapshot && (activeSnapshot.top_gainer || activeSnapshot.top_loser) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {activeSnapshot.top_gainer && (
            <div className="rounded-xl border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-4">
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
            <div className="rounded-xl border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-4">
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

      {/* Constituents Table */}
      {activeSnapshot && (
        <div className="rounded-xl border border-[var(--color-border-hairline)] bg-[var(--color-surface)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-hairline)] px-4 py-3">
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">
              {activeSnapshot.name} Constituents
            </h2>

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
                className="w-full rounded-lg border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] py-1.5 pl-8 pr-3 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]"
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
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-hairline)] bg-[var(--color-canvas)] text-[11px] font-medium text-[var(--color-ink-muted)]">
                    <th className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleSort('symbol')}
                        className="hover:text-[var(--color-ink)]"
                      >
                        Stock {sortKey === 'symbol' ? (sortAsc ? '↑' : '↓') : ''}
                      </button>
                    </th>
                    <th className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('price')}
                        className="hover:text-[var(--color-ink)]"
                      >
                        Price {sortKey === 'price' ? (sortAsc ? '↑' : '↓') : ''}
                      </button>
                    </th>
                    <th className="px-4 py-2.5 text-right">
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
                    </th>
                    <th className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('volume')}
                        className="hover:text-[var(--color-ink)]"
                      >
                        Volume{' '}
                        {sortKey === 'volume' ? (sortAsc ? '↑' : '↓') : ''}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border-hairline)]">
                  {stocks.map((stock) => {
                    const pos = Number(stock.day_change_pct) >= 0
                    return (
                      <tr
                        key={stock.symbol}
                        className="hover:bg-[var(--color-canvas)]/60"
                      >
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-[var(--color-ink)]">
                            {stock.symbol}
                          </div>
                          <div className="text-[11px] text-[var(--color-ink-muted)]">
                            {stock.name}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-medium tabular-nums text-[var(--color-ink)]">
                          ₹{formatPrice(Number(stock.price))}
                        </td>
                        <td
                          className="px-4 py-2.5 text-right font-semibold tabular-nums"
                          style={{
                            color: pos
                              ? 'var(--color-credit)'
                              : 'var(--color-debit)',
                          }}
                        >
                          {pos ? '+' : ''}
                          {Number(stock.day_change_pct).toFixed(2)}%
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[var(--color-ink-muted)]">
                          {formatCompactVolume(Number(stock.volume))}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
