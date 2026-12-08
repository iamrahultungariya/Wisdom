import { toast } from 'sonner'
import { registerSW } from 'virtual:pwa-register'
import { APP_VERSION } from './version'

const UPDATE_CHECK_COOLDOWN_MS = 30_000
const PERIODIC_CHECK_INTERVAL_MS = 3 * 60 * 1000
const VERSION_QUERY_TIMEOUT_MS = 400
const UPDATE_TOAST_ID = 'wisdom-pwa-update'

function queryWorkerVersion(worker: ServiceWorker): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const channel = new MessageChannel()
      const timer = window.setTimeout(() => {
        channel.port1.onmessage = null
        resolve(null)
      }, VERSION_QUERY_TIMEOUT_MS)

      channel.port1.onmessage = (event: MessageEvent<{ version?: string }>) => {
        window.clearTimeout(timer)
        resolve(
          typeof event.data?.version === 'string' ? event.data.version : null,
        )
      }

      worker.postMessage({ type: 'GET_VERSION' }, [channel.port2])
    } catch {
      resolve(null)
    }
  })
}

export function initPwaUpdates(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return
  }

  let lastCheckAt = Date.now()
  let checking = false
  let controllerChanged = false
  let swRegistration: ServiceWorkerRegistration | undefined

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    controllerChanged = true
    toast.dismiss(UPDATE_TOAST_ID)
  })

  const showUpdateToast = async (reg: ServiceWorkerRegistration) => {
    const waiting = reg.waiting
    if (
      controllerChanged ||
      reg.installing ||
      !waiting ||
      waiting.state !== 'installed'
    ) {
      return
    }

    const nextVersion = await queryWorkerVersion(waiting)

    if (
      controllerChanged ||
      reg.installing ||
      reg.waiting !== waiting ||
      waiting.state !== 'installed'
    ) {
      return
    }

    if (nextVersion && nextVersion === APP_VERSION) {
      return
    }

    const versionLabel = nextVersion ?? APP_VERSION
    toast(`New update available · ${versionLabel}`, {
      id: UPDATE_TOAST_ID,
      description: `Wisdom ${versionLabel} is ready. Refresh once to load the latest changes.`,
      duration: Infinity,
      action: {
        label: 'Refresh',
        onClick: () => {
          void updateSW(true)
        },
      },
    })
  }

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      if (swRegistration) {
        void showUpdateToast(swRegistration)
        return
      }
      void navigator.serviceWorker.getRegistration().then((reg) => {
        if (reg) {
          swRegistration = reg
          void showUpdateToast(reg)
        }
      })
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return
      swRegistration = registration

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
