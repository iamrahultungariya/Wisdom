import { useMemo, useState } from 'react'
import type { ChartMode, MarketHistoryPoint, TimeframeKey } from './marketTypes'

interface MarketChartProps {
  points: MarketHistoryPoint[]
  timeframe: TimeframeKey
  mode: ChartMode
  isPositive: boolean
  indexName: string
  openValue: number | null
}

const CHART_W = 760
const CHART_H = 270
const PAD_LEFT = 58
const PAD_RIGHT = 18
const PAD_TOP = 20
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

function buildSmoothPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return ''
  if (coords.length === 1) return `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`
  let d = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i]
    const p1 = coords[i + 1]
    const midX = (p0.x + p1.x) / 2
    d += ` C ${midX.toFixed(2)} ${p0.y.toFixed(2)}, ${midX.toFixed(2)} ${p1.y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`
  }
  return d
}

export function MarketChart({
  points,
  timeframe,
  mode,
  isPositive,
  indexName,
  openValue,
}: MarketChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)

  const hasNiftyData = useMemo(
    () => points.some((p) => p.nifty_normalized !== null && p.nifty_normalized !== undefined),
    [points],
  )

  const activeMode: ChartMode = mode === 'nifty_compare' && hasNiftyData ? 'nifty_compare' : 'value'

  const layout = useMemo(() => {
    if (points.length === 0) return null

    const plotW = CHART_W - PAD_LEFT - PAD_RIGHT
    const plotH = CHART_H - PAD_TOP - PAD_BOTTOM

    if (activeMode === 'nifty_compare') {
      const baseIndex = Number(points[0].normalized_value ?? points[0].value) || 1000
      const firstNifty = points.find((p) => p.nifty_normalized != null)
      const baseNifty = Number(firstNifty?.nifty_normalized ?? 1000) || 1000

      const series = points.map((p) => {
        const idxNorm = Number(p.normalized_value ?? p.value)
        const idxPct = ((idxNorm - baseIndex) / baseIndex) * 100
        const niftyPct =
          p.nifty_normalized != null
            ? ((Number(p.nifty_normalized) - baseNifty) / baseNifty) * 100
            : null
        return { point: p, idxPct, niftyPct }
      })

      const allVals = series.flatMap((s) =>
        s.niftyPct !== null ? [s.idxPct, s.niftyPct] : [s.idxPct],
      )
      allVals.push(0)
      const rawMin = Math.min(...allVals)
      const rawMax = Math.max(...allVals)
      const span = rawMax - rawMin
      const pad = span > 0 ? span * 0.16 : 1
      const minVal = rawMin - pad
      const maxVal = rawMax + pad
      const range = maxVal - minVal || 1

      const coords = series.map((s, i) => {
        const x =
          series.length === 1
            ? PAD_LEFT + plotW / 2
            : PAD_LEFT + (i / (series.length - 1)) * plotW
        const y = PAD_TOP + (1 - (s.idxPct - minVal) / range) * plotH
        const niftyY =
          s.niftyPct !== null
            ? PAD_TOP + (1 - (s.niftyPct - minVal) / range) * plotH
            : null
        return { x, y, niftyY, point: s.point, idxPct: s.idxPct, niftyPct: s.niftyPct }
      })

      const zeroY = PAD_TOP + (1 - (0 - minVal) / range) * plotH
      const idxLine = buildSmoothPath(coords.map((c) => ({ x: c.x, y: c.y })))
      const niftyCoords = coords
        .filter((c): c is typeof c & { niftyY: number } => c.niftyY !== null)
        .map((c) => ({ x: c.x, y: c.niftyY }))
      const niftyLine = buildSmoothPath(niftyCoords)

      const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
        const val = minVal + (1 - t) * range
        return { val, y: PAD_TOP + t * plotH }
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
        kind: 'nifty_compare' as const,
        coords,
        idxLine,
        niftyLine,
        zeroY,
        yTicks,
        xTickIndices: Array.from(new Set(xTickIndices)),
        plotH,
        rawMin,
        rawMax,
      }
    }

    const values = points.map((p) => Number(p.value))
    if (openValue !== null && Number.isFinite(openValue)) {
      values.push(openValue)
    }
    const rawMin = Math.min(...values)
    const rawMax = Math.max(...values)
    const span = rawMax - rawMin
    const padding = span > 0 ? span * 0.16 : Math.max(rawMax * 0.01, 5)
    const minVal = rawMin - padding
    const maxVal = rawMax + padding
    const range = maxVal - minVal || 1

    const coords = points.map((p, i) => {
      const x =
        points.length === 1
          ? PAD_LEFT + plotW / 2
          : PAD_LEFT + (i / (points.length - 1)) * plotW
      const y = PAD_TOP + (1 - (Number(p.value) - minVal) / range) * plotH
      return { x, y, point: p }
    })

    const linePath = buildSmoothPath(coords)
    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${(
            PAD_TOP + plotH
          ).toFixed(2)} L ${coords[0].x.toFixed(2)} ${(
            PAD_TOP + plotH
          ).toFixed(2)} Z`
        : ''

    const openY =
      openValue !== null && Number.isFinite(openValue)
        ? PAD_TOP + (1 - (openValue - minVal) / range) * plotH
        : null

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const val = minVal + (1 - t) * range
      return { val, y: PAD_TOP + t * plotH }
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
      kind: 'value' as const,
      coords,
      linePath,
      areaPath,
      openY,
      yTicks,
      xTickIndices: Array.from(new Set(xTickIndices)),
      plotH,
      rawMin,
      rawMax,
    }
  }, [points, activeMode, openValue])

  if (!layout || points.length === 0) {
    return (
      <div className="h-[260px] flex flex-col items-center justify-center rounded-[8px] border border-dashed border-[var(--color-border-hairline)] bg-[var(--color-canvas)] px-4 text-center">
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
  const activeIdx =
    hoverIdx !== null && hoverIdx < layout.coords.length
      ? hoverIdx
      : layout.coords.length - 1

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
            Base 1000 normalized %
          </span>
        </div>

        <div className="relative w-full overflow-hidden rounded-[8px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)]">
          <svg
            viewBox={`0 0 ${CHART_W} ${CHART_H}`}
            className="w-full h-auto block touch-none select-none"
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
                  {tick.val >= 0 ? '+' : ''}
                  {tick.val.toFixed(1)}%
                </text>
              </g>
            ))}

            <line
              x1={PAD_LEFT}
              y1={layout.zeroY}
              x2={CHART_W - PAD_RIGHT}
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

  const activeCoord = layout.coords[activeIdx]

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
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
          {openValue !== null && <span>Open {formatNumber(openValue)}</span>}
          <span>Low {formatNumber(layout.rawMin)}</span>
          <span>High {formatNumber(layout.rawMax)}</span>
        </div>
      </div>

      <div className="relative w-full overflow-hidden rounded-[8px] border border-[var(--color-border-hairline)] bg-[var(--color-canvas)]">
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
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.2" />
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

          {layout.openY !== null && (
            <line
              x1={PAD_LEFT}
              y1={layout.openY}
              x2={CHART_W - PAD_RIGHT}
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
