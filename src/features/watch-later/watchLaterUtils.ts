import { parseWatchLaterUrl } from '../../lib/watchLaterMeta'
import type { WatchLaterPlatform } from '../../types/domain'

export const DEFAULT_CATEGORIES = [
  'General',
  'Learning',
  'Coding',
  'Design',
  'Inspiration',
  'Entertainment',
]

export type WatchLaterFormatFilter = 'all' | 'videos' | 'shortform' | 'posts'

export const inputClass =
  'w-full h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100'

export const textareaClass =
  'w-full min-h-[84px] p-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100 resize-y leading-[1.5]'

export function isPortraitMedia(
  platform: WatchLaterPlatform,
  url: string,
): boolean {
  return (
    platform === 'instagram' ||
    platform === 'pinterest' ||
    /\/shorts\//i.test(url)
  )
}

export function getWatchLaterMediaKind(
  platform: WatchLaterPlatform,
  url: string,
): 'video' | 'short' | 'reel' | 'x_post' | 'pinterest_pin' {
  if (platform === 'instagram') return 'reel'
  if (platform === 'x') return 'x_post'
  if (platform === 'pinterest') return 'pinterest_pin'
  return /\/shorts\//i.test(url) ? 'short' : 'video'
}

export function getYouTubeEmbedUrl(url: string, autoplay = true): string | null {
  const parsed = parseWatchLaterUrl(url)
  if (!parsed || parsed.platform !== 'youtube' || !parsed.videoId) return null

  const params = new URLSearchParams({
    autoplay: autoplay ? '1' : '0',
    controls: '0',
    modestbranding: '1',
    iv_load_policy: '3',
    rel: '0',
    playsinline: '1',
    enablejsapi: '1',
  })
  if (typeof window !== 'undefined') {
    params.set('origin', window.location.origin)
  }
  return `https://www.youtube-nocookie.com/embed/${parsed.videoId}?${params.toString()}`
}

export function getInstagramEmbedUrl(url: string): string | null {
  const match = url.match(/instagram\.com\/(reel|reels|p|tv)\/([^/?#]+)/i)
  if (!match) return null
  const kind = match[1].toLowerCase() === 'reels' ? 'reel' : match[1].toLowerCase()
  const shortcode = match[2]
  return `https://www.instagram.com/${kind}/${shortcode}/embed/`
}
