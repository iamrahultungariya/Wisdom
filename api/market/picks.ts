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

const pickSideEnum = z
  .string()
  .trim()
  .transform((v) => v.toLowerCase())
  .pipe(z.enum(['buy', 'long', 'short', 'sell']))

const pickSchema = z.object({
  rank: z.number().int().min(1).max(15),
  symbol: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(120),
  sector: z.string().trim().max(60).optional(),
  side: pickSideEnum.optional(),
  direction: pickSideEnum.optional(),
  action: pickSideEnum.optional(),
  current_price: z.number().finite().nonnegative(),
  price_time: z.string().datetime({ offset: true }),
  reason: z.string().trim().min(1).max(280),
  buy_low: z.number().finite().nonnegative(),
  buy_high: z.number().finite().nonnegative(),
  target_low: z.number().finite().nonnegative(),
  target_high: z.number().finite().nonnegative(),
  stop_loss: z.number().finite().nonnegative(),
  risk_reward: z.number().finite(),
  conviction: z.enum(['high', 'medium', 'low']),
  chase_warning: z.boolean().default(false),
  gap_pct: z.number().finite().optional(),
  volume_multiple: z.number().finite().optional(),
  status: z.enum(['pending', 'target_hit', 'sl_hit', 'expired']).default('pending'),
  exit_price: z.number().finite().nullable().optional(),
  result_pct: z.number().finite().nullable().optional(),
})

const picksPayloadSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  market_context: z.string().trim().max(280).optional(),
  picks: z.array(pickSchema).min(1).max(15),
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

  const parsed = picksPayloadSchema.safeParse(rawBody)
  if (!parsed.success) {
    sendJson(res, 400, {
      error: 'Invalid market picks payload',
      details: parsed.error.flatten(),
    })
    return
  }

  const { date, market_context, picks } = parsed.data
  const nowIso = new Date().toISOString()

  const rows = picks.map((p) => {
    const rawSide = p.side ?? p.direction ?? p.action ?? 'long'
    const normalizedSide =
      rawSide === 'short' || rawSide === 'sell' ? 'short' : 'long'
    return {
      date,
      rank: p.rank,
      symbol: p.symbol.toUpperCase(),
      name: p.name,
      sector: p.sector ?? null,
      side: normalizedSide,
      current_price: p.current_price,
      price_time: p.price_time,
      reason: p.reason,
      buy_low: p.buy_low,
      buy_high: p.buy_high,
      target_low: p.target_low,
      target_high: p.target_high,
      stop_loss: p.stop_loss,
      risk_reward: p.risk_reward,
      conviction: p.conviction,
      chase_warning: p.chase_warning,
      gap_pct: p.gap_pct ?? null,
      volume_multiple: p.volume_multiple ?? null,
      status: p.status,
      exit_price: p.exit_price ?? null,
      result_pct: p.result_pct ?? null,
      market_context: market_context ?? null,
      updated_at: nowIso,
    }
  })

  const { error } = await supabase
    .from('market_picks')
    .upsert(rows, { onConflict: 'date,rank' })

  if (error) {
    sendJson(res, 500, { error: `Failed to save picks: ${error.message}` })
    return
  }

  sendJson(res, 200, {
    ok: true,
    date,
    picks_saved: rows.length,
  })
}
