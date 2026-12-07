import { db } from '../db/dexie'
import { getSupabaseClient } from './supabase'
import type { SocialAccount, SocialPlatform } from '../types/domain'

export interface ParsedSocialUrl {
  platform: SocialPlatform
  username: string
  profileUrl: string
}

export interface FetchedSocialProfile {
  platform: SocialPlatform
  profileUrl: string
  username: string
  displayName: string
  bio: string
  avatarUrl?: string
  bannerUrl?: string
  followersCount?: string
  postsCount?: string
  fromCache?: boolean
}

const PROFILE_CACHE_TTL_MS = 24 * 60 * 60 * 1000 // 24 hours

export function parseSocialUrl(raw: string): ParsedSocialUrl | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  try {
    const normalized = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`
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

    if (host === 'instagram.com' || host === 'instagr.am') {
      const username = (segments[0] ?? '').replace(/^@/, '')
      if (!username) return null
      return {
        platform: 'instagram',
        username,
        profileUrl: `https://www.instagram.com/${username}/`,
      }
    }

    if (host === 'threads.net' || host === 'threads.com') {
      const username = (segments[0] ?? '').replace(/^@/, '')
      if (!username) return null
      return {
        platform: 'threads',
        username,
        profileUrl: `https://www.threads.net/@${username}`,
      }
    }

    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtu.be'
    ) {
      const first = segments[0] ?? ''
      if (!first) return null
      const username = first.startsWith('@')
        ? first.slice(1)
        : segments[1] ?? first
      const canonicalPath = first.startsWith('@')
        ? `/@${username}`
        : `/${segments.slice(0, 2).join('/')}`
      return {
        platform: 'youtube',
        username,
        profileUrl: `https://www.youtube.com${canonicalPath}`,
      }
    }

    return null
  } catch {
    return null
  }
}

async function fetchViaFxTwitter(
  username: string,
  profileUrl: string,
): Promise<FetchedSocialProfile | null> {
  try {
    const res = await fetch(`https://api.fxtwitter.com/${username}`)
    if (!res.ok) return null
    const json = (await res.json()) as {
      user?: {
        name?: string
        screen_name?: string
        description?: string
        avatar_url?: string
        banner_url?: string
        followers?: number
        tweets?: number
      }
    }
    if (!json.user) return null
    return {
      platform: 'x',
      profileUrl,
      username: json.user.screen_name ?? username,
      displayName: json.user.name ?? username,
      bio: json.user.description ?? '',
      avatarUrl: json.user.avatar_url
        ? json.user.avatar_url.replace('_normal', '_400x400')
        : undefined,
      bannerUrl: json.user.banner_url ?? undefined,
      followersCount:
        typeof json.user.followers === 'number'
          ? Intl.NumberFormat('en', { notation: 'compact' }).format(
              json.user.followers,
            )
          : undefined,
      postsCount:
        typeof json.user.tweets === 'number'
          ? Intl.NumberFormat('en', { notation: 'compact' }).format(
              json.user.tweets,
            )
          : undefined,
    }
  } catch {
    return null
  }
}

async function fetchViaMicrolink(
  parsed: ParsedSocialUrl,
): Promise<FetchedSocialProfile | null> {
  try {
    const res = await fetch(
      `https://api.microlink.io/?url=${encodeURIComponent(parsed.profileUrl)}`,
    )
    if (!res.ok) return null
    const json = (await res.json()) as {
      status?: string
      data?: {
        title?: string
        description?: string
        image?: { url?: string }
        logo?: { url?: string }
      }
    }
    if (json.status !== 'success' || !json.data) return null

    const rawTitle = json.data.title ?? parsed.username
    const cleanTitle = rawTitle
      .replace(/\s*\(@[^)]+\)\s*•.*$/i, '')
      .replace(/\s*on\s+Threads$/i, '')
      .replace(/\s*-\s*YouTube$/i, '')
      .trim()

    return {
      platform: parsed.platform,
      profileUrl: parsed.profileUrl,
      username: parsed.username,
      displayName: cleanTitle || parsed.username,
      bio: json.data.description ?? '',
      avatarUrl:
        json.data.image?.url ??
        json.data.logo?.url ??
        `https://unavatar.io/${parsed.platform}/${parsed.username}`,
    }
  } catch {
    return null
  }
}

/**
 * Fetches social account metadata (avatar, username, displayName, bio, banner)
 * with a 24-hour Dexie cache to prevent unnecessary network calls.
 */
export async function fetchSocialProfile(
  rawUrl: string,
  options?: { forceRefresh?: boolean },
): Promise<FetchedSocialProfile> {
  const parsed = parseSocialUrl(rawUrl)
  if (!parsed) {
    throw new Error(
      'Enter a valid Instagram, X (Twitter), YouTube, or Threads profile link.',
    )
  }

  // 1. Check local Dexie cache first
  if (!options?.forceRefresh) {
    const existing: SocialAccount | undefined = await db.socialAccounts
      .where('platform')
      .equals(parsed.platform)
      .filter(
        (acc) =>
          acc.username.toLowerCase() === parsed.username.toLowerCase() ||
          acc.profileUrl.toLowerCase() === parsed.profileUrl.toLowerCase(),
      )
      .first()

    if (existing && Date.now() - existing.fetchedAt < PROFILE_CACHE_TTL_MS) {
      return {
        platform: existing.platform,
        profileUrl: existing.profileUrl,
        username: existing.username,
        displayName: existing.displayName,
        bio: existing.bio,
        avatarUrl: existing.avatarUrl,
        bannerUrl: existing.bannerUrl,
        followersCount: existing.followersCount,
        postsCount: existing.postsCount,
        fromCache: true,
      }
    }
  }

  // 2. Try Supabase Edge Function if configured & signed in
  const supabase = getSupabaseClient()
  if (supabase) {
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      if (sessionData.session) {
        const { data, error } = await supabase.functions.invoke(
          'fetch-social-profile',
          {
            body: { url: parsed.profileUrl },
          },
        )
        if (!error && data && !data.error) {
          return data as FetchedSocialProfile
        }
      }
    } catch {
      // Fall through to client-side public API fallbacks
    }
  }

  // 3. Client-side CORS-friendly fallbacks
  if (parsed.platform === 'x') {
    const fx = await fetchViaFxTwitter(parsed.username, parsed.profileUrl)
    if (fx) return fx
  }

  const microlink = await fetchViaMicrolink(parsed)
  if (microlink) return microlink

  // 4. Graceful baseline fallback with unavatar.io
  return {
    platform: parsed.platform,
    profileUrl: parsed.profileUrl,
    username: parsed.username,
    displayName: parsed.username,
    bio: '',
    avatarUrl: `https://unavatar.io/${parsed.platform}/${parsed.username}`,
  }
}
