import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''
const configuredSiteUrl = import.meta.env.VITE_SITE_URL?.trim() ?? ''

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey)
}

export function getSupabaseConfig(): { url: string; anonKey: string } {
  return { url: supabaseUrl, anonKey: supabaseAnonKey }
}

/**
 * Returns a non-localhost redirect URL for Supabase Auth emails (signup confirmation,
 * password reset). If VITE_SITE_URL is set, always uses it. If running on a deployed
 * non-localhost origin, uses that origin. If running on localhost without VITE_SITE_URL,
 * returns undefined so Supabase falls back to the production Site URL configured in
 * the Supabase Dashboard instead of sending a broken localhost link.
 */
export function getAuthRedirectUrl(path = '/auth/confirm'): string | undefined {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  if (configuredSiteUrl) {
    return `${configuredSiteUrl.replace(/\/+$/, '')}${normalizedPath}`
  }

  if (typeof window !== 'undefined') {
    const { hostname, origin } = window.location
    const isLocalhost =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '[::1]'
    if (!isLocalhost) {
      return `${origin}${normalizedPath}`
    }
  }

  return undefined
}

let cachedClient: SupabaseClient | null = null

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null
  }
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  }
  return cachedClient
}
