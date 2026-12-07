import type { WatchLaterPlatform } from '../../types/domain'

export const DEFAULT_CATEGORIES = [
  'General',
  'Learning',
  'Coding',
  'Design',
  'Inspiration',
  'Entertainment',
]

export const inputClass =
  'w-full h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100'

export const textareaClass =
  'w-full min-h-[84px] p-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100 resize-y leading-[1.5]'

export function isPortraitMedia(
  platform: WatchLaterPlatform,
  url: string,
): boolean {
  return platform === 'instagram' || /\/shorts\//i.test(url)
}
