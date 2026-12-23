export interface MarketStock {
  symbol: string
  name: string
  price: number
  open?: number
  day_change_pct: number
  volume: number
}

export interface MarketSnapshot {
  id: string
  name: string
  value: number
  open_value: number | null
  normalized_value: number | null
  day_change_pct: number
  total_volume: number
  source: string
  updated_at: string
  stocks: MarketStock[]
  top_gainer: MarketStock | null
  top_loser: MarketStock | null
  news_flag: string | null
  nifty_value: number | null
  nifty_normalized: number | null
  nifty_day_change_pct: number | null
  received_at: string
}

export interface MarketHistoryPoint {
  id: number
  index_id: string
  value: number
  normalized_value: number | null
  day_change_pct: number
  total_volume: number
  source: string
  nifty_value: number | null
  nifty_normalized: number | null
  nifty_day_change_pct: number | null
  recorded_at: string
}

export type PickSide = 'long' | 'short'

export interface MarketPick {
  date: string
  rank: number
  symbol: string
  name: string
  sector: string | null
  side?: PickSide | 'buy' | 'sell' | string | null
  direction?: PickSide | 'buy' | 'sell' | string | null
  action?: PickSide | 'buy' | 'sell' | string | null
  current_price: number
  price_time: string
  reason: string
  buy_low: number
  buy_high: number
  target_low: number
  target_high: number
  stop_loss: number
  risk_reward: number
  conviction: 'high' | 'medium' | 'low'
  chase_warning: boolean
  gap_pct: number | null
  volume_multiple: number | null
  status: 'pending' | 'target_hit' | 'sl_hit' | 'expired'
  exit_price: number | null
  result_pct: number | null
  market_context: string | null
  updated_at: string
}

export interface RebalanceStock {
  symbol: string
  name: string
  price: number
  reason: string
  return_1w_pct?: number
  return_1m_pct?: number
}

export interface MarketRebalance {
  date: string
  index_id: 'shree25' | 'kuberji11'
  stocks_out: RebalanceStock[]
  stocks_in: RebalanceStock[]
  note: string | null
  updated_at: string
}

export interface MarketAlert {
  id: string
  symbol: string
  name: string
  index_id: 'shree25' | 'kuberji11' | 'picks'
  type:
    | 'upper_circuit'
    | 'lower_circuit'
    | 'range_break'
    | 'result'
    | 'big_news'
    | 'volume_spike'
  price: number
  day_change_pct: number
  message: string
  created_at: string
  is_read: boolean
}

export const INDEX_BASE_VALUE = 5000
export const LEGACY_INDEX_BASE = 1000

/** Scales a 1000-base normalized value to the ₹5,000 weightage base. */
export function scaleToFiveKBase(val: number): number {
  if (!Number.isFinite(val)) return 0
  // Values coming from Muse are currently normalized around 1000 (e.g. 900–1300).
  // Once Muse pushes values already around 5000 (>= 2500), return them as-is.
  return val < 2500 ? val * (INDEX_BASE_VALUE / LEGACY_INDEX_BASE) : val
}

export function normalizePickSide(pick: Pick<MarketPick, 'side' | 'direction' | 'action'>): PickSide {
  const raw = String(pick.side ?? pick.direction ?? pick.action ?? 'long')
    .trim()
    .toLowerCase()
  if (raw === 'short' || raw === 'sell' || raw === 'bear' || raw === 'bearish') {
    return 'short'
  }
  return 'long'
}

export type TimeframeKey = '24H' | '7D' | '30D' | 'ALL'
export type ChartMode = 'value' | 'nifty_compare'
export type MarketTab = 'overview' | 'picks' | 'rebalances' | 'alerts'
