import { addDays, format, parseISO } from 'date-fns'
import type { ScheduleBlock } from '../types/domain'

export const STREAK_COMPLETION_THRESHOLD = 0.4

export interface DayStreakStatus {
  date: string
  shortLabel: string
  total: number
  completed: number
  qualified: boolean
  isToday: boolean
}

export interface StreakSummary {
  currentStreak: number
  bestStreak: number
  todayTotal: number
  todayCompleted: number
  todayPercent: number
  todayQualified: boolean
  /** Number of additional completions needed today to reach 40%. */
  neededFor40: number
  last7Days: DayStreakStatus[]
}

export function getLocalTodayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function isDayQualified(total: number, completed: number): boolean {
  if (total === 0) return true
  return completed / total >= STREAK_COMPLETION_THRESHOLD
}

/**
 * Computes daily task streak strictly by scheduled date (`block.date`).
 * Future tasks (`block.date > todayIso`) never count toward today's streak.
 * Days with no scheduled tasks count as complete (+1 streak) starting from the
 * earliest recorded schedule date (or today if no tasks exist yet).
 */
export function computeScheduleStreak(
  blocks: ScheduleBlock[],
  todayIso: string = getLocalTodayIso(),
): StreakSummary {
  const byDate = new Map<string, { total: number; completed: number }>()
  let firstDateIso = todayIso

  for (const block of blocks) {
    if (block.date > todayIso) continue
    if (block.date < firstDateIso) firstDateIso = block.date
    const entry = byDate.get(block.date) ?? { total: 0, completed: 0 }
    entry.total += 1
    if (block.completed) entry.completed += 1
    byDate.set(block.date, entry)
  }

  const todayStats = byDate.get(todayIso) ?? { total: 0, completed: 0 }
  const todayQualified = isDayQualified(todayStats.total, todayStats.completed)
  const todayPercent =
    todayStats.total > 0
      ? Math.round((todayStats.completed / todayStats.total) * 100)
      : 100

  const minNeededTotal =
    todayStats.total === 0
      ? 0
      : Math.ceil(todayStats.total * STREAK_COMPLETION_THRESHOLD)
  const neededFor40 = Math.max(0, minNeededTotal - todayStats.completed)

  // Count consecutive qualifying days ending yesterday, bounded by firstDateIso.
  const todayDate = parseISO(todayIso)
  let pastStreak = 0
  let cursor = addDays(todayDate, -1)

  for (let i = 0; i < 3650; i++) {
    const iso = format(cursor, 'yyyy-MM-dd')
    if (iso < firstDateIso) break
    const stats = byDate.get(iso) ?? { total: 0, completed: 0 }
    if (!isDayQualified(stats.total, stats.completed)) break
    pastStreak += 1
    cursor = addDays(cursor, -1)
  }

  const currentStreak = pastStreak + (todayQualified ? 1 : 0)

  // Compute best streak across all days from firstDateIso (capped at 3650d) -> todayIso.
  const earliestAllowedIso = format(addDays(todayDate, -3650), 'yyyy-MM-dd')
  const scanStartIso =
    firstDateIso > earliestAllowedIso ? firstDateIso : earliestAllowedIso

  let bestStreak = 0
  let run = 0
  let scanCursor = parseISO(scanStartIso)

  for (let i = 0; i <= 3650; i++) {
    const iso = format(scanCursor, 'yyyy-MM-dd')
    if (iso > todayIso) break
    const stats = byDate.get(iso) ?? { total: 0, completed: 0 }
    if (isDayQualified(stats.total, stats.completed)) {
      run += 1
      if (run > bestStreak) bestStreak = run
    } else {
      run = 0
    }
    scanCursor = addDays(scanCursor, 1)
  }

  // Build last 7 days strip (6 days ago -> today).
  const last7Days: DayStreakStatus[] = []
  for (let offset = -6; offset <= 0; offset++) {
    const d = addDays(todayDate, offset)
    const iso = format(d, 'yyyy-MM-dd')
    const stats = byDate.get(iso) ?? { total: 0, completed: 0 }
    last7Days.push({
      date: iso,
      shortLabel: format(d, 'EEEEE'),
      total: stats.total,
      completed: stats.completed,
      qualified:
        iso >= firstDateIso && isDayQualified(stats.total, stats.completed),
      isToday: offset === 0,
    })
  }

  return {
    currentStreak,
    bestStreak,
    todayTotal: todayStats.total,
    todayCompleted: todayStats.completed,
    todayPercent,
    todayQualified,
    neededFor40,
    last7Days,
  }
}
