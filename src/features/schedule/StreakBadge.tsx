import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, m } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { FlameIcon } from '../../components/icons/Icons'
import { db } from '../../db/dexie'
import { computeScheduleStreak, getLocalTodayIso } from '../../lib/streak'

export function StreakBadge() {
  const todayIso = getLocalTodayIso()
  const blocks = useLiveQuery(
    () => db.scheduleBlocks.where('date').belowOrEqual(todayIso).toArray(),
    [todayIso],
  )

  const summary = useMemo(() => {
    if (!blocks) return null
    return computeScheduleStreak(blocks, todayIso)
  }, [blocks, todayIso])

  const prevStreakRef = useRef<number | null>(null)
  const [bumpCount, setBumpCount] = useState(0)

  useEffect(() => {
    if (!summary) return
    if (prevStreakRef.current === null) {
      prevStreakRef.current = summary.currentStreak
      return
    }
    if (summary.currentStreak > prevStreakRef.current) {
      setBumpCount((c) => c + 1)
    }
    prevStreakRef.current = summary.currentStreak
  }, [summary])

  useEffect(() => {
    if (bumpCount === 0) return
    const timer = window.setTimeout(() => {
      setBumpCount(0)
    }, 1300)
    return () => window.clearTimeout(timer)
  }, [bumpCount])

  if (!summary) {
    return (
      <div className="h-[46px] rounded-[10px] border border-[#DADDD8] bg-[#EEF0F2]/60 animate-pulse" />
    )
  }

  const isCelebrating = bumpCount > 0
  const flameActive = summary.todayQualified || summary.currentStreak > 0

  return (
    <section
      aria-label="Daily task streak"
      className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-[10px] border border-[#DADDD8] bg-[#EEF0F2] surface-specular"
    >
      {/* Left: Flame + Streak Count + +1 Animation */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="relative flex items-center justify-center h-7 w-7 rounded-[6px] border border-[#DADDD8] bg-[#FAFAFF]">
          <m.div
            key={`flame-${bumpCount}`}
            initial={false}
            animate={
              isCelebrating
                ? {
                    scale: [1, 1.28, 0.96, 1.1, 1],
                    rotate: [0, -7, 7, -3, 0],
                  }
                : { scale: 1, rotate: 0 }
            }
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className={
              summary.todayQualified
                ? 'text-[#D97706]'
                : flameActive
                  ? 'text-[#1C1C1C]'
                  : 'text-[#575754]/60'
            }
          >
            <FlameIcon size={16} filled={summary.todayQualified} />
          </m.div>

          <AnimatePresence>
            {isCelebrating && (
              <m.span
                key={`plus-one-${bumpCount}`}
                initial={{ opacity: 0, y: 6, scale: 0.85 }}
                animate={{
                  opacity: [0, 1, 1, 0],
                  y: [6, -6, -12, -16],
                  scale: [0.85, 1.05, 1, 0.95],
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.15, ease: 'easeOut' }}
                className="pointer-events-none absolute -top-3 -right-2.5 px-1 py-0.2 rounded-[4px] bg-[#1C1C1C] text-[#FAFAFF] text-[10px] font-semibold tabular-nums leading-tight shadow-xs"
              >
                +1
              </m.span>
            )}
          </AnimatePresence>
        </div>

        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5">
            <AnimatePresence mode="popLayout" initial={false}>
              <m.span
                key={summary.currentStreak}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="text-sm font-semibold text-[#1C1C1C] tabular-nums"
              >
                {summary.currentStreak}d
              </m.span>
            </AnimatePresence>
            <span className="text-xs font-medium text-[#1C1C1C]">streak</span>
            {summary.bestStreak > 0 && (
              <span className="text-[11px] text-[#575754] tabular-nums">
                · Best {summary.bestStreak}d
              </span>
            )}
          </div>

          <p className="text-[11px] text-[#575754] tabular-nums truncate">
            {summary.todayTotal === 0
              ? 'Add at least 1 task today & complete 40% to keep streak'
              : summary.todayQualified
                ? `Today: ${summary.todayCompleted}/${summary.todayTotal} (${summary.todayPercent}%) · Goal met`
                : `Today: ${summary.todayCompleted}/${summary.todayTotal} (${summary.todayPercent}%) · Complete ${summary.neededFor40} more for 40%`}
          </p>
        </div>
      </div>

      {/* Right: 7-Day Hairline Ledger Strip */}
      <div
        className="flex items-center gap-1.5 shrink-0"
        aria-label="Last 7 days streak history"
      >
        {summary.last7Days.map((day) => {
          const tooltip = `${day.date}: ${day.completed}/${day.total} tasks`
          return (
            <div
              key={day.date}
              title={tooltip}
              className="flex flex-col items-center gap-1"
            >
              <span
                className={[
                  'h-2.5 w-2.5 rounded-[3px] border transition-colors duration-150',
                  day.qualified
                    ? day.isToday
                      ? 'bg-[#D97706] border-[#D97706]'
                      : 'bg-[#1C1C1C] border-[#1C1C1C]'
                    : day.isToday
                      ? 'bg-[#FAFAFF] border-[#1C1C1C] border-dashed'
                      : 'bg-[#FAFAFF] border-[#DADDD8]',
                ].join(' ')}
              />
              <span
                className={[
                  'text-[9px] leading-none tabular-nums',
                  day.isToday
                    ? 'font-semibold text-[#1C1C1C]'
                    : 'text-[#575754]',
                ].join(' ')}
              >
                {day.shortLabel}
              </span>
            </div>
          )
        })}
      </div>
    </section>
  )
}
