import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { RefreshIcon } from '../../components/icons/Icons'
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabase'
import { MarketAlertsTab } from './MarketAlertsTab'
import { MarketOverviewTab } from './MarketOverviewTab'
import { MarketPicksTab } from './MarketPicksTab'
import { MarketRebalancesTab } from './MarketRebalancesTab'
import type { ChartMode, MarketTab, TimeframeKey } from './marketTypes'
import {
  fetchMarketBundle,
  formatUpdatedDate,
  formatUpdatedTime,
  getIstDateKey,
  TIMEFRAME_MS,
} from './marketUtils'

export function MarketView() {
  const queryClient = useQueryClient()
  const configured = isSupabaseConfigured()

  const [activeTab, setActiveTab] = useState<MarketTab>('overview')
  const [selectedIndexId, setSelectedIndexId] = useState<string>('shree25')
  const [timeframe, setTimeframe] = useState<TimeframeKey>('24H')
  const [chartMode, setChartMode] = useState<ChartMode>('value')
  const [selectedPickDate, setSelectedPickDate] = useState<string>('')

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

  const activeSnapshot = useMemo(
    () => (snapshots.length === 0 ? null : (snapshots.find((s) => s.id === selectedIndexId) ?? snapshots[0])),
    [snapshots, selectedIndexId],
  )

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
      if (firstToday) map.set(snap.id, Number(firstToday.value))
    }
    return map
  }, [snapshots, history])

  const filteredHistory = useMemo(() => {
    if (!activeSnapshot) return []
    const indexPoints = history.filter((h) => h.index_id === activeSnapshot.id)
    const snapTs = new Date(activeSnapshot.updated_at).getTime()
    const lastHistTs =
      indexPoints.length > 0
        ? new Date(indexPoints[indexPoints.length - 1].recorded_at).getTime()
        : 0
    if (!Number.isNaN(snapTs) && snapTs > lastHistTs) {
      indexPoints.push({
        id: -1,
        index_id: activeSnapshot.id,
        value: activeSnapshot.value,
        normalized_value: activeSnapshot.normalized_value,
        day_change_pct: activeSnapshot.day_change_pct,
        total_volume: activeSnapshot.total_volume,
        source: activeSnapshot.source,
        nifty_value: activeSnapshot.nifty_value,
        nifty_normalized: activeSnapshot.nifty_normalized,
        nifty_day_change_pct: activeSnapshot.nifty_day_change_pct,
        recorded_at: activeSnapshot.updated_at,
      })
    }
    const windowMs = TIMEFRAME_MS[timeframe]
    if (!windowMs) return indexPoints
    const anchorMs = Math.max(fetchedAtMs, !Number.isNaN(snapTs) ? snapTs : 0, lastHistTs)
    if (anchorMs <= 0) return indexPoints
    const recent = indexPoints.filter((h) => new Date(h.recorded_at).getTime() >= anchorMs - windowMs)
    if (recent.length > 0) return recent
    const latestDayKey = getIstDateKey(indexPoints[indexPoints.length - 1]?.recorded_at ?? '')
    const latestDayPoints = indexPoints.filter((h) => getIstDateKey(h.recorded_at) === latestDayKey)
    return latestDayPoints.length > 0 ? latestDayPoints : indexPoints.slice(-24)
  }, [history, activeSnapshot, timeframe, fetchedAtMs])

  const hasNiftyCompare = useMemo(
    () => filteredHistory.some((h) => h.nifty_normalized !== null && h.nifty_normalized !== undefined),
    [filteredHistory],
  )
  const pickDates = useMemo(() => Array.from(new Set(picks.map((p) => p.date))), [picks])
  const activePickDate = selectedPickDate || pickDates[0] || ''
  const datePicksCount = useMemo(
    () => picks.filter((p) => p.date === activePickDate).length,
    [picks, activePickDate],
  )
  const unreadAlertsCount = useMemo(() => alerts.filter((a) => !a.is_read).length, [alerts])

  const latestUpdatedAt = activeSnapshot?.updated_at ?? snapshots[0]?.updated_at
  const stale = useMemo(() => {
    if (!latestUpdatedAt || fetchedAtMs === 0) return false
    const ts = new Date(latestUpdatedAt).getTime()
    return Number.isNaN(ts) || fetchedAtMs - ts > 2 * 60 * 60 * 1000
  }, [latestUpdatedAt, fetchedAtMs])

  async function markAlertRead(id: string) {
    const supabase = getSupabaseClient()
    if (!supabase) return
    const { error: updErr } = await supabase.from('market_alerts').update({ is_read: true }).eq('id', id)
    if (updErr) {
      toast.error(updErr.message)
      return
    }
    void queryClient.invalidateQueries({ queryKey: ['market-bundle'] })
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--color-ink)]">Market</h1>
            {activeSnapshot && (
              <span className="rounded-[6px] bg-[var(--color-elevated)] px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-[var(--color-ink-muted)]">
                {activeSnapshot.source}
              </span>
            )}
            <span className="rounded-[6px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-ink-muted)] tabular-nums">
              ₹5,000 Base
            </span>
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

      <div className="inline-flex flex-wrap items-center gap-1 rounded-[10px] bg-[var(--color-surface)] p-1">
        {([
          { id: 'overview', label: 'Overview' },
          { id: 'picks', label: `Top Picks${datePicksCount ? ` (${datePicksCount})` : ''}` },
          { id: 'rebalances', label: 'Rebalances' },
          { id: 'alerts', label: 'Alerts', badge: unreadAlertsCount },
        ] as Array<{ id: MarketTab; label: string; badge?: number }>).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-xs font-medium transition ${
              activeTab === tab.id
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
        ))}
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

      {activeTab === 'overview' && (
        <MarketOverviewTab
          snapshots={snapshots}
          activeSnapshot={activeSnapshot}
          openByIndex={openByIndex}
          selectedIndexId={selectedIndexId}
          onSelectIndex={setSelectedIndexId}
          filteredHistory={filteredHistory}
          timeframe={timeframe}
          onTimeframeChange={setTimeframe}
          chartMode={chartMode}
          onChartModeChange={setChartMode}
          hasNiftyCompare={hasNiftyCompare}
          isLoading={isLoading}
          configured={configured}
          hasError={Boolean(error)}
        />
      )}
      {activeTab === 'picks' && (
        <MarketPicksTab
          picks={picks}
          pickDates={pickDates}
          activePickDate={activePickDate}
          onSelectPickDate={setSelectedPickDate}
        />
      )}
      {activeTab === 'rebalances' && <MarketRebalancesTab rebalances={rebalances} />}
      {activeTab === 'alerts' && (
        <MarketAlertsTab alerts={alerts} onMarkRead={(id) => void markAlertRead(id)} />
      )}
    </div>
  )
}
