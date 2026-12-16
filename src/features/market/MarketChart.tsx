import { useMemo, useState } from 'react'
import type { MarketHistoryPoint, TimeframeKey } from './marketTypes'

interface MarketChartProps {
  points: MarketHistoryPoint[]
  timeframe: TimeframeKey
  isPositive: boolean
  indexName: string
}

const CHART_W = 760
const CHART_H = 260
const PAD_LEFT = 64
const PAD_RIGHT = 18
const PAD_TOP = 18
const PAD_BOTTOM = 34

function formatAxisTime(iso: string, timeframe: TimeframeKey): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  if (timeframe === '24H') {
    return date.toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
  }
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  })
}

function formatTooltipTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

function formatNumber(n: number): string {
  return n.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function MarketChart({
  points,
  timeframe,
  isPositive,
  indexName,
}: MarketChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)

  const layout = useMemo(() => {
    if (points.length === 0) return null

    const values = points.map((p) => Number(p.value))
    const rawMin = Math.min(...values)
    const rawMax = Math.max(...values)
    const span = rawMax - rawMin
    const padding = span > 0 ? span * 0.14 : Math.max(rawMax * 0.01, 5)
    const minVal = rawMin - padding
    const maxVal = rawMax + padding
    const range = maxVal - minVal || 1

    const plotW = CHART_W - PAD_LEFT - PAD_RIGHT
    const plotH = CHART_H - PAD_TOP - PAD_BOTTOM

    const coords = points.map((p, i) => {
      const x =
        points.length === 1
          ? PAD_LEFT + plotW / 2
          : PAD_LEFT + (i / (points.length - 1)) * plotW
      const y = PAD_TOP + (1 - (Number(p.value) - minVal) / range) * plotH
      return { x, y, point: p }
    })

    const linePath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`)
      .join(' ')

    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${(
            PAD_TOP + plotH
          ).toFixed(2)} L ${coords[0].x.toFixed(2)} ${(
            PAD_TOP + plotH
          ).toFixed(2)} Z`
        : ''

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const val = minVal + (1 - t) * range
      const y = PAD_TOP + t * plotH
      return { val, y }
    })

    const xTickIndices =
      points.length <= 4
        ? points.map((_, i) => i)
        : [
            0,
            Math.floor((points.length - 1) / 3),
            Math.floor(((points.length - 1) * 2) / 3),
            points.length - 1,
          ]

    return {
      coords,
      linePath,
      areaPath,
      yTicks,
      xTickIndices: Array.from(new Set(xTickIndices)),
      plotH,
      rawMin,
      rawMax,
    }
  }, [points])

  if (!layout || points.length === 0) {
    return (
      <div className="h-[260px] flex flex-col items-center justify-center rounded-lg border border-dashed border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-4 text-center">
        <p className="text-sm font-medium text-[var(--color-ink)]">
          No history points yet for {indexName}
        </p>
        <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
          Once the hourly snapshot runs, the price curve will plot here automatically.
        </p>
      </div>
    )
  }

  const strokeColor = isPositive ? 'var(--color-credit)' : 'var(--color-debit)'
  const activeCoord =
    hoverIdx !== null && layout.coords[hoverIdx]
      ? layout.coords[hoverIdx]
      : layout.coords[layout.coords.length - 1]

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!layout || layout.coords.length === 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    const svgX = ((e.clientX - rect.left) / rect.width) * CHART_W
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

  const gradId = `market-grad-${indexName.replace(/[^a-zA-Z0-9]/g, '')}`

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-semibold tabular-nums text-[var(--color-ink)]">
            {formatNumber(Number(activeCoord.point.value))}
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
          <span>Low {formatNumber(layout.rawMin)}</span>
          <span>High {formatNumber(layout.rawMax)}</span>
        </div>
      </div>

      <div className="relative w-full overflow-hidden rounded-lg border border-[var(--color-border-hairline)] bg-[var(--color-canvas)]">
        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          className="w-full h-auto block touch-none select-none"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverIdx(null)}
          role="img"
          aria-label={`${indexName} historical chart`}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {layout.yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={PAD_LEFT}
                y1={tick.y}
                x2={CHART_W - PAD_RIGHT}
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
                {tick.val.toFixed(1)}
              </text>
            </g>
          ))}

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
              x2={CHART_W - PAD_RIGHT}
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

          {layout.xTickIndices.map((idx) => {
            const c = layout.coords[idx]
            if (!c) return null
            return (
              <text
                key={idx}
                x={c.x}
                y={CHART_H - 10}
                textAnchor="middle"
                fontSize="10.5"
                fill="var(--color-ink-muted)"
              >
                {formatAxisTime(c.point.recorded_at, timeframe)}
              </text>
            )
          })}
        </svg>
      </div>
    </div>
  )
}
