import { useMemo, useState } from 'react'
import { SearchIcon } from '../../components/icons/Icons'
import { MarketChart } from './MarketChart'
import {
  scaleToFiveKBase,
  type ChartMode,
  type MarketHistoryPoint,
  type MarketSnapshot,
  type MarketStock,
  type TimeframeKey,
} from './marketTypes'
import { formatCompactVolume, formatPrice } from './marketUtils'

type SortKey = 'symbol' | 'price' | 'day_change_pct' | 'volume'

interface MarketOverviewTabProps {
  snapshots: MarketSnapshot[]
  activeSnapshot: MarketSnapshot | null
  openByIndex: Map<string, number>
  selectedIndexId: string
  onSelectIndex: (id: string) => void
  filteredHistory: MarketHistoryPoint[]
  timeframe: TimeframeKey
  onTimeframeChange: (tf: TimeframeKey) => void
  chartMode: ChartMode
  onChartModeChange: (mode: ChartMode) => void
  hasNiftyCompare: boolean
  isLoading: boolean
  configured: boolean
  hasError: boolean
}

export function MarketOverviewTab({
  snapshots,
  activeSnapshot,
  openByIndex,
  selectedIndexId,
  onSelectIndex,
  filteredHistory,
  timeframe,
  onTimeframeChange,
  chartMode,
  onChartModeChange,
  hasNiftyCompare,
  isLoading,
  configured,
  hasError,
}: MarketOverviewTabProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('day_change_pct')
  const [sortAsc, setSortAsc] = useState(false)
  const [visibleCountByIndex, setVisibleCountByIndex] = useState<
    Record<string, number>
  >({})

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
    return { up, down, flat: Math.max(0, list.length - up - down), total: list.length }
  }, [activeSnapshot])

  const activeIndexKey = activeSnapshot?.id ?? selectedIndexId
  const visibleLimit = visibleCountByIndex[activeIndexKey] ?? 8
  const visibleStocks = useMemo(
    () => stocks.slice(0, visibleLimit),
    [stocks, visibleLimit],
  )
  const hasMoreStocks = stocks.length > visibleStocks.length
  const activeOpenValue = activeSnapshot
    ? (openByIndex.get(activeSnapshot.id) ?? null)
    : null

  function handleSort(nextKey: SortKey) {
    if (sortKey === nextKey) setSortAsc((prev) => !prev)
    else {
      setSortKey(nextKey)
      setSortAsc(nextKey === 'symbol')
    }
  }

  return (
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

      {!isLoading && configured && snapshots.length === 0 && !hasError && (
        <div className="rounded-[12px] border border-dashed border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-8 text-center">
          <p className="text-sm font-medium text-[var(--color-ink)]">
            No market snapshot received yet
          </p>
          <p className="mt-1.5 text-xs text-[var(--color-ink-muted)]">
            Send a <code className="text-[var(--color-ink)]">PUT /api/market/snapshot</code>{' '}
            update with <code className="text-[var(--color-ink)]">X-API-Key</code> to populate indices.
          </p>
        </div>
      )}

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
                onClick={() => onSelectIndex(idx.id)}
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
                      backgroundColor: isPos ? 'var(--color-credit)' : 'var(--color-debit)',
                    }}
                  />
                )}
                <div className="flex items-start justify-between gap-2 pl-1">
                  <div>
                    <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-ink-muted)]">
                      {idx.name}
                    </span>
                    <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-[var(--color-ink)]">
                      ₹{formatPrice(Number(idx.value))}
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
                  <span>Open: {idxOpen !== null ? `₹${formatPrice(idxOpen)}` : '—'}</span>
                  <span>Vol: {formatCompactVolume(Number(idx.total_volume))}</span>
                  <span>{Array.isArray(idx.stocks) ? idx.stocks.length : 0} stocks</span>
                </div>
              </button>
            )
          })}
        </div>
      )}

      {activeSnapshot?.nifty_value != null && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2.5 tabular-nums">
            <span className="font-medium text-[var(--color-ink-muted)]">Nifty 50</span>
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
              ₹5,000-Base: {activeSnapshot.name} ₹
              {formatPrice(
                scaleToFiveKBase(Number(activeSnapshot.normalized_value ?? activeSnapshot.value)),
              )}{' '}
              vs Nifty ₹{formatPrice(scaleToFiveKBase(Number(activeSnapshot.nifty_normalized)))}
            </span>
          )}
        </div>
      )}

      {activeSnapshot?.news_flag && (
        <div className="rounded-[12px] border border-[var(--color-warning)]/30 bg-[var(--color-warning)]/8 px-4 py-3 text-xs text-[var(--color-ink)]">
          <span className="font-semibold text-[var(--color-warning)]">Market Note: </span>
          {activeSnapshot.news_flag}
        </div>
      )}

      {activeSnapshot && (
        <div className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-4 sm:p-5 space-y-4 surface-specular">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-ink)]">
                {activeSnapshot.name} Performance
              </h2>
              <p className="text-[11px] text-[var(--color-ink-muted)]">
                {filteredHistory.length} recorded {filteredHistory.length === 1 ? 'point' : 'points'} · {timeframe}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {hasNiftyCompare && (
                <div className="inline-flex rounded-[8px] bg-[var(--color-elevated)] p-0.5">
                  {([
                    { id: 'value', label: 'Index' },
                    { id: 'nifty_compare', label: 'vs Nifty %' },
                  ] as Array<{ id: ChartMode; label: string }>).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChartModeChange(m.id)}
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
                    onClick={() => onTimeframeChange(tf)}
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

          {breadth.total > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[11px] text-[var(--color-ink-muted)] tabular-nums">
                <span>
                  Breadth: <strong className="text-[var(--color-credit)]">{breadth.up} up</strong> ·{' '}
                  <strong className="text-[var(--color-debit)]">{breadth.down} down</strong>
                  {breadth.flat > 0 ? ` · ${breadth.flat} flat` : ''}
                </span>
                <span>{Math.round((breadth.up / breadth.total) * 100)}% advancing</span>
              </div>
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-elevated)]">
                <div style={{ width: `${(breadth.up / breadth.total) * 100}%`, backgroundColor: 'var(--color-credit)' }} />
                <div style={{ width: `${(breadth.down / breadth.total) * 100}%`, backgroundColor: 'var(--color-debit)' }} />
              </div>
            </div>
          )}
        </div>
      )}

      {activeSnapshot && (activeSnapshot.top_gainer || activeSnapshot.top_loser) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {(['top_gainer', 'top_loser'] as const).map((key) => {
            const stock = activeSnapshot[key]
            if (!stock) return null
            const isGainer = key === 'top_gainer'
            return (
              <div
                key={key}
                className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-4 surface-specular"
              >
                <div
                  className="text-[11px] font-medium uppercase tracking-wider"
                  style={{ color: isGainer ? 'var(--color-credit)' : 'var(--color-debit)' }}
                >
                  {isGainer ? 'Top Gainer' : 'Top Loser'}
                </div>
                <div className="mt-1.5 flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-sm font-semibold text-[var(--color-ink)]">{stock.symbol}</span>
                    <span className="ml-2 text-xs text-[var(--color-ink-muted)] truncate">{stock.name}</span>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <div className="text-sm font-semibold text-[var(--color-ink)]">
                      ₹{formatPrice(Number(stock.price))}
                    </div>
                    <div
                      className="text-xs font-medium"
                      style={{ color: isGainer ? 'var(--color-credit)' : 'var(--color-debit)' }}
                    >
                      {isGainer ? '+' : ''}
                      {Number(stock.day_change_pct).toFixed(2)}%
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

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
              {searchQuery ? 'No matching stocks found.' : 'No constituent stocks included in this snapshot.'}
            </div>
          ) : (
            <div>
              <div className="grid grid-cols-12 items-center border-b border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-4 py-2 text-[11px] font-medium text-[var(--color-ink-muted)]">
                {([
                  { key: 'symbol', label: 'Stock', cls: 'col-span-5' },
                  { key: 'price', label: 'Price', cls: 'col-span-3 text-right' },
                  { key: 'day_change_pct', label: 'Day %', cls: 'col-span-2 text-right' },
                  { key: 'volume', label: 'Vol', cls: 'col-span-2 text-right' },
                ] as const).map((col) => (
                  <div key={col.key} className={col.cls}>
                    <button type="button" onClick={() => handleSort(col.key)} className="hover:text-[var(--color-ink)]">
                      {col.label} {sortKey === col.key ? (sortAsc ? '↑' : '↓') : ''}
                    </button>
                  </div>
                ))}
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
                        <div className="truncate font-semibold text-[var(--color-ink)]">{stock.symbol}</div>
                        <div className="truncate text-[11px] text-[var(--color-ink-muted)]">{stock.name}</div>
                      </div>
                      <div className="col-span-3 text-right tabular-nums">
                        <div className="font-medium text-[var(--color-ink)]">₹{formatPrice(Number(stock.price))}</div>
                        {stock.open !== undefined && (
                          <div className="text-[10px] text-[var(--color-ink-muted)]">
                            Open ₹{formatPrice(Number(stock.open))}
                          </div>
                        )}
                      </div>
                      <div
                        className="col-span-2 text-right font-semibold tabular-nums"
                        style={{ color: pos ? 'var(--color-credit)' : 'var(--color-debit)' }}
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
  )
}
