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
      viewBox="0 0 120 140"
      className="w-24 h-28 overflow-visible select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wisdom-flame-outer" x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="45%" stopColor="#EA580C" />
          <stop offset="85%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>

        <linearGradient id="wisdom-flame-mid" x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor="#EA580C" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#FDE047" />
        </linearGradient>

        <linearGradient id="wisdom-flame-core" x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="70%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#FEFCE8" />
        </linearGradient>
      </defs>

      {/* Outer flame silhouette */}
      <m.g
        style={{ transformOrigin: '60px 124px' }}
        animate={{
          scaleY: [1, 1.045, 0.985, 1.03, 1],
          scaleX: [1, 0.975, 1.02, 0.99, 1],
          skewX: [0, -1.5, 1.8, -0.8, 0],
        }}
        transition={{
          duration: 1.5,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        <path
          d="M60 126 C35 126 22 108 22 86 C22 65 36 52 44 39 C47 34 48 28 47 22 C56 29 63 39 65 49 C70 39 71 25 65 13 C81 24 94 45 96 68 C97 76 98 81 98 86 C98 108 85 126 60 126 Z"
          fill="url(#wisdom-flame-outer)"
        />
      </m.g>

      {/* Mid flame tongue */}
      <m.g
        style={{ transformOrigin: '60px 122px' }}
        animate={{
          scaleY: [1, 0.96, 1.06, 0.98, 1],
          skewX: [0, 2, -1.8, 1, 0],
        }}
        transition={{
          duration: 1.15,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        <path
          d="M60 123 C43 123 34 110 34 93 C34 78 44 67 51 56 C55 50 57 42 56 35 C66 43 72 54 73 66 C76 60 77 53 75 46 C83 56 86 74 86 93 C86 110 77 123 60 123 Z"
          fill="url(#wisdom-flame-mid)"
        />
      </m.g>

      {/* Bright inner core */}
      <m.g
        style={{ transformOrigin: '60px 119px' }}
        animate={{
          scaleY: [1, 1.07, 0.95, 1.03, 1],
          scaleX: [1, 0.96, 1.04, 0.98, 1],
        }}
        transition={{
          duration: 0.95,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        <path
          d="M60 120 C50 120 45 111 45 100 C45 89 52 80 57 70 C59 66 60 62 60 58 C65 65 71 76 73 88 C75 94 75 97 75 100 C75 111 70 120 60 120 Z"
          fill="url(#wisdom-flame-core)"
        />
      </m.g>

      {/* Subtle rising embers */}
      <m.circle
        cx="46"
        cy="34"
        r="2"
        fill="#FBBF24"
        animate={{ y: [0, -16], opacity: [0, 0.9, 0] }}
        transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
      />
      <m.circle
        cx="76"
        cy="28"
        r="1.6"
        fill="#FDE047"
        animate={{ y: [0, -18], opacity: [0, 0.85, 0] }}
        transition={{
          duration: 1.6,
          delay: 0.45,
          repeat: Infinity,
          ease: 'easeOut',
        }}
      />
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

            <p className="mt-1 text-xs font-medium text-[#575754]">
              40% daily goal reached
            </p>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
