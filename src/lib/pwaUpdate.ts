import { toast } from 'sonner'
import { registerSW } from 'virtual:pwa-register'

const UPDATE_CHECK_COOLDOWN_MS = 30_000
const PERIODIC_CHECK_INTERVAL_MS = 3 * 60 * 1000
const UPDATE_TOAST_ID = 'wisdom-pwa-update'

export function initPwaUpdates(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return
  }

  let lastCheckAt = Date.now()
  let checking = false

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      toast('New update available', {
        id: UPDATE_TOAST_ID,
        description: 'A newer version of Wisdom is ready.',
        duration: Infinity,
        action: {
          label: 'Refresh',
          onClick: () => {
            void updateSW(true)
          },
        },
      })
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return

      const checkForUpdate = async (force = false) => {
        if (checking || !navigator.onLine || registration.installing) return
        const now = Date.now()
        if (!force && now - lastCheckAt < UPDATE_CHECK_COOLDOWN_MS) return

        checking = true
        lastCheckAt = now
        try {
          await registration.update()
        } catch {
          // Ignore transient network errors during background update checks.
        } finally {
          checking = false
        }
      }

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          void checkForUpdate()
        }
      })

      window.addEventListener('focus', () => {
        void checkForUpdate()
      })

      window.addEventListener('online', () => {
        void checkForUpdate(true)
      })

      window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void checkForUpdate()
        }
      }, PERIODIC_CHECK_INTERVAL_MS)
    },
  })
}
