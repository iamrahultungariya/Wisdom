import { useMemo, useState } from 'react'
import { Select } from '../../components/ui/Select'
import { normalizePickSide, type MarketPick } from './marketTypes'
import { formatPrice, formatUpdatedTime } from './marketUtils'

type PickFilter = 'all' | 'long' | 'short' | 'pending' | 'decided'

function PickRangeBar({
  stopLoss,
  entryLow,
  entryHigh,
  targetLow,
  targetHigh,
  currentPrice,
  isShort,
}: {
  stopLoss: number
  entryLow: number
  entryHigh: number
  targetLow: number
  targetHigh: number
  currentPrice: number
  isShort: boolean
}) {
  const values = [
    stopLoss,
    entryLow,
    entryHigh,
    targetLow,
    targetHigh,
    currentPrice,
  ].filter((v) => Number.isFinite(v) && v > 0)
  if (values.length < 2) return null

  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pct = (v: number) => Math.max(0, Math.min(100, ((v - min) / span) * 100))

  const eLeft = Math.min(pct(entryLow), pct(entryHigh))
  const eWidth = Math.max(3, Math.abs(pct(entryHigh) - pct(entryLow)))
  const tLeft = Math.min(pct(targetLow), pct(targetHigh))
  const tWidth = Math.max(3, Math.abs(pct(targetHigh) - pct(targetLow)))

  return (
    <div className="space-y-1">
      <div className="relative h-2 w-full rounded-full bg-[var(--color-elevated)] overflow-visible">
        <div
          title={isShort ? 'Short Entry Zone' : 'Buy Entry Zone'}
          className="absolute top-0 h-2 rounded-full opacity-45"
          style={{
            left: `${eLeft}%`,
            width: `${eWidth}%`,
            backgroundColor: isShort ? 'var(--color-warning)' : 'var(--color-accent)',
          }}
        />
        <div
          title="Target Zone"
          className="absolute top-0 h-2 rounded-full opacity-55"
          style={{
            left: `${tLeft}%`,
            width: `${tWidth}%`,
            backgroundColor: 'var(--color-credit)',
          }}
        />
        <div
          title={`Stop Loss ₹${formatPrice(stopLoss)}`}
          className="absolute -top-0.5 h-3 w-1 rounded-full"
          style={{
            left: `${pct(stopLoss)}%`,
            transform: 'translateX(-50%)',
            backgroundColor: 'var(--color-debit)',
          }}
        />
        <div
          title={`Current ₹${formatPrice(currentPrice)}`}
          className="absolute -top-1 h-4 w-4 rounded-full border-2 border-[var(--color-canvas)] bg-[var(--color-ink)] shadow-xs"
          style={{ left: `${pct(currentPrice)}%`, transform: 'translateX(-50%)' }}
        />
      </div>
      <div className="flex items-center justify-between text-[10px] text-[var(--color-ink-muted)] tabular-nums">
        <span>Low ₹{formatPrice(min)}</span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-debit)]" />
            SL
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: isShort ? 'var(--color-warning)' : 'var(--color-accent)',
              }}
            />
            {isShort ? 'Short' : 'Entry'}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-credit)]" />
            Target
          </span>
        </span>
        <span>High ₹{formatPrice(max)}</span>
      </div>
    </div>
  )
}

export function MarketPicksTab({
  picks,
  pickDates,
  activePickDate,
  onSelectPickDate,
}: {
  picks: MarketPick[]
  pickDates: string[]
  activePickDate: string
  onSelectPickDate: (date: string) => void
}) {
  const [pickFilter, setPickFilter] = useState<PickFilter>('all')

  const datePicks = useMemo(
    () => picks.filter((p) => p.date === activePickDate),
    [picks, activePickDate],
  )
  const shortCountOnDate = useMemo(
    () => datePicks.filter((p) => normalizePickSide(p) === 'short').length,
    [datePicks],
  )
  const visiblePicks = useMemo(
    () =>
      datePicks.filter((p) => {
        const side = normalizePickSide(p)
        if (pickFilter === 'long') return side === 'long'
        if (pickFilter === 'short') return side === 'short'
        if (pickFilter === 'pending') return p.status === 'pending'
        if (pickFilter === 'decided')
          return p.status === 'target_hit' || p.status === 'sl_hit'
        return true
      }),
    [datePicks, pickFilter],
  )

  const scorecard = useMemo(() => {
    const targetHit = picks.filter((p) => p.status === 'target_hit').length
    const slHit = picks.filter((p) => p.status === 'sl_hit').length
    const decided = targetHit + slHit
    const withResult = picks.filter(
      (p) => p.result_pct !== null && Number.isFinite(Number(p.result_pct)),
    )
    return {
      total: picks.length,
      targetHit,
      slHit,
      accuracyPct: decided > 0 ? (targetHit / decided) * 100 : null,
      avgResultPct:
        withResult.length > 0
          ? withResult.reduce((sum, p) => sum + Number(p.result_pct), 0) /
            withResult.length
          : null,
    }
  }, [picks])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: 'Total Picks', value: String(scorecard.total) },
          { label: 'Target Hit', value: String(scorecard.targetHit), color: 'var(--color-credit)' },
          { label: 'SL Hit', value: String(scorecard.slHit), color: 'var(--color-debit)' },
          {
            label: 'Accuracy',
            value: scorecard.accuracyPct !== null ? `${scorecard.accuracyPct.toFixed(0)}%` : '—',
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
            className="relative overflow-hidden rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-3.5 surface-specular"
          >
            {stat.color && (
              <span className="absolute inset-x-0 top-0 h-[2px]" style={{ backgroundColor: stat.color }} />
            )}
            <div className="text-[11px] text-[var(--color-ink-muted)]">{stat.label}</div>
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
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-3 surface-specular">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-[8px] bg-[var(--color-elevated)] p-0.5">
            {([
              { id: 'all', label: `All (${datePicks.length})` },
              { id: 'long', label: `Long (${datePicks.length - shortCountOnDate})` },
              { id: 'short', label: `Short (${shortCountOnDate})` },
              { id: 'pending', label: 'Pending' },
              { id: 'decided', label: 'Hit / SL' },
            ] as Array<{ id: PickFilter; label: string }>).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPickFilter(f.id)}
                className={`rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition ${
                  pickFilter === f.id
                    ? 'bg-[var(--color-canvas)] text-[var(--color-ink)] shadow-xs'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <Select
            ariaLabel="Select pick date"
            size="sm"
            searchable={false}
            align="right"
            value={activePickDate}
            onChange={onSelectPickDate}
            options={pickDates.map((d) => ({ value: d, label: d }))}
            className="w-[144px]"
          />
        </div>
      )}

      {datePicks[0]?.market_context && (
        <div className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] px-4 py-3 text-xs text-[var(--color-ink)] surface-specular">
          <span className="font-semibold text-[var(--color-ink-muted)]">Market Context: </span>
          {datePicks[0].market_context}
        </div>
      )}

      {visiblePicks.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-8 text-center text-xs text-[var(--color-ink-muted)]">
          {datePicks.length === 0 ? (
            <>
              No daily picks received yet. Muse will push them via{' '}
              <code className="text-[var(--color-ink)]">PUT /api/market/picks</code>.
            </>
          ) : (
            'No picks match the selected filter on this date.'
          )}
        </div>
      ) : (
        <div className="grid gap-3.5 lg:grid-cols-2">
          {visiblePicks.map((pick) => {
            const isShort = normalizePickSide(pick) === 'short'
            const accentColor = isShort ? 'var(--color-debit)' : 'var(--color-credit)'
            return (
              <article
                key={`${pick.date}-${pick.rank}`}
                className="relative overflow-hidden rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-4 space-y-3.5 surface-specular"
                style={{ borderLeftWidth: 3, borderLeftColor: accentColor }}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] bg-[var(--color-elevated)] text-[11px] font-bold tabular-nums text-[var(--color-ink)]">
                      #{pick.rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[15px] font-semibold text-[var(--color-ink)] tracking-tight">
                          {pick.symbol}
                        </span>
                        <span
                          className="rounded-[5px] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                          style={{
                            color: accentColor,
                            backgroundColor: `color-mix(in srgb, ${accentColor} 14%, transparent)`,
                          }}
                        >
                          {isShort ? '↓ SHORT' : '↑ LONG'}
                        </span>
                        {pick.sector && (
                          <span className="rounded-[5px] bg-[var(--color-elevated)] px-1.5 py-0.5 text-[10px] text-[var(--color-ink-muted)]">
                            {pick.sector}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--color-ink-muted)] truncate">
                        {pick.name}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <span className="rounded-[5px] bg-[var(--color-elevated)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--color-ink)]">
                      {pick.conviction}
                    </span>
                    <span
                      className="rounded-[5px] px-2 py-0.5 text-[10px] font-semibold uppercase"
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

                <p className="text-xs leading-relaxed text-[var(--color-ink)]/90">{pick.reason}</p>

                <div className="flex flex-wrap items-center gap-1.5 text-[10px] tabular-nums">
                  {pick.chase_warning && (
                    <span className="rounded-[5px] bg-[var(--color-warning)]/15 px-2 py-0.5 font-semibold text-[var(--color-warning)]">
                      Chase Warning
                    </span>
                  )}
                  {pick.gap_pct != null && Number.isFinite(Number(pick.gap_pct)) && (
                    <span className="rounded-[5px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-2 py-0.5 text-[var(--color-ink-muted)]">
                      Gap: {Number(pick.gap_pct) >= 0 ? '+' : ''}
                      {Number(pick.gap_pct).toFixed(2)}%
                    </span>
                  )}
                  {pick.volume_multiple != null && Number.isFinite(Number(pick.volume_multiple)) && (
                    <span className="rounded-[5px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-2 py-0.5 text-[var(--color-ink-muted)]">
                      Vol: {Number(pick.volume_multiple).toFixed(1)}x
                    </span>
                  )}
                  {pick.price_time && (
                    <span className="rounded-[5px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-2 py-0.5 text-[var(--color-ink-muted)]">
                      @ {formatUpdatedTime(pick.price_time)}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5 rounded-[9px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] p-3 text-xs tabular-nums sm:grid-cols-4">
                  <div>
                    <div className="text-[10px] text-[var(--color-ink-muted)]">Current</div>
                    <div className="mt-0.5 font-semibold text-[var(--color-ink)]">
                      ₹{formatPrice(Number(pick.current_price))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--color-ink-muted)]">
                      {isShort ? 'Short Zone' : 'Buy Zone'}
                    </div>
                    <div className="mt-0.5 font-medium text-[var(--color-ink)]">
                      ₹{formatPrice(Number(pick.buy_low))}–{formatPrice(Number(pick.buy_high))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--color-ink-muted)]">
                      {isShort ? 'Target (↓)' : 'Target (↑)'}
                    </div>
                    <div className="mt-0.5 font-semibold text-[var(--color-credit)]">
                      ₹{formatPrice(Number(pick.target_low))}–{formatPrice(Number(pick.target_high))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--color-ink-muted)]">Stop Loss · R:R</div>
                    <div className="mt-0.5 font-semibold text-[var(--color-debit)]">
                      ₹{formatPrice(Number(pick.stop_loss))}
                      <span className="ml-1 font-medium text-[var(--color-ink-muted)]">
                        1:{Number(pick.risk_reward).toFixed(1)}
                      </span>
                    </div>
                  </div>
                </div>

                <PickRangeBar
                  stopLoss={Number(pick.stop_loss)}
                  entryLow={Number(pick.buy_low)}
                  entryHigh={Number(pick.buy_high)}
                  targetLow={Number(pick.target_low)}
                  targetHigh={Number(pick.target_high)}
                  currentPrice={Number(pick.current_price)}
                  isShort={isShort}
                />

                {(pick.exit_price != null || pick.result_pct != null) && (
                  <div className="flex items-center justify-between border-t border-[var(--color-border-hairline)] pt-2 text-[11px] tabular-nums">
                    <span className="text-[var(--color-ink-muted)]">
                      {pick.exit_price != null ? `Exit: ₹${formatPrice(Number(pick.exit_price))}` : 'Outcome'}
                    </span>
                    {pick.result_pct != null && (
                      <span
                        className="font-semibold"
                        style={{
                          color: Number(pick.result_pct) >= 0 ? 'var(--color-credit)' : 'var(--color-debit)',
                        }}
                      >
                        {Number(pick.result_pct) >= 0 ? '+' : ''}
                        {Number(pick.result_pct).toFixed(2)}%
                      </span>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
