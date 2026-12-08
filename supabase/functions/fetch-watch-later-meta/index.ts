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

function cleanInstagramTitle(raw: string): string {
  return raw
    .replace(/^Instagram\s*$/i, '')
    .replace(/\s*\|\s*Instagram$/i, '')
    .replace(/^[^:]+on Instagram:\s*["“]?/i, (m) => {
      const author = m.replace(/\s*on Instagram:.*$/i, '').trim()
      return author ? `${author} — ` : ''
    })
    .replace(/["”]$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function unescapeJsonString(raw: string): string {
  try {
    return JSON.parse(`"${raw.replace(/"/g, '\\"')}"`)
  } catch {
    return raw
      .replace(/\\u0026/g, '&')
      .replace(/\\u003c/g, '<')
      .replace(/\\u003e/g, '>')
      .replace(/\\\//g, '/')
      .replace(/\\n/g, ' ')
  }
}

function stripHtmlTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
}

async function inlineImageAsDataUrl(imageUrl: string): Promise<string | undefined> {
  try {
    const res = await fetch(imageUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        Referer: 'https://www.instagram.com/',
      },
    })
    if (!res.ok) return undefined
    const contentType = (res.headers.get('content-type') ?? '').split(';')[0].trim()
    if (!contentType.startsWith('image/')) return undefined
    const bytes = new Uint8Array(await res.arrayBuffer())
    if (bytes.byteLength === 0 || bytes.byteLength > 600_000) return undefined

    let binary = ''
    const chunkSize = 0x8000
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
    }
    return `data:${contentType};base64,${btoa(binary)}`
  } catch {
    return undefined
  }
}

function extractInstagramFromHtml(html: string): {
  title: string
  thumbnailUrl?: string
  duration?: string
} {
  let title = ''
  let thumbnailUrl: string | undefined
  let duration: string | undefined

  // 1. OpenGraph / Twitter meta tags
  const ogTitle =
    extractMeta(html, 'og:title') ??
    extractMeta(html, 'twitter:title') ??
    extractHtmlTitle(html)
  if (ogTitle) {
    title = cleanInstagramTitle(ogTitle)
  }
  if (!title) {
    const ogDesc = extractMeta(html, 'og:description')
    if (ogDesc) {
      // Often formatted as: `123 likes, 4 comments - user on Date: "Caption"`
      const quoted = ogDesc.match(/:\s*["“]([\s\S]+)["”]\s*$/)
      title = cleanInstagramTitle(quoted?.[1] ?? ogDesc)
    }
  }

  thumbnailUrl =
    extractMeta(html, 'og:image') ?? extractMeta(html, 'twitter:image')

  // 2. Embed HTML patterns (/embed/captioned/)
  if (!thumbnailUrl) {
    const embedImg =
      html.match(/<img[^>]+class=["'][^"']*EmbeddedMediaImage[^"']*["'][^>]+src=["']([^"']+)["']/i)?.[1] ??
      html.match(/<img[^>]+src=["']([^"']+)["'][^>]+class=["'][^"']*EmbeddedMediaImage[^"']*["']/i)?.[1] ??
      html.match(/"display_url"\s*:\s*"([^"]+)"/)?.[1] ??
      html.match(/"thumbnail_src"\s*:\s*"([^"]+)"/)?.[1]
    if (embedImg) {
      thumbnailUrl = decodeHtmlEntities(unescapeJsonString(embedImg))
    }
  }

  if (!title) {
    const jsonCaption =
      html.match(/"edge_media_to_caption"\s*:\s*\{\s*"edges"\s*:\s*\[\s*\{\s*"node"\s*:\s*\{\s*"text"\s*:\s*"([^"]+)"/)?.[1] ??
      html.match(/"caption"\s*:\s*\{\s*"text"\s*:\s*"([^"]+)"/)?.[1]
    const ownerUsername =
      html.match(/"owner"\s*:\s*\{[^}]*"username"\s*:\s*"([^"]+)"/)?.[1] ??
      html.match(/class=["'][^"']*CaptionUsername[^"']*["'][^>]*>([^<]+)</i)?.[1]

    if (jsonCaption) {
      const text = unescapeJsonString(jsonCaption).trim()
      title = ownerUsername ? `@${ownerUsername.replace(/^@/, '')} — ${text}` : text
    } else {
      const captionBlock = html.match(
        /<div[^>]+class=["'][^"']*Caption["'][^>]*>([\s\S]*?)<\/div>/i,
      )?.[1]
      if (captionBlock) {
        const cleaned = stripHtmlTags(captionBlock)
        if (cleaned) title = cleaned
      }
    }
  }

  const rawDuration =
    extractMeta(html, 'video:duration') ??
    extractMeta(html, 'og:video:duration') ??
    html.match(/"video_duration"\s*:\s*(\d+(?:\.\d+)?)/)?.[1]
  if (rawDuration) {
    duration = formatDurationSeconds(Math.round(Number(rawDuration)))
  }

  return {
    title: title.slice(0, 200),
    thumbnailUrl,
    duration,
  }
}

async function fetchInstagramMeta(
  canonicalUrl: string,
): Promise<WatchLaterMetaPayload> {
  let title = ''
  let thumbnailUrl: string | undefined
  let duration: string | undefined

  const match = canonicalUrl.match(/instagram\.com\/(reel|p|tv)\/([^/?#]+)/i)
  const kind = match?.[1]?.toLowerCase() ?? 'reel'
  const shortcode = match?.[2]

  // Strategy 1: Instagram's server-rendered /embed/captioned/ page
  if (shortcode) {
    try {
      const embedRes = await fetch(
        `https://www.instagram.com/${kind}/${shortcode}/embed/captioned/`,
        {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            'Accept-Language': 'en-US,en;q=0.9',
            Accept: 'text/html,application/xhtml+xml',
          },
        },
      )
      if (embedRes.ok) {
        const html = await embedRes.text()
        const extracted = extractInstagramFromHtml(html)
        if (extracted.title) title = extracted.title
        if (extracted.thumbnailUrl) thumbnailUrl = extracted.thumbnailUrl
        if (extracted.duration) duration = extracted.duration
      }
    } catch {
      // Fall through to crawler UA fetch
    }
  }

  // Strategy 2: Crawler User-Agents on canonicalUrl (often receive SSR og:title / og:image)
  if (!title || !thumbnailUrl) {
    const crawlerAgents = [
      'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
      'WhatsApp/2.23.20.0',
    ]
    for (const ua of crawlerAgents) {
      if (title && thumbnailUrl) break
      try {
        const res = await fetch(canonicalUrl, {
          headers: {
            'User-Agent': ua,
            'Accept-Language': 'en-US,en;q=0.9',
          },
        })
        if (!res.ok) continue
        const html = await res.text()
        const extracted = extractInstagramFromHtml(html)
        if (!title && extracted.title) title = extracted.title
        if (!thumbnailUrl && extracted.thumbnailUrl) {
          thumbnailUrl = extracted.thumbnailUrl
        }
        if (!duration && extracted.duration) duration = extracted.duration
      } catch {
        // Try next agent
      }
    }
  }

  // Strategy 3: Inline Instagram CDN thumbnail as data URL so browser CORP doesn't block <img>
  if (thumbnailUrl && /^https?:\/\//i.test(thumbnailUrl)) {
    const dataUrl = await inlineImageAsDataUrl(thumbnailUrl)
    if (dataUrl) {
      thumbnailUrl = dataUrl
    }
  }

  return {
    platform: 'instagram',
    url: canonicalUrl,
    title,
    thumbnailUrl,
    duration,
    partial: !title || !thumbnailUrl,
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
