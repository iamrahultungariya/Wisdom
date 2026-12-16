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

const alertSchema = z.object({
  id: z.string().trim().min(1).max(120),
  symbol: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(120),
  index_id: z.enum(['shree25', 'kuberji11', 'picks']),
  type: z.enum([
    'upper_circuit',
    'lower_circuit',
    'range_break',
    'result',
    'big_news',
    'volume_spike',
  ]),
  price: z.number().finite().nonnegative(),
  day_change_pct: z.number().finite(),
  message: z.string().trim().min(1).max(200),
  created_at: z.string().datetime({ offset: true }),
  is_read: z.boolean().default(false),
})

const alertsPayloadSchema = z.union([
  alertSchema.transform((a) => [a]),
  z.array(alertSchema).min(1).max(50),
  z.object({ alerts: z.array(alertSchema).min(1).max(50) }).transform((o) => o.alerts),
])

export default async function handler(req: ApiRequest, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    setCorsHeaders(res)
    res.statusCode = 204
    res.end()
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

  const parsed = alertsPayloadSchema.safeParse(rawBody)
  if (!parsed.success) {
    sendJson(res, 400, {
      error: 'Invalid market alert payload',
      details: parsed.error.flatten(),
    })
    return
  }

  const alerts = parsed.data.map((a) => ({
    id: a.id,
    symbol: a.symbol.toUpperCase(),
    name: a.name,
    index_id: a.index_id,
    type: a.type,
    price: a.price,
    day_change_pct: a.day_change_pct,
    message: a.message,
    created_at: a.created_at,
    is_read: a.is_read,
  }))

  const { error } = await supabase
    .from('market_alerts')
    .upsert(alerts, { onConflict: 'id' })

  if (error) {
    sendJson(res, 500, { error: `Failed to save alerts: ${error.message}` })
    return
  }

  sendJson(res, 200, {
    ok: true,
    alerts_saved: alerts.length,
  })
}
