// Supabase Edge Function: fetch-watch-later-meta
// Deploy with: supabase functions deploy fetch-watch-later-meta
// Fetches minimal Watch Later metadata:
// - YouTube: title, duration (MM:SS / H:MM:SS), thumbnailUrl
// - Instagram Reels: best-effort title + poster/thumbnailUrl (og:image)

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
}

type WatchLaterPlatform = 'youtube' | 'instagram'

interface WatchLaterMetaPayload {
  platform: WatchLaterPlatform
  url: string
  title: string
  thumbnailUrl?: string
  duration?: string
  partial?: boolean
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim()
}

function extractMeta(html: string, key: string): string | undefined {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
      'i',
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
      'i',
    ),
  ]
  for (const re of patterns) {
    const match = html.match(re)
    if (match?.[1]) {
      return decodeHtmlEntities(match[1])
    }
  }
  return undefined
}

function extractHtmlTitle(html: string): string | undefined {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i)
  return match?.[1] ? decodeHtmlEntities(match[1]) : undefined
}

function formatDurationSeconds(totalSeconds: number): string | undefined {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return undefined
  const secs = Math.floor(totalSeconds)
  const hours = Math.floor(secs / 3600)
  const minutes = Math.floor((secs % 3600) / 60)
  const remaining = secs % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(remaining)}`
  }
  return `${minutes}:${pad(remaining)}`
}

function parseIso8601Duration(iso: string): string | undefined {
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i)
  if (!match) return undefined
  const hours = Number(match[1] ?? 0)
  const minutes = Number(match[2] ?? 0)
  const seconds = Number(match[3] ?? 0)
  return formatDurationSeconds(hours * 3600 + minutes * 60 + seconds)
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

function parseWatchLaterUrl(
  raw: string,
): { platform: WatchLaterPlatform; url: string; videoId?: string } | null {
  try {
    const normalized = /^https?:\/\//i.test(raw.trim())
      ? raw.trim()
      : `https://${raw.trim()}`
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

async function fetchYouTubeMeta(
  canonicalUrl: string,
  videoId: string,
): Promise<WatchLaterMetaPayload> {
  let title = ''
  let thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
  let duration: string | undefined

  try {
    const oembedRes = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`,
    )
    if (oembedRes.ok) {
      const oembed = await oembedRes.json()
      if (typeof oembed.title === 'string') title = oembed.title.trim()
      if (typeof oembed.thumbnail_url === 'string') {
        thumbnailUrl = oembed.thumbnail_url
      }
    }
  } catch {
    // Continue to HTML fallback
  }

  try {
    const watchRes = await fetch(
      `https://www.youtube.com/watch?v=${videoId}&bpctr=9999999999&has_verified=1`,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
          Cookie: 'CONSENT=YES+cb; SOCS=CAI',
        },
      },
    )
    if (watchRes.ok) {
      const html = await watchRes.text()
      if (!title) {
        title =
          extractMeta(html, 'og:title') ??
          extractHtmlTitle(html)?.replace(/\s*-\s*YouTube$/i, '') ??
          ''
      }
      const lenMatch = html.match(/"lengthSeconds"\s*:\s*"(\d+)"/)
      const approxMatch = html.match(/"approxDurationMs"\s*:\s*"(\d+)"/)
      const isoMatch = html.match(/itemprop=["']duration["'][^>]+content=["']([^"']+)["']/i)
      if (lenMatch?.[1]) {
        duration = formatDurationSeconds(Number(lenMatch[1]))
      } else if (approxMatch?.[1]) {
        duration = formatDurationSeconds(Math.round(Number(approxMatch[1]) / 1000))
      } else if (isoMatch?.[1]) {
        duration = parseIso8601Duration(isoMatch[1])
      }
    }
  } catch {
    // Continue to Innertube fallback
  }

  if (!duration) {
    try {
      const embedRes = await fetch(`https://www.youtube.com/embed/${videoId}`, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      })
      if (embedRes.ok) {
        const embedHtml = await embedRes.text()
        const key = embedHtml.match(/"INNERTUBE_API_KEY"\s*:\s*"([^"]+)"/)?.[1]
        const ver =
          embedHtml.match(/"INNERTUBE_CLIENT_VERSION"\s*:\s*"([^"]+)"/)?.[1] ??
          '2.20261204.00.00'
        if (key) {
          const playerRes = await fetch(
            `https://www.youtube.com/youtubei/v1/player?key=${encodeURIComponent(key)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                context: {
                  client: {
                    clientName: 'WEB',
                    clientVersion: ver,
                    hl: 'en',
                    gl: 'US',
                  },
                },
                videoId,
              }),
            },
          )
          if (playerRes.ok) {
            const playerJson = await playerRes.json()
            const rawLen =
              playerJson?.videoDetails?.lengthSeconds ??
              playerJson?.microformat?.playerMicroformatRenderer?.lengthSeconds
            if (rawLen) {
              duration = formatDurationSeconds(Number(rawLen))
            }
            if (!title && typeof playerJson?.videoDetails?.title === 'string') {
              title = playerJson.videoDetails.title.trim()
            }
          }
        }
      }
    } catch {
      // Duration optional if Innertube fallback fails
    }
  }

  return {
    platform: 'youtube',
    url: canonicalUrl,
    title,
    thumbnailUrl,
    duration,
    partial: !title,
  }
}

async function fetchInstagramMeta(
  canonicalUrl: string,
): Promise<WatchLaterMetaPayload> {
  try {
    const res = await fetch(canonicalUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    })

    if (!res.ok) {
      return {
        platform: 'instagram',
        url: canonicalUrl,
        title: '',
        partial: true,
      }
    }

    const html = await res.text()
    const rawTitle = extractMeta(html, 'og:title') ?? extractHtmlTitle(html) ?? ''
    const cleanedTitle = rawTitle
      .replace(/^Instagram\s*$/i, '')
      .replace(/\s*\|\s*Instagram$/i, '')
      .replace(/\s*on Instagram:\s*["“]?/i, ' — ')
      .replace(/["”]$/g, '')
      .trim()

    const thumbnailUrl = extractMeta(html, 'og:image')
    const rawDuration =
      extractMeta(html, 'video:duration') ??
      extractMeta(html, 'og:video:duration') ??
      html.match(/"video_duration"\s*:\s*(\d+(?:\.\d+)?)/)?.[1]
    const duration = rawDuration
      ? formatDurationSeconds(Math.round(Number(rawDuration)))
      : undefined

    return {
      platform: 'instagram',
      url: canonicalUrl,
      title: cleanedTitle,
      thumbnailUrl,
      duration,
      partial: !cleanedTitle,
    }
  } catch {
    return {
      platform: 'instagram',
      url: canonicalUrl,
      title: '',
      partial: true,
    }
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { url } = (await req.json()) as { url?: string }
    if (!url) {
      return new Response(JSON.stringify({ error: 'Missing url' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const parsed = parseWatchLaterUrl(url)
    if (!parsed) {
      return new Response(
        JSON.stringify({ error: 'Enter a valid YouTube or Instagram Reel URL' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      )
    }

    const payload =
      parsed.platform === 'youtube' && parsed.videoId
        ? await fetchYouTubeMeta(parsed.url, parsed.videoId)
        : await fetchInstagramMeta(parsed.url)

    return new Response(JSON.stringify(payload), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Unexpected error',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    )
  }
})
