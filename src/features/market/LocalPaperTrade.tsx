import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import type { MarketSnapshot, MarketStock } from './marketTypes'

/**
 * TEMPORARY 1-WEEK LOCAL PAPER TRADING MODULE
 * Stored strictly in localStorage (`wisdom.temp_paper_trade.v1`) — zero DB/Supabase footprint.
 * Safe to delete this file + its single tab in MarketView.tsx after 1 week.
 */
const STORAGE_KEY = 'wisdom.temp_paper_trade.v1'
const DEFAULT_CASH = 100_000

interface PaperPosition {
  symbol: string
  name: string
  indexId: string
  qty: number
  avgPrice: number
}

interface PaperTradeLog {
  id: string
  side: 'BUY' | 'SELL'
  symbol: string
  qty: number
  price: number
  total: number
  pnl?: number
  at: string
}

interface PaperPortfolioState {
  cash: number
  startingCash: number
  realizedPnl: number
  positions: Record<string, PaperPosition>
  trades: PaperTradeLog[]
}

function loadPaperState(): PaperPortfolioState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PaperPortfolioState>
      if (typeof parsed.cash === 'number' && parsed.positions && Array.isArray(parsed.trades)) {
        return {
          cash: parsed.cash,
          startingCash: typeof parsed.startingCash === 'number' ? parsed.startingCash : DEFAULT_CASH,
          realizedPnl: typeof parsed.realizedPnl === 'number' ? parsed.realizedPnl : 0,
          positions: parsed.positions,
          trades: parsed.trades,
        }
      }
    }
  } catch {
    // Fallback to clean state if localStorage is corrupt
  }
  return {
    cash: DEFAULT_CASH,
    startingCash: DEFAULT_CASH,
    realizedPnl: 0,
    positions: {},
    trades: [],
  }
}

function formatInr(n: number): string {
  return n.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

interface LocalPaperTradeProps {
  snapshots: MarketSnapshot[]
}

export function LocalPaperTrade({ snapshots }: LocalPaperTradeProps) {
  const [state, setState] = useState<PaperPortfolioState>(loadPaperState)
  const [cashInput, setCashInput] = useState<string>('50000')
  const [selectedSymbol, setSelectedSymbol] = useState<string>('')
  const [qtyInput, setQtyInput] = useState<string>('10')

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore storage quota errors
    }
  }, [state])

  // Build deduplicated stock lookup from all active snapshots
  const stockCatalog = useMemo(() => {
    const map = new Map<string, MarketStock & { indexId: string; indexName: string }>()
    for (const snap of snapshots) {
      for (const st of snap.stocks ?? []) {
        if (!map.has(st.symbol)) {
          map.set(st.symbol, {
            ...st,
            indexId: snap.id,
            indexName: snap.name,
          })
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.symbol.localeCompare(b.symbol))
  }, [snapshots])

  const priceBySymbol = useMemo(() => {
    const map = new Map<string, number>()
    for (const st of stockCatalog) {
      map.set(st.symbol, Number(st.price))
    }
    return map
  }, [stockCatalog])

  const activeStock = useMemo(() => {
    if (stockCatalog.length === 0) return null
    return stockCatalog.find((s) => s.symbol === selectedSymbol) ?? stockCatalog[0]
  }, [stockCatalog, selectedSymbol])

  const positionsList = useMemo(
    () => Object.values(state.positions).filter((p) => p.qty > 0),
    [state.positions],
  )

  const summary = useMemo(() => {
    let invested = 0
    let currentValue = 0
    for (const pos of positionsList) {
      const ltp = priceBySymbol.get(pos.symbol) ?? pos.avgPrice
      invested += pos.avgPrice * pos.qty
      currentValue += ltp * pos.qty
    }
    const unrealizedPnl = currentValue - invested
    const totalEquity = state.cash + currentValue
    const totalPnl = totalEquity - state.startingCash
    const totalPnlPct = state.startingCash > 0 ? (totalPnl / state.startingCash) * 100 : 0
    return { invested, currentValue, unrealizedPnl, totalEquity, totalPnl, totalPnlPct }
  }, [positionsList, priceBySymbol, state.cash, state.startingCash])

  function handleAddFreeCash() {
    const amt = Number(cashInput)
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error('Enter a valid cash amount')
      return
    }
    setState((prev) => ({
      ...prev,
      cash: prev.cash + amt,
      startingCash: prev.startingCash + amt,
    }))
    toast.success(`Added ₹${formatInr(amt)} virtual cash`)
  }

  function handleBuy() {
    if (!activeStock) return
    const qty = Math.floor(Number(qtyInput))
    if (!Number.isFinite(qty) || qty <= 0) {
      toast.error('Enter a valid quantity')
      return
    }
    const price = Number(activeStock.price)
    const cost = price * qty
    if (cost > state.cash) {
      toast.error(`Insufficient virtual cash (need ₹${formatInr(cost)})`)
      return
    }
    setState((prev) => {
      const existing = prev.positions[activeStock.symbol]
      const nextQty = (existing?.qty ?? 0) + qty
      const nextAvg = existing
        ? (existing.avgPrice * existing.qty + cost) / nextQty
        : price
      const log: PaperTradeLog = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        side: 'BUY',
        symbol: activeStock.symbol,
        qty,
        price,
        total: cost,
        at: new Date().toISOString(),
      }
      return {
        ...prev,
        cash: prev.cash - cost,
        positions: {
          ...prev.positions,
          [activeStock.symbol]: {
            symbol: activeStock.symbol,
            name: activeStock.name,
            indexId: activeStock.indexId,
            qty: nextQty,
            avgPrice: nextAvg,
          },
        },
        trades: [log, ...prev.trades].slice(0, 50),
      }
    })
    toast.success(`Bought ${qty} ${activeStock.symbol} @ ₹${formatInr(price)}`)
  }

  function handleSell(symbol: string, sellQtyInput?: number) {
    const pos = state.positions[symbol]
    if (!pos || pos.qty <= 0) {
      toast.error(`No open position in ${symbol}`)
      return
    }
    const qty = sellQtyInput ?? Math.floor(Number(qtyInput))
    if (!Number.isFinite(qty) || qty <= 0 || qty > pos.qty) {
      toast.error(`Enter qty between 1 and ${pos.qty}`)
      return
    }
    const ltp = priceBySymbol.get(symbol) ?? pos.avgPrice
    const proceeds = ltp * qty
    const tradePnl = (ltp - pos.avgPrice) * qty

    setState((prev) => {
      const cur = prev.positions[symbol]
      if (!cur) return prev
      const remaining = cur.qty - qty
      const nextPositions = { ...prev.positions }
      if (remaining <= 0) {
        delete nextPositions[symbol]
      } else {
        nextPositions[symbol] = { ...cur, qty: remaining }
      }
      const log: PaperTradeLog = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        side: 'SELL',
        symbol,
        qty,
        price: ltp,
        total: proceeds,
        pnl: tradePnl,
        at: new Date().toISOString(),
      }
      return {
        ...prev,
        cash: prev.cash + proceeds,
        realizedPnl: prev.realizedPnl + tradePnl,
        positions: nextPositions,
        trades: [log, ...prev.trades].slice(0, 50),
      }
    })
    toast.success(
      `Sold ${qty} ${symbol} @ ₹${formatInr(ltp)} (${tradePnl >= 0 ? '+' : ''}₹${formatInr(tradePnl)})`,
    )
  }

  function handleReset() {
    const fresh: PaperPortfolioState = {
      cash: DEFAULT_CASH,
      startingCash: DEFAULT_CASH,
      realizedPnl: 0,
      positions: {},
      trades: [],
    }
    setState(fresh)
    toast.success('Local paper portfolio reset to ₹1,00,000')
  }

  return (
    <div className="space-y-4">
      {/* Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] px-4 py-3 surface-specular">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">
              Local Paper Trading
            </h2>
            <span className="rounded-[6px] bg-[var(--color-warning)]/15 px-2 py-0.5 text-[10px] font-medium text-[var(--color-warning)]">
              1-Week Local Mode
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[var(--color-ink-muted)]">
            Saved only in this browser (localStorage). Uses live snapshot prices — zero DB writes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            min={100}
            step={1000}
            value={cashInput}
            onChange={(e) => setCashInput(e.target.value)}
            aria-label="Free virtual cash amount"
            className="w-28 rounded-[7px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-xs text-[var(--color-ink)] tabular-nums focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAddFreeCash}
            className="rounded-[7px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-elevated)]"
          >
            + Add Free Cash
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="rounded-[7px] px-2.5 py-1.5 text-xs font-medium text-[var(--color-ink-muted)] transition hover:bg-[var(--color-elevated)] hover:text-[var(--color-ink)]"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Portfolio KPIs */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-3.5 surface-specular">
          <div className="text-[11px] text-[var(--color-ink-muted)]">Total Equity</div>
          <div className="mt-1 text-lg font-semibold tabular-nums text-[var(--color-ink)]">
            ₹{formatInr(summary.totalEquity)}
          </div>
          <div
            className="mt-0.5 text-[11px] font-medium tabular-nums"
            style={{
              color: summary.totalPnl >= 0 ? 'var(--color-credit)' : 'var(--color-debit)',
            }}
          >
            {summary.totalPnl >= 0 ? '+' : ''}₹{formatInr(summary.totalPnl)} (
            {summary.totalPnlPct >= 0 ? '+' : ''}
            {summary.totalPnlPct.toFixed(2)}%)
          </div>
        </div>

        <div className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-3.5 surface-specular">
          <div className="text-[11px] text-[var(--color-ink-muted)]">Free Cash</div>
          <div className="mt-1 text-lg font-semibold tabular-nums text-[var(--color-ink)]">
            ₹{formatInr(state.cash)}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--color-ink-muted)] tabular-nums">
            Added: ₹{formatInr(state.startingCash)}
          </div>
        </div>

        <div className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-3.5 surface-specular">
          <div className="text-[11px] text-[var(--color-ink-muted)]">Holdings Value</div>
          <div className="mt-1 text-lg font-semibold tabular-nums text-[var(--color-ink)]">
            ₹{formatInr(summary.currentValue)}
          </div>
          <div
            className="mt-0.5 text-[11px] font-medium tabular-nums"
            style={{
              color: summary.unrealizedPnl >= 0 ? 'var(--color-credit)' : 'var(--color-debit)',
            }}
          >
            Unrealized: {summary.unrealizedPnl >= 0 ? '+' : ''}₹{formatInr(summary.unrealizedPnl)}
          </div>
        </div>

        <div className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-3.5 surface-specular">
          <div className="text-[11px] text-[var(--color-ink-muted)]">Realized P&L</div>
          <div
            className="mt-1 text-lg font-semibold tabular-nums"
            style={{
              color: state.realizedPnl >= 0 ? 'var(--color-credit)' : 'var(--color-debit)',
            }}
          >
            {state.realizedPnl >= 0 ? '+' : ''}₹{formatInr(state.realizedPnl)}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--color-ink-muted)] tabular-nums">
            {positionsList.length} open · {state.trades.length} trades
          </div>
        </div>
      </div>

      {/* Order Ticket */}
      <div className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] p-4 surface-specular">
        <div className="text-xs font-semibold text-[var(--color-ink)]">Place Local Trade</div>
        {stockCatalog.length === 0 ? (
          <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
            Waiting for snapshot stock prices to place paper trades.
          </p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-5">
              <label className="block text-[11px] text-[var(--color-ink-muted)]">Stock</label>
              <select
                value={activeStock?.symbol ?? ''}
                onChange={(e) => setSelectedSymbol(e.target.value)}
                className="mt-1 w-full rounded-[7px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-2.5 py-2 text-xs text-[var(--color-ink)] focus:outline-none"
              >
                {stockCatalog.map((st) => (
                  <option key={st.symbol} value={st.symbol}>
                    {st.symbol} — ₹{formatInr(Number(st.price))} ({st.indexName})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] text-[var(--color-ink-muted)]">Quantity</label>
              <input
                type="number"
                min={1}
                step={1}
                value={qtyInput}
                onChange={(e) => setQtyInput(e.target.value)}
                className="mt-1 w-full rounded-[7px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-2.5 py-2 text-xs text-[var(--color-ink)] tabular-nums focus:outline-none"
              />
            </div>

            <div className="flex gap-2 sm:col-span-4">
              <button
                type="button"
                onClick={handleBuy}
                className="flex-1 rounded-[7px] bg-[var(--color-credit)] px-3 py-2 text-xs font-semibold text-white transition hover:opacity-90"
              >
                Buy {activeStock ? `· ₹${formatInr(Number(activeStock.price) * Math.max(0, Math.floor(Number(qtyInput) || 0)))}` : ''}
              </button>
              <button
                type="button"
                onClick={() => activeStock && handleSell(activeStock.symbol)}
                disabled={!activeStock || !state.positions[activeStock.symbol]}
                className="rounded-[7px] bg-[var(--color-debit)] px-3 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
              >
                Sell
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Open Positions */}
      <div className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] overflow-hidden surface-specular">
        <div className="border-b border-[var(--color-border-hairline)] px-4 py-3 text-xs font-semibold text-[var(--color-ink)]">
          Open Positions ({positionsList.length})
        </div>
        {positionsList.length === 0 ? (
          <div className="px-4 py-6 text-center text-xs text-[var(--color-ink-muted)]">
            No open positions yet. Pick a stock above and place a local buy order.
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-border-hairline)]">
            {positionsList.map((pos) => {
              const ltp = priceBySymbol.get(pos.symbol) ?? pos.avgPrice
              const pnl = (ltp - pos.avgPrice) * pos.qty
              const pnlPct = pos.avgPrice > 0 ? ((ltp - pos.avgPrice) / pos.avgPrice) * 100 : 0
              const isPos = pnl >= 0
              return (
                <div
                  key={pos.symbol}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[var(--color-ink)]">
                      {pos.symbol}{' '}
                      <span className="font-normal text-[var(--color-ink-muted)]">
                        × {pos.qty}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--color-ink-muted)] tabular-nums">
                      Avg ₹{formatInr(pos.avgPrice)} · LTP ₹{formatInr(ltp)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right tabular-nums">
                      <div
                        className="font-semibold"
                        style={{ color: isPos ? 'var(--color-credit)' : 'var(--color-debit)' }}
                      >
                        {isPos ? '+' : ''}₹{formatInr(pnl)}
                      </div>
                      <div
                        className="text-[10px]"
                        style={{ color: isPos ? 'var(--color-credit)' : 'var(--color-debit)' }}
                      >
                        {isPos ? '+' : ''}
                        {pnlPct.toFixed(2)}%
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSell(pos.symbol, pos.qty)}
                      className="rounded-[6px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-ink)] hover:bg-[var(--color-elevated)]"
                    >
                      Exit All
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Recent Local Trades */}
      {state.trades.length > 0 && (
        <div className="rounded-[12px] border border-[var(--color-border-hairline)] bg-[var(--color-surface)] overflow-hidden surface-specular">
          <div className="border-b border-[var(--color-border-hairline)] px-4 py-3 text-xs font-semibold text-[var(--color-ink)]">
            Recent Paper Trades
          </div>
          <div className="divide-y divide-[var(--color-border-hairline)]">
            {state.trades.slice(0, 10).map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between px-4 py-2.5 text-xs tabular-nums"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      t.side === 'BUY'
                        ? 'bg-[var(--color-credit)]/15 text-[var(--color-credit)]'
                        : 'bg-[var(--color-debit)]/15 text-[var(--color-debit)]'
                    }`}
                  >
                    {t.side}
                  </span>
                  <span className="font-medium text-[var(--color-ink)]">
                    {t.symbol} × {t.qty}
                  </span>
                  <span className="text-[11px] text-[var(--color-ink-muted)]">
                    @ ₹{formatInr(t.price)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[var(--color-ink)]">₹{formatInr(t.total)}</span>
                  {typeof t.pnl === 'number' && (
                    <span
                      className="ml-2 text-[11px] font-medium"
                      style={{
                        color: t.pnl >= 0 ? 'var(--color-credit)' : 'var(--color-debit)',
                      }}
                    >
                      ({t.pnl >= 0 ? '+' : ''}₹{formatInr(t.pnl)})
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
