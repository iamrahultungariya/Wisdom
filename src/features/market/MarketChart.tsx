import { useEffect, useMemo, useRef, useState } from 'react'
import {
  computeChartLayout,
  formatAxisTime,
  formatChartNumber,
  formatTooltipTime,
  PAD_LEFT,
  PAD_RIGHT,
  PAD_TOP,
} from './marketChartUtils'
import type { ChartMode, MarketHistoryPoint, TimeframeKey } from './marketTypes'

interface MarketChartProps {
  points: MarketHistoryPoint[]
  timeframe: TimeframeKey
  mode: ChartMode
  isPositive: boolean
  indexName: string
  openValue: number | null
}

export function MarketChart({
  points,
  timeframe,
  mode,
  isPositive,
  indexName,
  openValue,
}: MarketChartProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 760, height: 270 })
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = (nextWidth: number) => {
      const w = Math.max(260, Math.round(nextWidth))
      const h = w < 440 ? 225 : w < 640 ? 250 : 280
      setSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h },
      )
    }
    update(el.getBoundingClientRect().width)
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((entries) => {
      if (entries[0]) update(entries[0].contentRect.width)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const chartW = size.width
  const chartH = size.height
  const xTickTarget = chartW < 460 ? 3 : chartW < 680 ? 4 : 5

  const hasNiftyData = useMemo(
    () =>
      points.some(
        (p) => p.nifty_normalized !== null && p.nifty_normalized !== undefined,
      ),
    [points],
  )
  const activeMode: ChartMode =
    mode === 'nifty_compare' && hasNiftyData ? 'nifty_compare' : 'value'

  const layout = useMemo(
    () =>
      computeChartLayout(
        points,
        activeMode,
        openValue,
        chartW,
        chartH,
        xTickTarget,
      ),
    [points, activeMode, openValue, chartW, chartH, xTickTarget],
  )

  if (!layout || points.length === 0) {
    return (
      <div
        ref={containerRef}
        className="h-[240px] flex flex-col items-center justify-center rounded-[8px] border border-dashed border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-4 text-center"
      >
        <p className="text-sm font-medium text-[var(--color-ink)]">
          No history points yet for {indexName}
        </p>
        <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
          Once the hourly snapshot runs, the price curve will plot here
          automatically.
        </p>
      </div>
    )
  }

  const strokeColor = isPositive ? 'var(--color-credit)' : 'var(--color-debit)'
  const activeIdx =
    hoverIdx !== null && hoverIdx < layout.coords.length
      ? hoverIdx
      : layout.coords.length - 1
  const gradId = `market-grad-${indexName.replace(/[^a-zA-Z0-9]/g, '')}`

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!layout || layout.coords.length === 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    const svgX = ((e.clientX - rect.left) / rect.width) * chartW
    let nearest = 0
    let bestDist = Infinity
    for (let i = 0; i < layout.coords.length; i++) {
      const dist = Math.abs(layout.coords[i].x - svgX)
      if (dist < bestDist) {
        bestDist = dist
        nearest = i
      }
    }
    setHoverIdx(nearest)
  }

  const renderXAxis = () =>
    layout.xTickIndices.map((idx, pos) => {
      const c = layout.coords[idx]
      if (!c) return null
      const anchor =
        pos === 0
          ? 'start'
          : pos === layout.xTickIndices.length - 1
            ? 'end'
            : 'middle'
      return (
        <text
          key={idx}
          x={c.x}
          y={chartH - 10}
          textAnchor={anchor}
          fontSize="10.5"
          fill="var(--color-ink-muted)"
        >
          {formatAxisTime(c.point.recorded_at, timeframe)}
        </text>
      )
    })

  if (layout.kind === 'nifty_compare') {
    const active = layout.coords[activeIdx]
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-ink)]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: strokeColor }}
              />
              {indexName} {active.idxPct >= 0 ? '+' : ''}
              {active.idxPct.toFixed(2)}%
            </span>
            {active.niftyPct !== null && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--color-accent)]">
                <span className="h-2 w-2 rounded-full bg-[var(--color-accent)]" />
                Nifty {active.niftyPct >= 0 ? '+' : ''}
                {active.niftyPct.toFixed(2)}%
              </span>
            )}
            <span className="text-[var(--color-ink-muted)]">
              {formatTooltipTime(active.point.recorded_at)}
            </span>
          </div>
          <span className="text-[11px] text-[var(--color-ink-muted)]">
            Base ₹5,000 normalized %
          </span>
        </div>

        <div
          ref={containerRef}
          className="relative w-full overflow-hidden rounded-[8px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)]"
        >
          <svg
            width={chartW}
            height={chartH}
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full block touch-none select-none"
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHoverIdx(null)}
            role="img"
            aria-label={`${indexName} vs Nifty comparison chart`}
          >
            {layout.yTicks.map((tick, idx) => (
              <g key={idx}>
                <line
                  x1={PAD_LEFT}
                  y1={tick.y}
                  x2={chartW - PAD_RIGHT}
                  y2={tick.y}
                  stroke="var(--color-border-hairline)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <text
                  x={PAD_LEFT - 8}
                  y={tick.y + 3.5}
                  textAnchor="end"
                  fontSize="10.5"
                  fill="var(--color-ink-muted)"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {tick.val >= 0 ? '+' : ''}
                  {tick.val.toFixed(1)}%
                </text>
              </g>
            ))}
            <line
              x1={PAD_LEFT}
              y1={layout.zeroY}
              x2={chartW - PAD_RIGHT}
              y2={layout.zeroY}
              stroke="var(--color-ink-muted)"
              strokeOpacity="0.45"
              strokeWidth="1"
            />
            {layout.niftyLine && (
              <path
                d={layout.niftyLine}
                fill="none"
                stroke="var(--color-accent)"
                strokeWidth="2"
                strokeDasharray="5 3"
                strokeLinecap="round"
              />
            )}
            <path
              d={layout.idxLine}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.25"
              strokeLinecap="round"
            />
            {hoverIdx !== null && (
              <line
                x1={active.x}
                y1={PAD_TOP}
                x2={active.x}
                y2={PAD_TOP + layout.plotH}
                stroke="var(--color-ink-muted)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
            )}
            {active.niftyY !== null && (
              <circle
                cx={active.x}
                cy={active.niftyY}
                r="4"
                fill="var(--color-accent)"
                stroke="var(--color-canvas)"
                strokeWidth="2"
              />
            )}
            <circle
              cx={active.x}
              cy={active.y}
              r="4.5"
              fill={strokeColor}
              stroke="var(--color-canvas)"
              strokeWidth="2"
            />
            {renderXAxis()}
          </svg>
        </div>
      </div>
    )
  }

  const activeCoord = layout.coords[activeIdx]
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold tabular-nums text-[var(--color-ink)]">
            ₹{formatChartNumber(Number(activeCoord.point.value))}
          </span>
          <span
            className="font-medium tabular-nums"
            style={{
              color:
                Number(activeCoord.point.day_change_pct) >= 0
                  ? 'var(--color-credit)'
                  : 'var(--color-debit)',
            }}
          >
            {Number(activeCoord.point.day_change_pct) >= 0 ? '+' : ''}
            {Number(activeCoord.point.day_change_pct).toFixed(2)}%
          </span>
          <span className="text-[var(--color-ink-muted)]">
            {formatTooltipTime(activeCoord.point.recorded_at)}
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[var(--color-ink-muted)] tabular-nums">
          {openValue !== null && <span>Open ₹{formatChartNumber(openValue)}</span>}
          <span>Low ₹{formatChartNumber(layout.rawMin)}</span>
          <span>High ₹{formatChartNumber(layout.rawMax)}</span>
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative w-full overflow-hidden rounded-[8px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)]"
      >
        <svg
          width={chartW}
          height={chartH}
          viewBox={`0 0 ${chartW} ${chartH}`}
          className="w-full block touch-none select-none"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverIdx(null)}
          role="img"
          aria-label={`${indexName} historical chart`}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.2" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
            </linearGradient>
          </defs>
          {layout.yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={PAD_LEFT}
                y1={tick.y}
                x2={chartW - PAD_RIGHT}
                y2={tick.y}
                stroke="var(--color-border-hairline)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text
                x={PAD_LEFT - 8}
                y={tick.y + 3.5}
                textAnchor="end"
                fontSize="10.5"
                fill="var(--color-ink-muted)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {tick.val.toFixed(0)}
              </text>
            </g>
          ))}
          {layout.openY !== null && (
            <line
              x1={PAD_LEFT}
              y1={layout.openY}
              x2={chartW - PAD_RIGHT}
              y2={layout.openY}
              stroke="var(--color-ink-muted)"
              strokeOpacity="0.45"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          )}
          {layout.areaPath && (
            <path d={layout.areaPath} fill={`url(#${gradId})`} />
          )}
          {layout.coords.length > 1 ? (
            <path
              d={layout.linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <line
              x1={PAD_LEFT}
              y1={layout.coords[0].y}
              x2={chartW - PAD_RIGHT}
              y2={layout.coords[0].y}
              stroke={strokeColor}
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
          )}
          {hoverIdx !== null && (
            <line
              x1={activeCoord.x}
              y1={PAD_TOP}
              x2={activeCoord.x}
              y2={PAD_TOP + layout.plotH}
              stroke="var(--color-ink-muted)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}
          <circle
            cx={activeCoord.x}
            cy={activeCoord.y}
            r="4.5"
            fill={strokeColor}
            stroke="var(--color-canvas)"
            strokeWidth="2"
          />
          {renderXAxis()}
        </svg>
      </div>
    </div>
  )
}
