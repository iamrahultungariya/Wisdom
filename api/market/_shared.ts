import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { createHash, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

export type ApiRequest = IncomingMessage & { body?: unknown }

export function setCorsHeaders(res: ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS')
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, X-API-Key, Authorization',
  )
}

export function sendJson(res: ServerResponse, status: number, body: unknown) {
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

export function verifyMarketApiKey(req: ApiRequest, res: ServerResponse): boolean {
  const expectedKey = process.env.MARKET_API_KEY?.trim() || ''
  if (!expectedKey) {
    sendJson(res, 500, { error: 'MARKET_API_KEY is not configured on server' })
    return false
  }

  const providedKey = extractApiKey(req)
  if (!providedKey || !safeCompareSecret(providedKey, expectedKey)) {
    sendJson(res, 401, { error: 'Unauthorized: invalid or missing X-API-Key' })
    return false
  }

  return true
}

export function getSupabaseAdmin(res: ServerResponse): SupabaseClient | null {
  const supabaseUrl =
    process.env.SUPABASE_URL?.trim() ||
    process.env.VITE_SUPABASE_URL?.trim() ||
    ''
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || ''

  if (!supabaseUrl || !serviceRoleKey) {
    sendJson(res, 500, {
      error: 'SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not configured',
    })
    return null
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  })
}

export async function readJsonBody(req: ApiRequest): Promise<unknown> {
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
