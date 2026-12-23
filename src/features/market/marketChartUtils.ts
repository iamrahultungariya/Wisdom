import {
  INDEX_BASE_VALUE,
  type ChartMode,
  type MarketHistoryPoint,
  type TimeframeKey,
} from './marketTypes'

export const PAD_LEFT = 56
export const PAD_RIGHT = 16
export const PAD_TOP = 18
export const PAD_BOTTOM = 32

export function formatAxisTime(iso: string, timeframe: TimeframeKey): string {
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

export function formatTooltipTime(iso: string): string {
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

export function formatChartNumber(n: number): string {
  return n.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function buildSmoothPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return ''
  if (coords.length === 1)
    return `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`
  let d = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i]
    const p1 = coords[i + 1]
    const midX = (p0.x + p1.x) / 2
    d += ` C ${midX.toFixed(2)} ${p0.y.toFixed(2)}, ${midX.toFixed(2)} ${p1.y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`
  }
  return d
}

function pickTickIndices(length: number, targetCount: number): number[] {
  if (length <= targetCount) {
    return Array.from({ length }, (_, i) => i)
  }
  const indices: number[] = []
  for (let i = 0; i < targetCount; i++) {
    indices.push(Math.round((i / (targetCount - 1)) * (length - 1)))
  }
  return Array.from(new Set(indices))
}

export function computeChartLayout(
  points: MarketHistoryPoint[],
  activeMode: ChartMode,
  openValue: number | null,
  chartW: number,
  chartH: number,
  xTickTarget: number,
) {
  if (points.length === 0) return null

  const plotW = Math.max(80, chartW - PAD_LEFT - PAD_RIGHT)
  const plotH = Math.max(80, chartH - PAD_TOP - PAD_BOTTOM)

  if (activeMode === 'nifty_compare') {
    const baseIndex =
      Number(points[0].normalized_value ?? points[0].value) || INDEX_BASE_VALUE
    const firstNifty = points.find((p) => p.nifty_normalized != null)
    const baseNifty =
      Number(firstNifty?.nifty_normalized ?? INDEX_BASE_VALUE) ||
      INDEX_BASE_VALUE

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
      return {
        x,
        y,
        niftyY,
        point: s.point,
        idxPct: s.idxPct,
        niftyPct: s.niftyPct,
      }
    })

    const zeroY = PAD_TOP + (1 - (0 - minVal) / range) * plotH
    const idxLine = buildSmoothPath(coords.map((c) => ({ x: c.x, y: c.y })))
    const niftyCoords = coords
      .filter((c): c is typeof c & { niftyY: number } => c.niftyY !== null)
      .map((c) => ({ x: c.x, y: c.niftyY }))
    const niftyLine = buildSmoothPath(niftyCoords)

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      val: minVal + (1 - t) * range,
      y: PAD_TOP + t * plotH,
    }))

    return {
      kind: 'nifty_compare' as const,
      coords,
      idxLine,
      niftyLine,
      zeroY,
      yTicks,
      xTickIndices: pickTickIndices(points.length, xTickTarget),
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

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: minVal + (1 - t) * range,
    y: PAD_TOP + t * plotH,
  }))

  return {
    kind: 'value' as const,
    coords,
    linePath,
    areaPath,
    openY,
    yTicks,
    xTickIndices: pickTickIndices(points.length, xTickTarget),
    plotH,
    rawMin,
    rawMax,
  }
}
