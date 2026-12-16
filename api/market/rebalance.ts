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

const rebalanceStockSchema = z.object({
  symbol: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(120),
  price: z.number().finite().nonnegative(),
  reason: z.string().trim().min(1).max(200),
  return_1w_pct: z.number().finite().optional(),
  return_1m_pct: z.number().finite().optional(),
})

const rebalancePayloadSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  index_id: z.enum(['shree25', 'kuberji11']),
  stocks_out: z.array(rebalanceStockSchema).default([]),
  stocks_in: z.array(rebalanceStockSchema).default([]),
  note: z.string().trim().max(280).optional(),
})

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

  const parsed = rebalancePayloadSchema.safeParse(rawBody)
  if (!parsed.success) {
    sendJson(res, 400, {
      error: 'Invalid market rebalance payload',
      details: parsed.error.flatten(),
    })
    return
  }

  const { date, index_id, stocks_out, stocks_in, note } = parsed.data

  const { error } = await supabase.from('market_rebalances').upsert(
    {
      date,
      index_id,
      stocks_out,
      stocks_in,
      note: note ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'date,index_id' },
  )

  if (error) {
    sendJson(res, 500, { error: `Failed to save rebalance: ${error.message}` })
    return
  }

  sendJson(res, 200, {
    ok: true,
    date,
    index_id,
    out_count: stocks_out.length,
    in_count: stocks_in.length,
  })
}
