// Supabase Edge Function: fetch-social-profile
// Deploy with: supabase functions deploy fetch-social-profile
// Extracts profile pic, username, display name, bio/description, and banner (X / YouTube)
// for Instagram, X (Twitter), YouTube, and Threads account URLs.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
}

type SocialPlatform = 'instagram' | 'x' | 'youtube' | 'threads'

interface SocialProfilePayload {
  platform: SocialPlatform
  profileUrl: string
  username: string
  displayName: string
  bio: string
  avatarUrl?: string
  bannerUrl?: string
  followersCount?: string
  postsCount?: string
}

function parseUrl(raw: string): {
  platform: SocialPlatform
  username: string
  profileUrl: string
} | null {
  try {
    const normalized = raw.startsWith('http') ? raw : `https://${raw}`
    const u = new URL(normalized)
    const host = u.hostname.replace(/^www\./, '').toLowerCase()
    const segments = u.pathname.split('/').filter(Boolean)

    if (host === 'x.com' || host === 'twitter.com') {
      const username = (segments[0] ?? '').replace(/^@/, '')
      if (!username) return null
      return {
        platform: 'x',
        username,
        profileUrl: `https://x.com/${username}`,
      }
    }

    if (host === 'instagram.com') {
      const username = (segments[0] ?? '').replace(/^@/, '')
      if (!username) return null
      return {
        platform: 'instagram',
        username,
        profileUrl: `https://www.instagram.com/${username}/`,
      }
    }

    if (host === 'threads.net' || host === 'threads.com') {
      const first = (segments[0] ?? '').replace(/^@/, '')
      if (!first) return null
      return {
        platform: 'threads',
        username: first,
        profileUrl: `https://www.threads.net/@${first}`,
      }
    }

    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const handle = segments[0]?.startsWith('@')
        ? segments[0].slice(1)
        : segments[1] ?? segments[0] ?? ''
      if (!handle) return null
      const canonicalPath = segments[0]?.startsWith('@')
        ? `/@${handle}`
        : `/${segments.slice(0, 2).join('/')}`
      return {
        platform: 'youtube',
        username: handle,
        profileUrl: `https://www.youtube.com${canonicalPath}`,
      }
    }

    return null
  } catch {
    return null
  }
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
      return match[1]
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
    }
  }
  return undefined
}

async function fetchXProfile(
  username: string,
  profileUrl: string,
): Promise<SocialProfilePayload> {
  const res = await fetch(`https://api.fxtwitter.com/${username}`)
  if (res.ok) {
    const json = await res.json()
    const user = json?.user
    if (user) {
      return {
        platform: 'x',
        profileUrl,
        username: user.screen_name ?? username,
        displayName: user.name ?? username,
        bio: user.description ?? '',
        avatarUrl: user.avatar_url
          ? String(user.avatar_url).replace('_normal', '_400x400')
          : undefined,
        bannerUrl: user.banner_url ?? undefined,
        followersCount:
          typeof user.followers === 'number'
            ? Intl.NumberFormat('en', { notation: 'compact' }).format(
                user.followers,
              )
            : undefined,
        postsCount:
          typeof user.tweets === 'number'
            ? Intl.NumberFormat('en', { notation: 'compact' }).format(
                user.tweets,
              )
            : undefined,
      }
    }
  }

  return {
    platform: 'x',
    profileUrl,
    username,
    displayName: username,
    bio: '',
    avatarUrl: `https://unavatar.io/x/${username}`,
  }
}

async function fetchHtmlProfile(
  platform: 'instagram' | 'youtube' | 'threads',
  username: string,
  profileUrl: string,
): Promise<SocialProfilePayload> {
  const res = await fetch(profileUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  })

  if (!res.ok) {
    return {
      platform,
      profileUrl,
      username,
      displayName: username,
      bio: '',
      avatarUrl: `https://unavatar.io/${platform}/${username}`,
    }
  }

  const html = await res.text()
  const ogTitle = extractMeta(html, 'og:title') ?? username
  const ogDesc =
    extractMeta(html, 'og:description') ??
    extractMeta(html, 'description') ??
    ''
  const ogImage = extractMeta(html, 'og:image')

  let bannerUrl: string | undefined
  if (platform === 'youtube') {
    const bannerMatch = html.match(
      /"banner":\{"thumbnails":\[\{"url":"([^"]+)"/,
    )
    if (bannerMatch?.[1]) {
      bannerUrl = bannerMatch[1].replace(/\\u0026/g, '&')
    }
  }

  const cleanTitle = ogTitle
    .replace(/\s*\(@[^)]+\)\s*•.*$/i, '')
    .replace(/\s*on\s+Threads$/i, '')
    .replace(/\s*-\s*YouTube$/i, '')
    .trim()

  return {
    platform,
    profileUrl,
    username,
    displayName: cleanTitle || username,
    bio: ogDesc,
    avatarUrl: ogImage ?? `https://unavatar.io/${platform}/${username}`,
    bannerUrl,
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { url } = await req.json()
    if (typeof url !== 'string' || !url.trim()) {
      return new Response(JSON.stringify({ error: 'URL is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const parsed = parseUrl(url.trim())
    if (!parsed) {
      return new Response(
        JSON.stringify({
          error:
            'Unsupported URL. Provide an Instagram, X, YouTube, or Threads profile link.',
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      )
    }

    const profile =
      parsed.platform === 'x'
        ? await fetchXProfile(parsed.username, parsed.profileUrl)
        : await fetchHtmlProfile(
            parsed.platform,
            parsed.username,
            parsed.profileUrl,
          )

    return new Response(JSON.stringify(profile), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Failed to fetch profile',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    )
  }
})
