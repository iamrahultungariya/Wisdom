import { createClient } from '@supabase/supabase-js'
import { createHash, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'

const stockSchema = z.object({
  symbol: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(120),
  price: z.number().finite().nonnegative(),
  day_change_pct: z.number().finite(),
  volume: z.number().finite().nonnegative().default(0),
})

const indexSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(80).optional(),
  value: z.number().finite().nonnegative(),
  day_change_pct: z.number().finite(),
  total_volume: z.number().finite().nonnegative().default(0),
  stocks: z.array(stockSchema).default([]),
  top_gainer: stockSchema.nullable().optional(),
  top_loser: stockSchema.nullable().optional(),
  news_flag: z.string().trim().max(280).nullable().optional(),
})

const snapshotPayloadSchema = z.object({
  updated_at: z.string().datetime({ offset: true }),
  source: z.string().trim().min(1).max(32).default('delayed'),
  indices: z.array(indexSchema).min(1).max(20),
})

const DEFAULT_INDEX_NAMES: Record<string, string> = {
  shree25: 'Shree25',
  kuberji11: 'Kuberji11',
}

type ApiRequest = IncomingMessage & { body?: unknown }

function setCorsHeaders(res: ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS')
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, X-API-Key, Authorization',
  )
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  setCorsHeaders(res)
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

function safeCompareSecret(provided: string, expected: string): boolean {
  const providedDigest = createHash('sha256').update(provided).digest()
  const expectedDigest = createHash('sha256').update(expected).digest()
  return timingSafeEqual(providedDigest, expectedDigest)
}

function extractApiKey(req: ApiRequest): string {
  const headerVal = req.headers['x-api-key']
  if (typeof headerVal === 'string') return headerVal.trim()
  if (Array.isArray(headerVal) && headerVal[0]) return headerVal[0].trim()
  return ''
}

async function readJsonBody(req: ApiRequest): Promise<unknown> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      return JSON.parse(req.body)
    }
    return req.body
  }

  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (!raw) return null
  return JSON.parse(raw)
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

  const supabaseUrl =
    process.env.SUPABASE_URL?.trim() ||
    process.env.VITE_SUPABASE_URL?.trim() ||
    ''
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || ''

  if (req.method === 'GET') {
    if (!supabaseUrl || !serviceRoleKey) {
      sendJson(res, 500, { error: 'Supabase server credentials not configured' })
      return
    }
    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    })
    const { data, error } = await supabase
      .from('market_snapshots')
      .select('id, name, value, day_change_pct, total_volume, source, updated_at, stocks, top_gainer, top_loser, news_flag, received_at')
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

  const expectedKey = process.env.MARKET_API_KEY?.trim() || ''
  if (!expectedKey) {
    sendJson(res, 500, { error: 'MARKET_API_KEY is not configured on server' })
    return
  }

  const providedKey = extractApiKey(req)
  if (!providedKey || !safeCompareSecret(providedKey, expectedKey)) {
    sendJson(res, 401, { error: 'Unauthorized: invalid or missing X-API-Key' })
    return
  }

  if (!supabaseUrl || !serviceRoleKey) {
    sendJson(res, 500, {
      error: 'SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not configured',
    })
    return
  }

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

    return {
      id: idx.id.toLowerCase(),
      name: formatIndexName(idx.id, idx.name),
      value: idx.value,
      day_change_pct: idx.day_change_pct,
      total_volume: Math.round(idx.total_volume),
      source: payload.source,
      updated_at: payload.updated_at,
      stocks: idx.stocks,
      top_gainer: derivedTopGainer,
      top_loser: derivedTopLoser,
      news_flag: idx.news_flag ?? null,
      received_at: nowIso,
    }
  })

  const historyRows = payload.indices.map((idx) => ({
    index_id: idx.id.toLowerCase(),
    value: idx.value,
    day_change_pct: idx.day_change_pct,
    total_volume: Math.round(idx.total_volume),
    source: payload.source,
    recorded_at: payload.updated_at,
  }))

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  })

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
