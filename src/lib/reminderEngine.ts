import { toast } from 'sonner'
import { db } from '../db/dexie'
import { useAppStore } from '../store/useAppStore'
import type { ScheduleBlock } from '../types/domain'

const FIRED_STORAGE_KEY = 'wisdom:fired-reminders'
const SWEEP_INTERVAL_MS = 30_000
const MAX_TIMEOUT_MS = 24 * 60 * 60 * 1000
const OVERDUE_WINDOW_MS = 12 * 60 * 60 * 1000
const STALE_CUTOFF_MS = 24 * 60 * 60 * 1000

const inMemoryFired = new Map<string, number>()
let nextTimerId: number | null = null
let intervalId: number | null = null
let sweepInFlight = false
let sweepRequestedAgain = false

function readFiredStore(): Record<string, number> {
  try {
    const raw = localStorage.getItem(FIRED_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return {}
    return parsed as Record<string, number>
  } catch {
    return {}
  }
}

function writeFiredStore(map: Record<string, number>): void {
  try {
    const cutoff = Date.now() - 48 * 60 * 60 * 1000
    const pruned: Record<string, number> = {}
    for (const [k, ts] of Object.entries(map)) {
      if (typeof ts === 'number' && ts >= cutoff) {
        pruned[k] = ts
      }
    }
    localStorage.setItem(FIRED_STORAGE_KEY, JSON.stringify(pruned))
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function makeFiredKey(block: ScheduleBlock): string {
  return `${block.id}:${block.reminderAt ?? 0}`
}

function hasAlreadyFired(block: ScheduleBlock): boolean {
  const key = makeFiredKey(block)
  if (inMemoryFired.has(key)) return true
  const store = readFiredStore()
  if (key in store) {
    inMemoryFired.set(key, store[key])
    return true
  }
  return false
}

function markFiredLocally(block: ScheduleBlock): void {
  const key = makeFiredKey(block)
  const now = Date.now()
  inMemoryFired.set(key, now)
  const store = readFiredStore()
  store[key] = now
  writeFiredStore(store)
}

async function getReadySwWithTimeout(
  timeoutMs = 1500,
): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null
  }
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) =>
        window.setTimeout(() => resolve(null), timeoutMs),
      ),
    ])
  } catch {
    return null
  }
}

function buildReminderBody(block: ScheduleBlock, nowMs: number): string {
  const startMs = new Date(`${block.date}T${block.startTime}:00`).getTime()
  if (Number.isFinite(startMs) && nowMs - startMs > 60_000) {
    return `Overdue · Scheduled at ${block.startTime}`
  }
  if (block.reminderMinutesBefore && block.reminderMinutesBefore > 0) {
    return `Starts in ${block.reminderMinutesBefore} min (${block.startTime})`
  }
  return `Starting now (${block.startTime})`
}

async function deliverNotification(
  block: ScheduleBlock,
  body: string,
): Promise<void> {
  const tag = `wisdom-reminder-${block.id}`
  const url = '/?module=schedule'

  // 1. Always show an interactive in-app toast when the app is open
  toast(block.title, {
    id: tag,
    description: body,
    duration: 10_000,
    action: {
      label: 'Mark Done',
      onClick: () => {
        void db.scheduleBlocks.update(block.id, {
          completed: true,
          updatedAt: Date.now(),
        })
      },
    },
    cancel: {
      label: 'View',
      onClick: () => {
        const state = useAppStore.getState()
        state.setSelectedDate(block.date)
        state.setActiveModule('schedule')
      },
    },
  })

  // 2. Also fire native OS notification if permission is granted
  if (typeof window === 'undefined' || !('Notification' in window)) return
  if (Notification.permission !== 'granted') return

  const reg = await getReadySwWithTimeout(1500)
  if (reg) {
    try {
      await reg.showNotification(block.title, {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag,
        data: { url },
      })
      return
    } catch {
      // Fall through to window.Notification
    }
  }

  try {
    const n = new Notification(block.title, {
      body,
      icon: '/pwa-192x192.png',
      tag,
    })
    n.onclick = () => {
      window.focus()
      const state = useAppStore.getState()
      state.setSelectedDate(block.date)
      state.setActiveModule('schedule')
      n.close()
    }
  } catch {
    // Some mobile browsers disallow window.Notification constructor; toast already shown
  }
}

function scheduleNextTimer(nextReminderAt: number | null): void {
  if (nextTimerId !== null) {
    window.clearTimeout(nextTimerId)
    nextTimerId = null
  }
  if (nextReminderAt === null) return

  const delay = Math.min(
    MAX_TIMEOUT_MS,
    Math.max(500, nextReminderAt - Date.now() + 150),
  )
  nextTimerId = window.setTimeout(() => {
    nextTimerId = null
    void runReminderSweep()
  }, delay)
}

export async function runReminderSweep(): Promise<void> {
  if (sweepInFlight) {
    sweepRequestedAgain = true
    return
  }
  sweepInFlight = true

  try {
    const blocks = await db.scheduleBlocks.toArray()
    const nowMs = Date.now()
    let earliestUpcoming: number | null = null

    for (const block of blocks) {
      if (block.completed || block.reminderSent) continue
      if (block.reminderAt == null || !Number.isFinite(block.reminderAt)) continue

      const ageMs = nowMs - block.reminderAt
      if (ageMs >= 0) {
        if (hasAlreadyFired(block)) {
          // Ensure DB reflects sent state even if another tab fired it
          await db.scheduleBlocks.update(block.id, {
            reminderSent: true,
            updatedAt: nowMs,
          })
          continue
        }

        if (ageMs > STALE_CUTOFF_MS) {
          // Too old (>24h): mark sent silently so stale reminders don't spam
          markFiredLocally(block)
          await db.scheduleBlocks.update(block.id, {
            reminderSent: true,
            updatedAt: nowMs,
          })
          continue
        }

        if (ageMs <= OVERDUE_WINDOW_MS) {
          markFiredLocally(block)
          await db.scheduleBlocks.update(block.id, {
            reminderSent: true,
            updatedAt: nowMs,
          })
          const body = buildReminderBody(block, nowMs)
          await deliverNotification(block, body)
        }
      } else {
        if (earliestUpcoming === null || block.reminderAt < earliestUpcoming) {
          earliestUpcoming = block.reminderAt
        }
      }
    }

    scheduleNextTimer(earliestUpcoming)
  } catch {
    // Keep engine resilient; next interval/focus sweep will recover
  } finally {
    sweepInFlight = false
    if (sweepRequestedAgain) {
      sweepRequestedAgain = false
      void runReminderSweep()
    }
  }
}

export function triggerReminderSweep(): void {
  void runReminderSweep()
}

export function startReminderEngine(): () => void {
  void runReminderSweep()

  intervalId = window.setInterval(() => {
    void runReminderSweep()
  }, SWEEP_INTERVAL_MS)

  const onVisibleOrFocus = () => {
    if (document.visibilityState === 'visible') {
      void runReminderSweep()
    }
  }
  const onFocus = () => {
    void runReminderSweep()
  }
  const onOnline = () => {
    void runReminderSweep()
  }

  document.addEventListener('visibilitychange', onVisibleOrFocus)
  window.addEventListener('focus', onFocus)
  window.addEventListener('online', onOnline)

  return () => {
    if (nextTimerId !== null) {
      window.clearTimeout(nextTimerId)
      nextTimerId = null
    }
    if (intervalId !== null) {
      window.clearInterval(intervalId)
      intervalId = null
    }
    document.removeEventListener('visibilitychange', onVisibleOrFocus)
    window.removeEventListener('focus', onFocus)
    window.removeEventListener('online', onOnline)
  }
}
