export interface MarketStock {
  symbol: string
  name: string
  price: number
  day_change_pct: number
  volume: number
}

export interface MarketSnapshot {
  id: string
  name: string
  value: number
  day_change_pct: number
  total_volume: number
  source: string
  updated_at: string
  stocks: MarketStock[]
  top_gainer: MarketStock | null
  top_loser: MarketStock | null
  news_flag: string | null
  received_at: string
}

export interface MarketHistoryPoint {
  id: number
  index_id: string
  value: number
  day_change_pct: number
  total_volume: number
  source: string
  recorded_at: string
}

export type TimeframeKey = '24H' | '7D' | '30D' | 'ALL'
