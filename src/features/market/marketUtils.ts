import { getSupabaseClient } from '../../lib/supabase'
import type {
  MarketAlert,
  MarketHistoryPoint,
  MarketPick,
  MarketRebalance,
  MarketSnapshot,
  TimeframeKey,
} from './marketTypes'

export const TIMEFRAME_MS: Record<TimeframeKey, number | null> = {
  '24H': 24 * 60 * 60 * 1000,
  '7D': 7 * 24 * 60 * 60 * 1000,
  '30D': 30 * 24 * 60 * 60 * 1000,
  ALL: null,
}

export const ALERT_TYPE_LABELS: Record<MarketAlert['type'], string> = {
  upper_circuit: 'Upper Circuit',
  lower_circuit: 'Lower Circuit',
  range_break: 'Range Break',
  result: 'Result',
  big_news: 'Big News',
  volume_spike: 'Volume Spike',
}

export function formatUpdatedTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Unknown'
  return date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

export function formatUpdatedDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function getIstDateKey(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
}

export function formatCompactVolume(vol: number): string {
  if (!Number.isFinite(vol)) return '0'
  if (vol >= 1e7) return `${(vol / 1e7).toFixed(2)} Cr`
  if (vol >= 1e5) return `${(vol / 1e5).toFixed(2)} L`
  if (vol >= 1e3) return `${(vol / 1e3).toFixed(1)} K`
  return vol.toLocaleString('en-IN')
}

export function formatPrice(n: number): string {
  return n.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function formatPctBadge(val: number | undefined): string {
  if (val === undefined || !Number.isFinite(val)) return '—'
  return `${val >= 0 ? '+' : ''}${val.toFixed(1)}%`
}

export async function fetchMarketBundle(): Promise<{
  snapshots: MarketSnapshot[]
  history: MarketHistoryPoint[]
  picks: MarketPick[]
  rebalances: MarketRebalance[]
  alerts: MarketAlert[]
  fetchedAtMs: number
}> {
  const supabase = getSupabaseClient()
  if (!supabase) {
    return {
      snapshots: [],
      history: [],
      picks: [],
      rebalances: [],
      alerts: [],
      fetchedAtMs: 0,
    }
  }

  const [snapRes, histRes, picksRes, rebRes, alertRes] = await Promise.all([
    supabase
      .from('market_snapshots')
      .select(
        'id, name, value, open_value, normalized_value, day_change_pct, total_volume, source, updated_at, stocks, top_gainer, top_loser, news_flag, nifty_value, nifty_normalized, nifty_day_change_pct, received_at',
      )
      .order('id', { ascending: true }),
    // Fetch NEWEST points first so PostgREST row limits never freeze the chart on old dates
    supabase
      .from('market_history')
      .select(
        'id, index_id, value, normalized_value, day_change_pct, total_volume, source, nifty_value, nifty_normalized, nifty_day_change_pct, recorded_at',
      )
      .order('recorded_at', { ascending: false })
      .limit(2000),
    supabase
      .from('market_picks')
      .select('*')
      .order('date', { ascending: false })
      .order('rank', { ascending: true })
      .limit(150),
    supabase
      .from('market_rebalances')
      .select('date, index_id, stocks_out, stocks_in, note, updated_at')
      .order('date', { ascending: false })
      .limit(50),
    supabase
      .from('market_alerts')
      .select(
        'id, symbol, name, index_id, type, price, day_change_pct, message, created_at, is_read',
      )
      .order('created_at', { ascending: false })
      .limit(100),
  ])

  if (snapRes.error) throw new Error(snapRes.error.message)
  if (histRes.error) throw new Error(histRes.error.message)

  return {
    snapshots: (snapRes.data ?? []) as MarketSnapshot[],
    history: ((histRes.data ?? []) as MarketHistoryPoint[]).reverse(),
    picks: picksRes.error ? [] : ((picksRes.data ?? []) as MarketPick[]),
    rebalances: rebRes.error ? [] : ((rebRes.data ?? []) as MarketRebalance[]),
    alerts: alertRes.error ? [] : ((alertRes.data ?? []) as MarketAlert[]),
    fetchedAtMs: Date.now(),
  }
}
