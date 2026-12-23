import { format, parseISO, subDays } from 'date-fns'
import type { HabitTimeOfDay } from '../../types/domain'
import type { HabitIllustrationId } from './HabitIllustration'

export const inputClass =
  'w-full h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100'

export const TIME_BUCKETS: Array<{
  id: HabitTimeOfDay
  label: string
  defaultTime: string
}> = [
  { id: 'morning', label: 'Morning', defaultTime: '07:30' },
  { id: 'afternoon', label: 'Afternoon', defaultTime: '14:00' },
  { id: 'evening', label: 'Evening', defaultTime: '19:30' },
  { id: 'anytime', label: 'Anytime', defaultTime: '11:00' },
]

export const TIME_OF_DAY_OPTIONS = TIME_BUCKETS.map((b) => ({
  value: b.id,
  label: b.label,
}))

export const STARTER_HABITS: Array<{
  title: string
  fullTarget: string
  liteTarget: string
  timeOfDay: HabitTimeOfDay
  illustration: HabitIllustrationId
}> = [
  { title: 'Morning Plank', fullTarget: '3 min plank', liteTarget: '45 sec plank', timeOfDay: 'morning', illustration: 'plank' },
  { title: 'Running', fullTarget: '20 min run', liteTarget: '5 min brisk walk', timeOfDay: 'morning', illustration: 'running' },
  { title: 'Pushups', fullTarget: '50 pushups', liteTarget: '10 pushups', timeOfDay: 'morning', illustration: 'pushups' },
  { title: 'Reading', fullTarget: '20 pages', liteTarget: '2 pages', timeOfDay: 'evening', illustration: 'reading' },
]

export function getTodayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${month}-${d}`
}

export function buildLast7Days(anchorIso: string): string[] {
  const anchor = parseISO(anchorIso)
  const days: string[] = []
  for (let i = 6; i >= 0; i -= 1) {
    days.push(format(subDays(anchor, i), 'yyyy-MM-dd'))
  }
  return days
}

export function computeEndTime(startTime: string, durationMinutes: number): string {
  const [hStr, mStr] = startTime.split(':')
  const total = Number(hStr) * 60 + Number(mStr) + durationMinutes
  const clamped = ((total % 1440) + 1440) % 1440
  const endH = String(Math.floor(clamped / 60)).padStart(2, '0')
  const endM = String(clamped % 60).padStart(2, '0')
  return `${endH}:${endM}`
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`
  const h = Math.floor(minutes / 60)
  const rem = minutes % 60
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`
}

export function formatDisplayDate(isoDate: string): string {
  try {
    return format(parseISO(isoDate), 'EEEE, dd MMM yyyy')
  } catch {
    return isoDate
  }
}
