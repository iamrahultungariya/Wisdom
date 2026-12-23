import { useMemo, useState } from 'react'
import type { MarketRebalance, RebalanceStock } from './marketTypes'
import { formatPctBadge, formatPrice, formatUpdatedDate } from './marketUtils'

type RebalanceIndexFilter = 'all' | 'shree25' | 'kuberji11'

function RebalanceColumn({
  label,
  stocks,
  accentColor,
  emptyLabel,
}: {
  label: string
  stocks: RebalanceStock[]
  accentColor: string
  emptyLabel: string
}) {
  return (
    <div
      className="rounded-[9px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] p-3.5 space-y-2.5"
      style={{ borderLeftWidth: 3, borderLeftColor: accentColor }}
    >
      <div
        className="text-[11px] font-semibold uppercase tracking-wider"
        style={{ color: accentColor }}
      >
        {label} ({stocks.length})
      </div>
      {stocks.length === 0 ? (
        <p className="text-xs text-[var(--color-ink-muted)]">{emptyLabel}</p>
      ) : (
        <div className="divide-y divide-[var(--color-border-hairline)]">
          {stocks.map((s) => (
            <div key={s.symbol} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    {s.symbol}
                  </span>
                  <span className="ml-1.5 text-[11px] text-[var(--color-ink-muted)] truncate">
                    {s.name}
                  </span>
                </div>
                <span className="text-xs font-semibold text-[var(--color-ink)] tabular-nums shrink-0">
                  ₹{formatPrice(Number(s.price))}
                </span>
              </div>
              <p className="text-[11px] text-[var(--color-ink-muted)] leading-snug">
                {s.reason}
              </p>
              {(s.return_1w_pct !== undefined || s.return_1m_pct !== undefined) && (
                <div className="flex items-center gap-1.5 pt-0.5 text-[10px] tabular-nums">
                  {([
                    { label: '1W', val: s.return_1w_pct },
                    { label: '1M', val: s.return_1m_pct },
                  ] as const)
                    .filter((item) => item.val !== undefined)
                    .map((item) => {
                      const val = item.val as number
                      const c = val >= 0 ? 'var(--color-credit)' : 'var(--color-debit)'
                      return (
                        <span
                          key={item.label}
                          className="rounded px-1.5 py-0.5 font-medium"
                          style={{
                            color: c,
                            backgroundColor: `color-mix(in srgb, ${c} 10%, transparent)`,
                          }}
                        >
                          {item.label}: {formatPctBadge(val)}
                        </span>
                      )
                    })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function MarketRebalancesTab({
  rebalances,
}: {
  rebalances: MarketRebalance[]
}) {
  const [filter, setFilter] = useState<RebalanceIndexFilter>('all')

  const filtered = useMemo(
    () => (filter === 'all' ? rebalances : rebalances.filter((r) => r.index_id === filter)),
    [rebalances, filter],
  )
  const totals = useMemo(() => {
    let added = 0
    let removed = 0
    for (const r of filtered) {
      added += r.stocks_in.length
      removed += r.stocks_out.length
    }
    return { count: filtered.length, added, removed }
  }, [filtered])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-3.5 surface-specular">
        <div className="inline-flex items-center gap-1 rounded-[8px] bg-[var(--color-elevated)] p-0.5">
          {([
            { id: 'all', label: 'All Indices' },
            { id: 'shree25', label: 'Shree25' },
            { id: 'kuberji11', label: 'Kuberji11' },
          ] as Array<{ id: RebalanceIndexFilter; label: string }>).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition ${
                filter === f.id
                  ? 'bg-[var(--color-canvas)] text-[var(--color-ink)] shadow-xs'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 text-xs tabular-nums">
          <span className="text-[var(--color-ink-muted)]">
            {totals.count} {totals.count === 1 ? 'cycle' : 'cycles'}
          </span>
          <span className="rounded-[5px] bg-[var(--color-credit)]/12 px-2 py-0.5 font-semibold text-[var(--color-credit)]">
            +{totals.added} IN
          </span>
          <span className="rounded-[5px] bg-[var(--color-debit)]/12 px-2 py-0.5 font-semibold text-[var(--color-debit)]">
            -{totals.removed} OUT
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-8 text-center text-xs text-[var(--color-ink-muted)]">
          No Saturday rebalance history yet. Updates sent to{' '}
          <code className="text-[var(--color-ink)]">PUT /api/market/rebalance</code> will appear here.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((reb) => (
            <article
              key={`${reb.date}-${reb.index_id}`}
              className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] overflow-hidden surface-specular"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border-hairline)] bg-[var(--color-canvas)]/50 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[var(--color-ink)] tabular-nums">
                    {formatUpdatedDate(reb.date) || reb.date}
                  </span>
                  <span className="rounded-[6px] border border-[var(--color-border-hairline)] bg-[var(--color-elevated)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-ink)]">
                    {reb.index_id}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] tabular-nums">
                  <span className="text-[var(--color-debit)] font-medium">
                    {reb.stocks_out.length} out
                  </span>
                  <span className="text-[var(--color-ink-muted)]">→</span>
                  <span className="text-[var(--color-credit)] font-medium">
                    {reb.stocks_in.length} in
                  </span>
                </div>
              </div>
              {reb.note && (
                <div className="border-b border-[var(--color-border-hairline)] bg-[var(--color-elevated)]/40 px-4 py-2 text-xs text-[var(--color-ink-muted)]">
                  {reb.note}
                </div>
              )}
              <div className="grid gap-3 p-4 sm:grid-cols-2">
                <RebalanceColumn
                  label="Removed"
                  stocks={reb.stocks_out}
                  accentColor="var(--color-debit)"
                  emptyLabel="No removals this cycle"
                />
                <RebalanceColumn
                  label="Added"
                  stocks={reb.stocks_in}
                  accentColor="var(--color-credit)"
                  emptyLabel="No additions this cycle"
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
