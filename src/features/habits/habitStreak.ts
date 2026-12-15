import { format, parseISO, startOfWeek, subDays } from 'date-fns'
import type { Habit, HabitLog, HabitTimeOfDay } from '../../types/domain'

export const WEEKLY_SKIP_BUDGET = 2

export function computeHabitStreak(logs: HabitLog[], todayIso: string): number {
  const byDate = new Map<string, HabitLog>()
  for (const log of logs) {
    byDate.set(log.date, log)
  }

  let cursor = parseISO(todayIso)
  const todayLog = byDate.get(todayIso)
  if (!todayLog) {
    cursor = subDays(cursor, 1)
  }

  let streak = 0
  while (true) {
    const iso = format(cursor, 'yyyy-MM-dd')
    const log = byDate.get(iso)
    if (!log) break
    streak += 1
    cursor = subDays(cursor, 1)
  }
  return streak
}

export function countWeeklySkips(logs: HabitLog[], todayIso: string): number {
  const weekStart = startOfWeek(parseISO(todayIso), { weekStartsOn: 1 })
  const weekStartIso = format(weekStart, 'yyyy-MM-dd')
  return logs.filter(
    (l) => l.level === 'skip' && l.date >= weekStartIso && l.date <= todayIso,
  ).length
}

export function getHabitStats(logs: HabitLog[], todayIso: string) {
  const fullCount = logs.filter((l) => l.level === 'full').length
  const liteCount = logs.filter((l) => l.level === 'lite').length
  const skipCount = logs.filter((l) => l.level === 'skip').length
  const streak = computeHabitStreak(logs, todayIso)
  return { fullCount, liteCount, skipCount, streak }
}

const BUCKET_LABELS: Record<HabitTimeOfDay, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  anytime: 'Anytime',
}

export function getTimeOfDayFrictionInsight(
  habits: Habit[],
  logs: HabitLog[],
  todayIso: string,
): string | null {
  const active = habits.filter((h) => !h.archived)
  if (active.length === 0) return null

  const cutoffIso = format(subDays(parseISO(todayIso), 13), 'yyyy-MM-dd')
  const recentLogs = logs.filter(
    (l) => l.date >= cutoffIso && l.date <= todayIso && l.level !== 'skip',
  )

  let worstBucket: HabitTimeOfDay | null = null
  let worstRate = 1

  const buckets: HabitTimeOfDay[] = ['morning', 'afternoon', 'evening']
  for (const bucket of buckets) {
    const bucketHabits = active.filter((h) => h.timeOfDay === bucket)
    if (bucketHabits.length === 0) continue

    const habitIds = new Set(bucketHabits.map((h) => h.id))
    const done = recentLogs.filter((l) => habitIds.has(l.habitId)).length
    const possible = bucketHabits.length * 14
    const rate = possible > 0 ? done / possible : 1

    if (rate < 0.45 && rate < worstRate) {
      worstRate = rate
      worstBucket = bucket
    }
  }

  if (!worstBucket) return null
  const pct = Math.round(worstRate * 100)
  return `${BUCKET_LABELS[worstBucket]} habits are at ${pct}% over the last 14 days. Try using Lite targets or shifting one earlier.`
}
