export interface SwAuthState {
  supabaseUrl: string
  supabaseAnonKey: string
  accessToken: string
  refreshToken: string
  expiresAt?: number
  userId: string
}

const SW_META_DB = 'wisdom_sw_meta'
const SW_META_STORE = 'kv'

function openSwMetaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SW_META_DB, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(SW_META_STORE)) {
        db.createObjectStore(SW_META_STORE)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function putMetaValue(key: string, value: unknown): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  try {
    const db = await openSwMetaDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SW_META_STORE, 'readwrite')
      tx.objectStore(SW_META_STORE).put(value, key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    // Non-fatal in private browsing
  }
}

async function deleteMetaValue(key: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  try {
    const db = await openSwMetaDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SW_META_STORE, 'readwrite')
      tx.objectStore(SW_META_STORE).delete(key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    // Non-fatal
  }
}

export async function mirrorAuthForSw(auth: SwAuthState | null): Promise<void> {
  if (!auth) {
    await deleteMetaValue('auth')
    return
  }
  await putMetaValue('auth', auth)
}

export async function mirrorLastSyncedAtForSw(
  userId: string,
  ts: number,
): Promise<void> {
  await putMetaValue(`lastSyncedAt:${userId}`, ts)
}

export async function registerBackgroundSync(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return
  }
  try {
    const registration = (await navigator.serviceWorker.ready) as
      | (ServiceWorkerRegistration & {
          sync?: { register: (tag: string) => Promise<void> }
        })
      | undefined
    await registration?.sync?.register('sync-wisdom')
  } catch {
    // Background Sync API not supported (e.g. iOS Safari) — online/focus sync handles fallback
  }
}
