import { getSupabaseClient, getSupabaseConfig } from './supabase'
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
  videoUrl?: string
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
      const segments = u.pathname.split('/').filter(Boolean)
      const kind = segments[0]?.toLowerCase()
      const shortcode = segments[1]
      if (
        (kind === 'reel' || kind === 'reels' || kind === 'p' || kind === 'tv') &&
        shortcode
      ) {
        const canonicalKind = kind === 'reels' ? 'reel' : kind
        return {
          platform: 'instagram',
          url: `https://www.instagram.com/${canonicalKind}/${shortcode}/`,
        }
      }
      return {
        platform: 'instagram',
        url: u.toString().split('?')[0],
      }
    }

    if (
      host === 'x.com' ||
      host === 'twitter.com' ||
      host === 'mobile.twitter.com' ||
      host === 'fxtwitter.com' ||
      host === 'vxtwitter.com'
    ) {
      const segments = u.pathname.split('/').filter(Boolean)
      if (segments.length >= 3 && segments[1] === 'status' && segments[2]) {
        return {
          platform: 'x',
          url: `https://x.com/${segments[0]}/status/${segments[2]}`,
        }
      }
      if (segments.length >= 1) {
        return {
          platform: 'x',
          url: `https://x.com/${segments.join('/')}`,
        }
      }
    }

    if (
      host === 'pin.it' ||
      host === 'pinterest.com' ||
      host.endsWith('.pinterest.com')
    ) {
      if (host === 'pin.it') {
        return {
          platform: 'pinterest',
          url: u.toString().split('?')[0],
        }
      }
      const segments = u.pathname.split('/').filter(Boolean)
      if (segments[0] === 'pin' && segments[1]) {
        return {
          platform: 'pinterest',
          url: `https://www.pinterest.com/pin/${segments[1]}/`,
        }
      }
      return {
        platform: 'pinterest',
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
  // 1. Try Instagram's /embed/captioned/ page via CORS-friendly raw proxy
  const match = parsed.url.match(/instagram\.com\/(reel|p|tv)\/([^/?#]+)/i)
  if (match) {
    const [, kind, shortcode] = match
    const embedUrl = `https://www.instagram.com/${kind.toLowerCase()}/${shortcode}/embed/captioned/`
    try {
      const res = await fetch(
        `https://api.allorigins.win/raw?url=${encodeURIComponent(embedUrl)}`,
      )
      if (res.ok) {
        const html = await res.text()
        const imgMatch =
          html.match(/<img[^>]+class=["'][^"']*EmbeddedMediaImage[^"']*["'][^>]+src=["']([^"']+)["']/i)?.[1] ??
          html.match(/<img[^>]+src=["']([^"']+)["'][^>]+class=["'][^"']*EmbeddedMediaImage[^"']*["']/i)?.[1] ??
          html.match(/"display_url"\s*:\s*"([^"]+)"/)?.[1] ??
          html.match(/"thumbnail_src"\s*:\s*"([^"]+)"/)?.[1]
        const thumbnailUrl = imgMatch
          ? imgMatch.replace(/&amp;/g, '&').replace(/\\u0026/g, '&').replace(/\\\//g, '/')
          : undefined

        const jsonCaption =
          html.match(/"edge_media_to_caption"\s*:\s*\{\s*"edges"\s*:\s*\[\s*\{\s*"node"\s*:\s*\{\s*"text"\s*:\s*"([^"]+)"/)?.[1] ??
          html.match(/"caption"\s*:\s*\{\s*"text"\s*:\s*"([^"]+)"/)?.[1]
        const captionBlock = html.match(
          /<div[^>]+class=["'][^"']*Caption["'][^>]*>([\s\S]*?)<\/div>/i,
        )?.[1]
        const rawTitle = jsonCaption
          ? jsonCaption.replace(/\\n/g, ' ').replace(/\\u0026/g, '&')
          : captionBlock
            ? captionBlock.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
            : ''
        const title = rawTitle.slice(0, 200).trim()

        if (title || thumbnailUrl) {
          return {
            platform: 'instagram',
            url: parsed.url,
            title,
            thumbnailUrl,
            partial: !title || !thumbnailUrl,
          }
        }
      }
    } catch {
      // Fall through to microlink
    }
  }

  // 2. Last-resort Microlink fallback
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

async function fetchXClientFallback(
  parsed: ParsedWatchLaterUrl,
): Promise<FetchedWatchLaterMeta> {
  const match = parsed.url.match(/x\.com\/([^/]+)\/status\/(\d+)/i)
  if (match) {
    const [, user, statusId] = match
    try {
      const res = await fetch(
        `https://api.fxtwitter.com/${user}/status/${statusId}`,
      )
      if (res.ok) {
        const json = (await res.json()) as {
          tweet?: {
            text?: string
            author?: { name?: string; screen_name?: string }
            media?: {
              photos?: Array<{ url?: string }>
              videos?: Array<{ thumbnail_url?: string }>
            }
          }
        }
        const tweet = json.tweet
        if (tweet) {
          const author = tweet.author?.screen_name
            ? `@${tweet.author.screen_name}`
            : user
          const snippet = (tweet.text ?? '').replace(/\s+/g, ' ').trim()
          const title = snippet
            ? `${author}: ${snippet.slice(0, 140)}`
            : `Post by ${author}`
          const thumbnailUrl =
            tweet.media?.photos?.[0]?.url ??
            tweet.media?.videos?.[0]?.thumbnail_url
          return {
            platform: 'x',
            url: parsed.url,
            title,
            thumbnailUrl,
            partial: !title,
          }
        }
      }
    } catch {
      // Fall through to Microlink
    }
  }

  try {
    const res = await fetch(
      `https://api.microlink.io/?url=${encodeURIComponent(parsed.url)}`,
    )
    if (res.ok) {
      const json = (await res.json()) as {
        status?: string
        data?: { title?: string; description?: string; image?: { url?: string } }
      }
      if (json.status === 'success' && json.data) {
        const title = (
          json.data.description ||
          json.data.title ||
          ''
        ).trim()
        return {
          platform: 'x',
          url: parsed.url,
          title: title.slice(0, 180),
          thumbnailUrl: json.data.image?.url,
          partial: !title,
        }
      }
    }
  } catch {
    // Best-effort fallback
  }

  return {
    platform: 'x',
    url: parsed.url,
    title: '',
    partial: true,
  }
}

async function fetchPinterestClientFallback(
  parsed: ParsedWatchLaterUrl,
): Promise<FetchedWatchLaterMeta> {
  try {
    const res = await fetch(
      `https://api.microlink.io/?url=${encodeURIComponent(parsed.url)}`,
    )
    if (res.ok) {
      const json = (await res.json()) as {
        status?: string
        data?: { title?: string; image?: { url?: string } }
      }
      if (json.status === 'success' && json.data) {
        const title = (json.data.title ?? '')
          .replace(/\s*\|\s*Pinterest$/i, '')
          .trim()
        return {
          platform: 'pinterest',
          url: parsed.url,
          title,
          thumbnailUrl: json.data.image?.url,
          partial: !title,
        }
      }
    }
  } catch {
    // Best-effort fallback
  }

  return {
    platform: 'pinterest',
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
    throw new Error(
      'Paste a valid YouTube, Instagram, X, or Pinterest URL.',
    )
  }

  // 1. Try Supabase Edge Function (gets YT duration + IG/X/Pinterest meta + inlined thumbnail)
  let edgeResult: FetchedWatchLaterMeta | null = null
  const supabase = getSupabaseClient()
  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke(
        'fetch-watch-later-meta',
        {
          body: { url: parsed.url },
        },
      )
      if (!error && data && !data.error) {
        edgeResult = data as FetchedWatchLaterMeta
        if (edgeResult.title && edgeResult.thumbnailUrl) {
          return edgeResult
        }
      }
    } catch {
      // Fall through to client-side fallback
    }
  }

  // 2. Client-side fallbacks
  const fallback =
    parsed.platform === 'youtube'
      ? await fetchYouTubeClientFallback(parsed)
      : parsed.platform === 'instagram'
        ? await fetchInstagramClientFallback(parsed)
        : parsed.platform === 'x'
          ? await fetchXClientFallback(parsed)
          : await fetchPinterestClientFallback(parsed)

  if (edgeResult) {
    const title = edgeResult.title || fallback.title
    const thumbnailUrl = edgeResult.thumbnailUrl || fallback.thumbnailUrl
    return {
      ...edgeResult,
      title,
      thumbnailUrl,
      duration: edgeResult.duration || fallback.duration,
      partial: !title || !thumbnailUrl,
    }
  }

  return fallback
}

const STREAM_CACHE_TTL_MS = 30 * 60 * 1000
const instagramStreamCache = new Map<
  string,
  { videoUrl: string | null; expiresAt: number }
>()

export function getInstagramProxyUrl(videoUrl: string): string | null {
  const { url } = getSupabaseConfig()
  if (!url) return null
  return `${url.replace(/\/+$/, '')}/functions/v1/fetch-watch-later-meta?proxy=${encodeURIComponent(videoUrl)}`
}

export async function resolveInstagramStream(
  rawUrl: string,
): Promise<string | null> {
  const parsed = parseWatchLaterUrl(rawUrl)
  if (!parsed || parsed.platform !== 'instagram') return null

  const cached = instagramStreamCache.get(parsed.url)
  if (cached && cached.expiresAt > Date.now()) {
    return cached.videoUrl
  }

  let videoUrl: string | null = null

  const supabase = getSupabaseClient()
  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke(
        'fetch-watch-later-meta',
        {
          body: { url: parsed.url, includeStream: true },
        },
      )
      if (!error && data && typeof data.videoUrl === 'string' && data.videoUrl) {
        videoUrl = data.videoUrl
      }
    } catch {
      // Fall through to client-side embed HTML extraction
    }
  }

  if (!videoUrl) {
    const match = parsed.url.match(/instagram\.com\/(reel|p|tv)\/([^/?#]+)/i)
    if (match) {
      const [, kind, shortcode] = match
      const embedUrl = `https://www.instagram.com/${kind.toLowerCase()}/${shortcode}/embed/captioned/`
      try {
        const res = await fetch(
          `https://api.allorigins.win/raw?url=${encodeURIComponent(embedUrl)}`,
        )
        if (res.ok) {
          const html = await res.text()
          const rawVideo =
            html.match(/"video_url"\s*:\s*"([^"]+)"/)?.[1] ??
            html.match(/"playback_url"\s*:\s*"([^"]+)"/)?.[1] ??
            html.match(/"video_versions"\s*:\s*\[\s*\{[^}]*"url"\s*:\s*"([^"]+)"/)?.[1]
          if (rawVideo) {
            const cleaned = rawVideo
              .replace(/&amp;/g, '&')
              .replace(/\\u0026/g, '&')
              .replace(/\\\//g, '/')
            if (/^https?:\/\//i.test(cleaned)) {
              videoUrl = cleaned
            }
          }
        }
      } catch {
        // Fall back to iframe embed in UI
      }
    }
  }

  instagramStreamCache.set(parsed.url, {
    videoUrl,
    expiresAt: Date.now() + STREAM_CACHE_TTL_MS,
  })

  return videoUrl
}
