import type { ServerResponse } from 'node:http'
import { z } from 'zod'
import {
  getSupabaseAdmin,
  readJsonBody,
  sendJson,
  setCorsHeaders,
  verifyMarketApiKey,
  type ApiRequest,
} from './_shared.js'

const stockSchema = z.object({
  symbol: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(120),
  price: z.number().finite().nonnegative(),
  open: z.number().finite().nonnegative().optional(),
  day_change_pct: z.number().finite(),
  volume: z.number().finite().nonnegative().default(0),
})

const indexSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(80).optional(),
  value: z.number().finite().nonnegative(),
  open: z.number().finite().nonnegative().optional(),
  open_value: z.number().finite().nonnegative().optional(),
  normalized_value: z.number().finite().nonnegative().optional(),
  day_change_pct: z.number().finite(),
  total_volume: z.number().finite().nonnegative().default(0),
  stocks: z.array(stockSchema).default([]),
  top_gainer: stockSchema.nullable().optional(),
  top_loser: stockSchema.nullable().optional(),
  news_flag: z.string().trim().max(280).nullable().optional(),
})

const niftySchema = z.object({
  value: z.number().finite().nonnegative(),
  normalized: z.number().finite().nonnegative(),
  day_change_pct: z.number().finite(),
})

const snapshotPayloadSchema = z.object({
  updated_at: z.string().datetime({ offset: true }),
  source: z.string().trim().min(1).max(32).default('delayed'),
  nifty: niftySchema.optional(),
  indices: z.array(indexSchema).min(1).max(20),
})

const DEFAULT_INDEX_NAMES: Record<string, string> = {
  shree25: 'Shree25',
  kuberji11: 'Kuberji11',
}

function formatIndexName(id: string, explicitName?: string): string {
  if (explicitName) return explicitName
  const key = id.toLowerCase()
  if (DEFAULT_INDEX_NAMES[key]) return DEFAULT_INDEX_NAMES[key]
  return id.charAt(0).toUpperCase() + id.slice(1)
}

export default async function handler(req: ApiRequest, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    setCorsHeaders(res)
    res.statusCode = 204
    res.end()
    return
  }

  if (req.method === 'GET') {
    const supabase = getSupabaseAdmin(res)
    if (!supabase) return

    const { data, error } = await supabase
      .from('market_snapshots')
      .select(
        'id, name, value, open_value, normalized_value, day_change_pct, total_volume, source, updated_at, stocks, top_gainer, top_loser, news_flag, nifty_value, nifty_normalized, nifty_day_change_pct, received_at',
      )
      .order('id', { ascending: true })

    if (error) {
      sendJson(res, 500, { error: error.message })
      return
    }
    sendJson(res, 200, { ok: true, indices: data ?? [] })
    return
  }

  if (req.method !== 'PUT') {
    sendJson(res, 405, { error: 'Method not allowed. Use PUT.' })
    return
  }

  if (!verifyMarketApiKey(req, res)) return

  const supabase = getSupabaseAdmin(res)
  if (!supabase) return

  let rawBody: unknown
  try {
    rawBody = await readJsonBody(req)
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON body' })
    return
  }

  const parsed = snapshotPayloadSchema.safeParse(rawBody)
  if (!parsed.success) {
    sendJson(res, 400, {
      error: 'Invalid market snapshot payload',
      details: parsed.error.flatten(),
    })
    return
  }

  const payload = parsed.data
  const nowIso = new Date().toISOString()

  const snapshotRows = payload.indices.map((idx) => {
    const sortedByChange = [...idx.stocks].sort(
      (a, b) => b.day_change_pct - a.day_change_pct,
    )
    const derivedTopGainer =
      idx.top_gainer !== undefined
        ? idx.top_gainer
        : sortedByChange[0] ?? null
    const derivedTopLoser =
      idx.top_loser !== undefined
        ? idx.top_loser
        : sortedByChange.length > 0
          ? sortedByChange[sortedByChange.length - 1]
          : null

    const explicitOpen = idx.open_value ?? idx.open ?? null
    const normalizedVal = idx.normalized_value ?? idx.value

    return {
      id: idx.id.toLowerCase(),
      name: formatIndexName(idx.id, idx.name),
      value: idx.value,
      open_value: explicitOpen,
      normalized_value: normalizedVal,
      day_change_pct: idx.day_change_pct,
      total_volume: Math.round(idx.total_volume),
      source: payload.source,
      updated_at: payload.updated_at,
      stocks: idx.stocks,
      top_gainer: derivedTopGainer,
      top_loser: derivedTopLoser,
      news_flag: idx.news_flag ?? null,
      nifty_value: payload.nifty?.value ?? null,
      nifty_normalized: payload.nifty?.normalized ?? null,
      nifty_day_change_pct: payload.nifty?.day_change_pct ?? null,
      received_at: nowIso,
    }
  })

  const historyRows = payload.indices.map((idx) => ({
    index_id: idx.id.toLowerCase(),
    value: idx.value,
    normalized_value: idx.normalized_value ?? idx.value,
    day_change_pct: idx.day_change_pct,
    total_volume: Math.round(idx.total_volume),
    source: payload.source,
    nifty_value: payload.nifty?.value ?? null,
    nifty_normalized: payload.nifty?.normalized ?? null,
    nifty_day_change_pct: payload.nifty?.day_change_pct ?? null,
    recorded_at: payload.updated_at,
  }))

  const { error: snapshotError } = await supabase
    .from('market_snapshots')
    .upsert(snapshotRows, { onConflict: 'id' })

  if (snapshotError) {
    sendJson(res, 500, {
      error: `Failed to save snapshot: ${snapshotError.message}`,
    })
    return
  }

  const { error: historyError } = await supabase
    .from('market_history')
    .upsert(historyRows, { onConflict: 'index_id,recorded_at' })

  if (historyError) {
    sendJson(res, 500, {
      error: `Failed to save history: ${historyError.message}`,
    })
    return
  }

  sendJson(res, 200, {
    ok: true,
    updated_at: payload.updated_at,
    source: payload.source,
    indices_updated: snapshotRows.map((r) => r.id),
    history_recorded: historyRows.length,
  })
}
