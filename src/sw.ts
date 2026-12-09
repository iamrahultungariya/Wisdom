/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core'
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

declare let self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>
}

const SW_VERSION =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'v0.8.1'

interface SwAuthState {
  supabaseUrl: string
  supabaseAnonKey: string
  accessToken: string
  refreshToken: string
  expiresAt?: number
  userId: string
}

interface SyncEvent extends ExtendableEvent {
  tag: string
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    void self.skipWaiting()
  } else if (event.data && event.data.type === 'GET_VERSION') {
    event.ports?.[0]?.postMessage({ version: SW_VERSION })
  }
})
clientsClaim()

const manifest = self.__WB_MANIFEST
precacheAndRoute(manifest)
cleanupOutdatedCaches()

const precachedIndexUrl = manifest
  .map((entry) => (typeof entry === 'string' ? entry : entry.url))
  .find((url) => url === '/index.html' || url === 'index.html')
if (precachedIndexUrl) {
  const navigationHandler = createHandlerBoundToURL(precachedIndexUrl)
  registerRoute(new NavigationRoute(navigationHandler))
}

const SW_META_DB = 'wisdom_sw_meta'
const SW_META_STORE = 'kv'
const APP_DB_NAME = 'wisdom_personal_os'

function openDb(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function getKv<T>(db: IDBDatabase, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SW_META_STORE, 'readonly')
    const req = tx.objectStore(SW_META_STORE).get(key)
    req.onsuccess = () => resolve(req.result as T | undefined)
    req.onerror = () => reject(req.error)
  })
}

function putKv(db: IDBDatabase, key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SW_META_STORE, 'readwrite')
    tx.objectStore(SW_META_STORE).put(value, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

function readAllStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    if (!db.objectStoreNames.contains(storeName)) {
      resolve([])
      return
    }
    const tx = db.transaction(storeName, 'readonly')
    const req = tx.objectStore(storeName).getAll()
    req.onsuccess = () => resolve((req.result as T[]) ?? [])
    req.onerror = () => reject(req.error)
  })
}

function deleteKeys(
  db: IDBDatabase,
  storeName: string,
  keys: string[],
): Promise<void> {
  if (keys.length === 0 || !db.objectStoreNames.contains(storeName)) {
    return Promise.resolve()
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    const store = tx.objectStore(storeName)
    for (const k of keys) store.delete(k)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

async function ensureFreshToken(
  metaDb: IDBDatabase,
  auth: SwAuthState,
): Promise<SwAuthState | null> {
  const nowSec = Math.floor(Date.now() / 1000)
  if (auth.expiresAt && auth.expiresAt - 60 > nowSec) {
    return auth
  }

  try {
    const res = await fetch(
      `${auth.supabaseUrl}/auth/v1/token?grant_type=refresh_token`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: auth.supabaseAnonKey,
        },
        body: JSON.stringify({ refresh_token: auth.refreshToken }),
      },
    )
    if (!res.ok) return null
    const json = (await res.json()) as {
      access_token?: string
      refresh_token?: string
      expires_in?: number
    }
    if (!json.access_token) return null

    const refreshed: SwAuthState = {
      ...auth,
      accessToken: json.access_token,
      refreshToken: json.refresh_token ?? auth.refreshToken,
      expiresAt: nowSec + (json.expires_in ?? 3600),
    }
    await putKv(metaDb, 'auth', refreshed)
    return refreshed
  } catch {
    return null
  }
}

async function pushTableRows(
  auth: SwAuthState,
  table: string,
  rows: Record<string, unknown>[],
): Promise<boolean> {
  if (rows.length === 0) return true
  const res = await fetch(
    `${auth.supabaseUrl}/rest/v1/${table}?on_conflict=id`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: auth.supabaseAnonKey,
        Authorization: `Bearer ${auth.accessToken}`,
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify(rows),
    },
  )
  return res.ok
}

async function runBackgroundSync(): Promise<void> {
  let metaDb: IDBDatabase | null = null
  let appDb: IDBDatabase | null = null

  try {
    metaDb = await openDb(SW_META_DB)
    const rawAuth = await getKv<SwAuthState>(metaDb, 'auth')
    if (!rawAuth || !rawAuth.userId || !rawAuth.supabaseUrl) return

    const auth = await ensureFreshToken(metaDb, rawAuth)
    if (!auth) return

    const lastSyncedAt =
      (await getKv<number>(metaDb, `lastSyncedAt:${auth.userId}`)) ?? 0
    const syncStartedAt = Date.now()

    appDb = await openDb(APP_DB_NAME)

    const [
      txLocal,
      scheduleLocal,
      plansLocal,
      socialLocal,
      postsLocal,
      youtubeLocal,
      wlPlaylistsLocal,
      wlItemsLocal,
      tombstones,
    ] = await Promise.all([
      readAllStore<Record<string, unknown>>(appDb, 'transactions'),
      readAllStore<Record<string, unknown>>(appDb, 'scheduleBlocks'),
      readAllStore<Record<string, unknown>>(appDb, 'calendarPlans'),
      readAllStore<Record<string, unknown>>(appDb, 'socialAccounts'),
      readAllStore<Record<string, unknown>>(appDb, 'posts'),
      readAllStore<Record<string, unknown>>(appDb, 'youtubeScripts'),
      readAllStore<Record<string, unknown>>(appDb, 'watchLaterPlaylists'),
      readAllStore<Record<string, unknown>>(appDb, 'watchLaterItems'),
      readAllStore<{ key: string; table: string; id: string }>(
        appDb,
        'deletedRecords',
      ),
    ])

    const isDirty = (r: Record<string, unknown>) =>
      lastSyncedAt === 0 ||
      Number(r.updatedAt ?? r.createdAt ?? 0) > lastSyncedAt

    const uid = auth.userId

    const results = await Promise.all([
      pushTableRows(
        auth,
        'transactions',
        txLocal.filter(isDirty).map((item) => ({
          id: item.id,
          user_id: uid,
          type: item.type,
          amount_in_paise: item.amountInPaise,
          account: item.account,
          note: item.note,
          category: item.category,
          date: item.date,
          linked_plan_id: item.linkedPlanId ?? null,
          created_at: item.createdAt,
          updated_at: item.updatedAt ?? item.createdAt,
          deleted_at: null,
        })),
      ),
      pushTableRows(
        auth,
        'schedule_blocks',
        scheduleLocal.filter(isDirty).map((item) => ({
          id: item.id,
          user_id: uid,
          title: item.title,
          date: item.date,
          start_time: item.startTime,
          duration_minutes: item.durationMinutes ?? null,
          completed: item.completed,
          notes: item.notes ?? null,
          reminder_at: item.reminderAt ?? null,
          reminder_minutes_before: item.reminderMinutesBefore ?? null,
          reminder_sent: item.reminderSent ?? false,
          created_at: item.createdAt,
          updated_at: item.updatedAt ?? item.createdAt,
          deleted_at: null,
        })),
      ),
      pushTableRows(
        auth,
        'calendar_plans',
        plansLocal.filter(isDirty).map((item) => ({
          id: item.id,
          user_id: uid,
          title: item.title,
          date: item.date,
          kind: item.kind,
          expected_amount_in_paise: item.expectedAmountInPaise ?? null,
          expected_type: item.expectedType ?? null,
          completed: item.completed,
          notes: item.notes ?? null,
          reminder_at: item.reminderAt ?? null,
          reminder_minutes_before: item.reminderMinutesBefore ?? null,
          reminder_sent: item.reminderSent ?? false,
          created_at: item.createdAt,
          updated_at: item.updatedAt ?? item.createdAt,
          deleted_at: null,
        })),
      ),
      pushTableRows(
        auth,
        'social_accounts',
        socialLocal.filter(isDirty).map((item) => ({
          id: item.id,
          user_id: uid,
          platform: item.platform,
          profile_url: item.profileUrl,
          username: item.username,
          display_name: item.displayName,
          bio: item.bio,
          avatar_url: item.avatarUrl ?? null,
          banner_url: item.bannerUrl ?? null,
          followers_count: item.followersCount ?? null,
          posts_count: item.postsCount ?? null,
          fetched_at: item.fetchedAt,
          created_at: item.createdAt,
          updated_at: item.updatedAt,
          deleted_at: null,
        })),
      ),
      pushTableRows(
        auth,
        'posts',
        postsLocal.filter(isDirty).map((item) => ({
          id: item.id,
          user_id: uid,
          title: item.title,
          content: item.content,
          status: item.status,
          platform: item.platform,
          scheduled_date: item.scheduledDate ?? null,
          social_account_id: item.socialAccountId ?? null,
          created_at: item.createdAt,
          updated_at: item.updatedAt,
          deleted_at: null,
        })),
      ),
      pushTableRows(
        auth,
        'youtube_scripts',
        youtubeLocal.filter(isDirty).map((item) => ({
          id: item.id,
          user_id: uid,
          title: item.title,
          description: item.description,
          script: item.script,
          timestamps: item.timestamps,
          status: item.status,
          scheduled_date: item.scheduledDate ?? null,
          social_account_id: item.socialAccountId ?? null,
          created_at: item.createdAt,
          updated_at: item.updatedAt,
          deleted_at: null,
        })),
      ),
      pushTableRows(
        auth,
        'watch_later_playlists',
        wlPlaylistsLocal.filter(isDirty).map((item) => ({
          id: item.id,
          user_id: uid,
          name: item.name,
          category: item.category,
          created_at: item.createdAt,
          updated_at: item.updatedAt,
          deleted_at: null,
        })),
      ),
      pushTableRows(
        auth,
        'watch_later_items',
        wlItemsLocal.filter(isDirty).map((item) => ({
          id: item.id,
          user_id: uid,
          url: item.url,
          platform: item.platform,
          title: item.title,
          thumbnail_url: item.thumbnailUrl ?? null,
          duration: item.duration ?? null,
          category: item.category,
          playlist_id: item.playlistId ?? null,
          note: item.note ?? null,
          watched: item.watched,
          created_at: item.createdAt,
          updated_at: item.updatedAt,
          deleted_at: null,
        })),
      ),
    ])

    if (results.some((ok) => !ok)) {
      throw new Error('Background sync upsert failed')
    }

    if (tombstones.length > 0) {
      const byTable = new Map<string, string[]>()
      for (const t of tombstones) {
        const list = byTable.get(t.table) ?? []
        list.push(t.id)
        byTable.set(t.table, list)
      }

      const now = Date.now()
      for (const [table, ids] of byTable.entries()) {
        const res = await fetch(
          `${auth.supabaseUrl}/rest/v1/${table}?user_id=eq.${uid}&id=in.(${ids.map((id) => `"${id}"`).join(',')})`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              apikey: auth.supabaseAnonKey,
              Authorization: `Bearer ${auth.accessToken}`,
            },
            body: JSON.stringify({ deleted_at: now, updated_at: now }),
          },
        )
        if (!res.ok) {
          throw new Error(`Background delete sync failed for ${table}`)
        }
      }

      await deleteKeys(
        appDb,
        'deletedRecords',
        tombstones.map((t) => t.key),
      )
    }

    await putKv(metaDb, `lastSyncedAt:${uid}`, syncStartedAt)
  } finally {
    metaDb?.close()
    appDb?.close()
  }
}

self.addEventListener('sync', (event) => {
  const syncEvent = event as SyncEvent
  if (syncEvent.tag === 'sync-wisdom') {
    syncEvent.waitUntil(runBackgroundSync())
  }
})

self.addEventListener('push', (event) => {
  const pushEvent = event
  let payload: {
    title?: string
    body?: string
    url?: string
    tag?: string
  } = {}

  if (pushEvent.data) {
    try {
      payload = pushEvent.data.json() as typeof payload
    } catch {
      payload = { body: pushEvent.data.text() }
    }
  }

  const title = payload.title ?? 'Wisdom Reminder'
  const body = payload.body ?? 'You have an upcoming scheduled task.'
  const url = payload.url ?? '/?module=schedule'

  pushEvent.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: payload.tag ?? 'wisdom-reminder',
      data: { url },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl =
    (event.notification.data as { url?: string } | undefined)?.url ??
    '/?module=schedule'

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            void client.focus()
            if ('navigate' in client) {
              return (client as WindowClient).navigate(targetUrl)
            }
            return client
          }
        }
        return self.clients.openWindow(targetUrl)
      }),
  )
})
