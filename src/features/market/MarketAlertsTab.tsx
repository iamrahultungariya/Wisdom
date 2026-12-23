import type { MarketAlert } from './marketTypes'
import {
  ALERT_TYPE_LABELS,
  formatPrice,
  formatUpdatedDate,
  formatUpdatedTime,
} from './marketUtils'

export function MarketAlertsTab({
  alerts,
  onMarkRead,
}: {
  alerts: MarketAlert[]
  onMarkRead: (id: string) => void
}) {
  return (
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
                <p className="text-xs text-[var(--color-ink)]">{alert.message}</p>
                <p className="text-[11px] text-[var(--color-ink-muted)]">
                  {formatUpdatedTime(alert.created_at)} ·{' '}
                  {formatUpdatedDate(alert.created_at)}
                </p>
              </div>
              {!alert.is_read && (
                <button
                  type="button"
                  onClick={() => onMarkRead(alert.id)}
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
  )
}
