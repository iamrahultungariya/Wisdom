import { getSupabaseClient } from './supabase'
import type { WatchLaterPlatform } from '../types/domain'

export interface ParsedWatchLaterUrl {
  platform: WatchLaterPlatform
  url: string
  videoId?: string
}

export interface FetchedWatchLaterMeta {
  platform: WatchLaterPlatform
  url: string
  title: string
  thumbnailUrl?: string
  duration?: string
  partial?: boolean
}

function extractYouTubeVideoId(u: URL): string | null {
  const host = u.hostname.replace(/^www\./, '').toLowerCase()
  const segments = u.pathname.split('/').filter(Boolean)

  if (host === 'youtu.be') {
    return segments[0] ?? null
  }
  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com'
  ) {
    const vParam = u.searchParams.get('v')
    if (vParam) return vParam
    if (
      segments[0] === 'shorts' ||
      segments[0] === 'live' ||
      segments[0] === 'embed'
    ) {
      return segments[1] ?? null
    }
  }
  return null
}

export function parseWatchLaterUrl(raw: string): ParsedWatchLaterUrl | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  try {
    const normalized = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`
    const u = new URL(normalized)
    const host = u.hostname.replace(/^www\./, '').toLowerCase()

    const ytId = extractYouTubeVideoId(u)
    if (ytId) {
      return {
        platform: 'youtube',
        url: u.pathname.includes('/shorts/')
          ? `https://www.youtube.com/shorts/${ytId}`
          : `https://www.youtube.com/watch?v=${ytId}`,
        videoId: ytId,
      }
    }

    if (host === 'instagram.com' || host === 'instagr.am') {
      return {
        platform: 'instagram',
        url: u.toString().split('?')[0],
      }
    }

    return null
  } catch {
    return null
  }
}

async function fetchYouTubeClientFallback(
  parsed: ParsedWatchLaterUrl,
): Promise<FetchedWatchLaterMeta> {
  const fallbackThumb = parsed.videoId
    ? `https://i.ytimg.com/vi/${parsed.videoId}/hqdefault.jpg`
    : undefined

  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(parsed.url)}&format=json`,
    )
    if (res.ok) {
      const json = (await res.json()) as {
        title?: string
        thumbnail_url?: string
      }
      return {
        platform: 'youtube',
        url: parsed.url,
        title: json.title?.trim() ?? '',
        thumbnailUrl: json.thumbnail_url ?? fallbackThumb,
        partial: !json.title,
      }
    }
  } catch {
    // Fall through
  }

  return {
    platform: 'youtube',
    url: parsed.url,
    title: '',
    thumbnailUrl: fallbackThumb,
    partial: true,
  }
}

async function fetchInstagramClientFallback(
  parsed: ParsedWatchLaterUrl,
): Promise<FetchedWatchLaterMeta> {
  try {
    const res = await fetch(
      `https://api.microlink.io/?url=${encodeURIComponent(parsed.url)}`,
    )
    if (res.ok) {
      const json = (await res.json()) as {
        status?: string
        data?: {
          title?: string
          image?: { url?: string }
        }
      }
      if (json.status === 'success' && json.data) {
        const rawTitle = json.data.title ?? ''
        const cleanedTitle = rawTitle
          .replace(/^Instagram\s*$/i, '')
          .replace(/\s*\|\s*Instagram$/i, '')
          .replace(/\s*on Instagram:\s*["“]?/i, ' — ')
          .replace(/["”]$/g, '')
          .trim()

        return {
          platform: 'instagram',
          url: parsed.url,
          title: cleanedTitle,
          thumbnailUrl: json.data.image?.url,
          partial: !cleanedTitle,
        }
      }
    }
  } catch {
    // Best-effort fallback
  }

  return {
    platform: 'instagram',
    url: parsed.url,
    title: '',
    partial: true,
  }
}

export async function fetchWatchLaterMeta(
  rawUrl: string,
): Promise<FetchedWatchLaterMeta> {
  const parsed = parseWatchLaterUrl(rawUrl)
  if (!parsed) {
    throw new Error('Paste a valid YouTube video/Shorts or Instagram Reel URL.')
  }

  // 1. Try Supabase Edge Function (gets YT duration + IG og:title/og:image)
  const supabase = getSupabaseClient()
  if (supabase) {
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      if (sessionData.session) {
        const { data, error } = await supabase.functions.invoke(
          'fetch-watch-later-meta',
          {
            body: { url: parsed.url },
          },
        )
        if (!error && data && !data.error) {
          return data as FetchedWatchLaterMeta
        }
      }
    } catch {
      // Fall through to client-side fallback
    }
  }

  // 2. Client-side fallbacks
  if (parsed.platform === 'youtube') {
    return fetchYouTubeClientFallback(parsed)
  }
  return fetchInstagramClientFallback(parsed)
}
