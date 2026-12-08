import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, m } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { db } from '../../db/dexie'
import { computeScheduleStreak, getLocalTodayIso } from '../../lib/streak'

interface CelebrationState {
  id: number
  oldStreak: number
  newStreak: number
  showNew: boolean
}

function RealisticFlameSvg() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="w-24 h-24 overflow-visible select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wisdom-flame-outer" x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor="#EA580C" />
          <stop offset="55%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>

        <linearGradient id="wisdom-flame-inner" x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="55%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#FEF9C3" />
        </linearGradient>
      </defs>

      {/* Outer classic teardrop flame */}
      <m.g
        style={{ transformOrigin: '32px 58px' }}
        animate={{
          scaleY: [1, 1.04, 0.98, 1.02, 1],
          scaleX: [1, 0.98, 1.02, 0.99, 1],
        }}
        transition={{
          duration: 1.6,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        <path
          d="M32 6C32 6 48 19.5 48 37.5C48 49.5 40.8 58 32 58C23.2 58 16 49.5 16 37.5C16 31.2 18.5 25.4 21.8 21C21.8 21 21.5 26.8 24.5 28.5C24.5 28.5 24 15.5 32 6Z"
          fill="url(#wisdom-flame-outer)"
        />
      </m.g>

      {/* Inner bright core */}
      <m.g
        style={{ transformOrigin: '32px 56px' }}
        animate={{
          scaleY: [1, 0.96, 1.05, 0.99, 1],
          scaleX: [1, 1.03, 0.97, 1.01, 1],
        }}
        transition={{
          duration: 1.2,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        <path
          d="M32.5 25C32.5 25 41 33 41 43.5C41 51 37 56 32 56C27 56 23 51 23 43.5C23 39.2 24.8 35.5 27 33C27 33 26.8 36.8 29 38C29 38 28.8 30.5 32.5 25Z"
          fill="url(#wisdom-flame-inner)"
        />
      </m.g>
    </svg>
  )
}

export function StreakCelebrationOverlay() {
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
  const [celebration, setCelebration] = useState<CelebrationState | null>(null)

  useEffect(() => {
    if (!summary) return
    if (prevStreakRef.current === null) {
      prevStreakRef.current = summary.currentStreak
      return
    }
    if (summary.currentStreak > prevStreakRef.current) {
      const oldStreak = prevStreakRef.current
      const newStreak = summary.currentStreak
      setCelebration({
        id: Date.now(),
        oldStreak,
        newStreak,
        showNew: false,
      })
    }
    prevStreakRef.current = summary.currentStreak
  }, [summary])

  useEffect(() => {
    if (!celebration) return
    const swapTimer = window.setTimeout(() => {
      setCelebration((prev) => (prev ? { ...prev, showNew: true } : null))
    }, 650)
    const closeTimer = window.setTimeout(() => {
      setCelebration(null)
    }, 2600)
    return () => {
      window.clearTimeout(swapTimer)
      window.clearTimeout(closeTimer)
    }
  }, [celebration?.id])

  return (
    <AnimatePresence>
      {celebration && (
        <m.div
          key={celebration.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1C1C]/20 backdrop-blur-[2px] px-4"
          onClick={() => setCelebration(null)}
          role="status"
          aria-live="polite"
        >
          <m.div
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -8 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex flex-col items-center justify-center px-10 py-8 rounded-[16px] border border-[#DADDD8] bg-[#FAFAFF] shadow-lg"
          >
            {/* Flame + little yellow glow behind */}
            <div className="relative flex items-center justify-center">
              <m.div
                aria-hidden="true"
                animate={{
                  scale: [0.92, 1.08, 0.96, 1.04, 1],
                  opacity: [0.65, 0.95, 0.75, 0.9, 0.8],
                }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute h-28 w-28 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(250, 204, 21, 0.38) 0%, rgba(245, 158, 11, 0.14) 50%, rgba(250, 204, 21, 0) 74%)',
                }}
              />
              <div className="relative z-10">
                <RealisticFlameSvg />
              </div>
            </div>

            {/* Old streak fades out -> New streak fades in */}
            <div className="mt-2 h-11 flex items-center justify-center">
              <AnimatePresence mode="wait">
                {!celebration.showNew ? (
                  <m.div
                    key="old-streak"
                    initial={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.28, ease: 'easeIn' }}
                    className="text-3xl font-semibold tracking-[-0.03em] text-[#575754] tabular-nums"
                  >
                    {celebration.oldStreak}d
                  </m.div>
                ) : (
                  <m.div
                    key="new-streak"
                    initial={{ opacity: 0, y: 10, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    className="flex items-baseline gap-1.5"
                  >
                    <span className="text-4xl font-semibold tracking-[-0.03em] text-[#1C1C1C] tabular-nums">
                      {celebration.newStreak}d
                    </span>
                    <span className="text-xs font-medium text-[#D97706]">
                      streak
                    </span>
                  </m.div>
                )}
              </AnimatePresence>
            </div>

          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
