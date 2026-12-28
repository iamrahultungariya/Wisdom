import Dexie from 'dexie'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { db, type SyncTableName } from './dexie'
import { getSupabaseClient } from '../lib/supabase'
import {
  mirrorLastSyncedAtForSw,
  registerBackgroundSync,
} from '../lib/swAuthBridge'
import type {
  MoneyCategoryRecord,
  MoneyTransaction,
  PostItem,
  SocialAccount,
  WatchLaterItem,
  WatchLaterPlaylist,
} from '../types/domain'

export type SyncStatus =
  | { state: 'local_only' }
  | { state: 'signed_out' }
  | { state: 'offline' }
  | { state: 'syncing' }
  | { state: 'synced'; lastSyncedAt: number }
  | { state: 'error'; message: string }

type SyncListener = (status: SyncStatus) => void

const listeners = new Set<SyncListener>()
let currentStatus: SyncStatus = { state: 'local_only' }
let remoteApplyDepth = 0
let hooksAttached = false
let syncInFlight: Promise<SyncStatus> | null = null
let debounceTimer: ReturnType<typeof setTimeout> | null = null
let realtimeChannel: RealtimeChannel | null = null
let activeRealtimeUserId: string | null = null
const pendingTombstoneWrites = new Set<Promise<unknown>>()

const CLOCK_SKEW_OVERLAP_MS = 5 * 60 * 1000
const LAST_SYNC_KEY_PREFIX = 'wisdom-last-sync-'
const LAST_USER_KEY = 'wisdom-last-sync-user'

function emitStatus(next: SyncStatus) {
  currentStatus = next
  for (const listener of listeners) {
    listener(next)
  }
}

export function getSyncStatus(): SyncStatus {
  return currentStatus
}

export function subscribeSyncStatus(listener: SyncListener): () => void {
  listeners.add(listener)
  listener(currentStatus)
  return () => {
    listeners.delete(listener)
  }
}

function getLastSyncedAt(userId: string): number {
  const raw = localStorage.getItem(`${LAST_SYNC_KEY_PREFIX}${userId}`)
  const parsed = raw ? Number(raw) : 0
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

function setLastSyncedAt(userId: string, ts: number) {
  localStorage.setItem(`${LAST_SYNC_KEY_PREFIX}${userId}`, String(ts))
  void mirrorLastSyncedAtForSw(userId, ts)
}

function mapRemoteTransaction(r: Record<string, unknown>): MoneyTransaction {
  return {
    id: String(r.id),
    type: r.type as MoneyTransaction['type'],
    amountInPaise: Number(r.amount_in_paise),
    account: r.account as MoneyTransaction['account'],
    note: String(r.note),
    category: String(r.category),
    date: String(r.date),
    linkedPlanId: r.linked_plan_id ? String(r.linked_plan_id) : undefined,
    createdAt: Number(r.created_at),
    updatedAt: r.updated_at ? Number(r.updated_at) : Number(r.created_at),
  }
}

function mapRemoteMoneyCategory(r: Record<string, unknown>): MoneyCategoryRecord {
  return {
    id: String(r.id),
    name: String(r.name),
    icon: String(r.icon),
    createdAt: Number(r.created_at),
    updatedAt: r.updated_at ? Number(r.updated_at) : Number(r.created_at),
  }
}

function mapRemoteSocialAccount(r: Record<string, unknown>): SocialAccount {
  return {
    id: String(r.id),
    platform: r.platform as SocialAccount['platform'],
    profileUrl: String(r.profile_url),
    username: String(r.username),
    displayName: String(r.display_name),
    bio: String(r.bio ?? ''),
    avatarUrl: r.avatar_url ? String(r.avatar_url) : undefined,
    bannerUrl: r.banner_url ? String(r.banner_url) : undefined,
    followersCount: r.followers_count ? String(r.followers_count) : undefined,
    postsCount: r.posts_count ? String(r.posts_count) : undefined,
    fetchedAt: Number(r.fetched_at),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }
}

function mapRemoteWatchLaterPlaylist(
  r: Record<string, unknown>,
): WatchLaterPlaylist {
  return {
    id: String(r.id),
    name: String(r.name),
    category: String(r.category ?? 'General'),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }
}

function mapRemoteWatchLaterItem(r: Record<string, unknown>): WatchLaterItem {
  return {
    id: String(r.id),
    url: String(r.url),
    platform: r.platform as WatchLaterItem['platform'],
    title: String(r.title),
    thumbnailUrl: r.thumbnail_url ? String(r.thumbnail_url) : undefined,
    duration: r.duration ? String(r.duration) : undefined,
    category: String(r.category ?? 'General'),
    playlistId: r.playlist_id ? String(r.playlist_id) : undefined,
    note: r.note ? String(r.note) : undefined,
    watched: Boolean(r.watched),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }
}

function mapRemotePost(r: Record<string, unknown>): PostItem {
  return {
    id: String(r.id),
    title: String(r.title),
    content: String(r.content ?? ''),
    status: r.status as PostItem['status'],
    platform: r.platform as PostItem['platform'],
    scheduledDate: r.scheduled_date ? String(r.scheduled_date) : undefined,
    socialAccountId: r.social_account_id
      ? String(r.social_account_id)
      : undefined,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }
}

function schedulePushSync() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    void registerBackgroundSync()
  }
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    void syncWithSupabase()
  }, 1500)
}

/**
 * Attaches Dexie lifecycle hooks once so any local create/update/delete
 * automatically stamps `updatedAt`, records delete tombstones, and queues
 * a debounced incremental sync without redundant full-table fetches.
 */
export function attachDexieSyncHooks() {
  if (hooksAttached) return
  hooksAttached = true

  const registerTableHooks = <T extends { id: string; updatedAt?: number }>(
    tableName: SyncTableName,
    table:
      | typeof db.transactions
      | typeof db.moneyCategories
      | typeof db.socialAccounts
      | typeof db.posts
      | typeof db.watchLaterPlaylists
      | typeof db.watchLaterItems,
  ) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dexieTable = table as any
    dexieTable.hook('creating', (_primKey: string, obj: T) => {
      if (remoteApplyDepth > 0) return
      if (!obj.updatedAt) {
        obj.updatedAt = Date.now()
      }
      schedulePushSync()
    })

    dexieTable.hook('updating', (mods: Partial<T>) => {
      if (remoteApplyDepth > 0) return
      schedulePushSync()
      if (mods.updatedAt === undefined) {
        return { updatedAt: Date.now() }
      }
      return undefined
    })

    dexieTable.hook('deleting', (primKey: string) => {
      if (remoteApplyDepth > 0) return
      const now = Date.now()
      // Always write tombstones outside any active caller transaction so
      // db.transaction('rw', [db.habits, db.habitLogs], ...) never drops them.
      const writePromise = Dexie.ignoreTransaction(() =>
        db.deletedRecords.put({
          key: `${tableName}:${primKey}`,
          table: tableName,
          id: primKey,
          deletedAt: now,
        }),
      ).finally(() => {
        pendingTombstoneWrites.delete(writePromise)
      })
      pendingTombstoneWrites.add(writePromise)
      schedulePushSync()
    })
  }

  registerTableHooks('transactions', db.transactions)
  registerTableHooks('money_categories', db.moneyCategories)
  registerTableHooks('social_accounts', db.socialAccounts)
  registerTableHooks('posts', db.posts)
  registerTableHooks('watch_later_playlists', db.watchLaterPlaylists)
  registerTableHooks('watch_later_items', db.watchLaterItems)
}

async function applyRealtimeChange(
  tableName: SyncTableName,
  eventType: 'INSERT' | 'UPDATE' | 'DELETE',
  row: Record<string, unknown> | null,
  oldRow: Record<string, unknown> | null,
) {
  remoteApplyDepth += 1
  try {
    const id = String(row?.id ?? oldRow?.id ?? '')
    if (!id) return

    const isDeleted = eventType === 'DELETE' || Boolean(row?.deleted_at)

    const applySingle = async <
      T extends { id: string; createdAt?: number; updatedAt?: number },
    >(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      table: any,
      mapper: (r: Record<string, unknown>) => T,
    ) => {
      const local = (await table.get(id)) as T | undefined
      const localTs = local ? (local.updatedAt ?? local.createdAt ?? 0) : 0
      if (isDeleted) {
        const remoteTs = Number(row?.deleted_at ?? row?.updated_at ?? 0)
        if (!local || remoteTs === 0 || remoteTs >= localTs) {
          await table.delete(id)
        }
      } else if (row) {
        const mapped = mapper(row)
        const remoteTs = mapped.updatedAt ?? mapped.createdAt ?? 0
        if (!local || remoteTs >= localTs) {
          await table.put(mapped)
        }
      }
    }

    switch (tableName) {
      case 'transactions':
        await applySingle(db.transactions, mapRemoteTransaction)
        break
      case 'money_categories':
        await applySingle(db.moneyCategories, mapRemoteMoneyCategory)
        break
      case 'social_accounts':
        await applySingle(db.socialAccounts, mapRemoteSocialAccount)
        break
      case 'posts':
        await applySingle(db.posts, mapRemotePost)
        break
      case 'watch_later_playlists':
        await applySingle(db.watchLaterPlaylists, mapRemoteWatchLaterPlaylist)
        break
      case 'watch_later_items':
        await applySingle(db.watchLaterItems, mapRemoteWatchLaterItem)
        break
    }
  } finally {
    remoteApplyDepth = Math.max(0, remoteApplyDepth - 1)
  }
}

export function startRealtimeSync(userId: string) {
  const supabase = getSupabaseClient()
  if (!supabase) return
  if (realtimeChannel && activeRealtimeUserId === userId) return

  stopRealtimeSync()
  activeRealtimeUserId = userId

  const tables: SyncTableName[] = [
    'transactions',
    'money_categories',
    'social_accounts',
    'posts',
    'watch_later_playlists',
    'watch_later_items',
  ]

  let channel = supabase.channel(`wisdom-sync-${userId}`)
  for (const table of tables) {
    channel = channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table,
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        void applyRealtimeChange(
          table,
          payload.eventType,
          (payload.new as Record<string, unknown>) ?? null,
          (payload.old as Record<string, unknown>) ?? null,
        )
      },
    )
  }

  realtimeChannel = channel.subscribe()
}

export function stopRealtimeSync() {
  const supabase = getSupabaseClient()
  if (realtimeChannel && supabase) {
    void supabase.removeChannel(realtimeChannel)
  }
  realtimeChannel = null
  activeRealtimeUserId = null
}

/**
 * Incremental bidirectional sync between Dexie IndexedDB and Supabase:
 * - Only pushes records modified since `lastSyncedAt` (or all on first sync)
 * - Propagates soft-delete tombstones (`deleted_at`) so deletions sync across devices
 * - Only pulls remote rows with `updated_at > lastSyncedAt` (zero redundant full pulls)
 */
export async function syncWithSupabase(forceFullPull = false): Promise<SyncStatus> {
  if (syncInFlight) return syncInFlight

  syncInFlight = (async (): Promise<SyncStatus> => {
    const supabase = getSupabaseClient()
    if (!supabase) {
      const s: SyncStatus = { state: 'local_only' }
      emitStatus(s)
      return s
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      void registerBackgroundSync()
      const s: SyncStatus = { state: 'offline' }
      emitStatus(s)
      return s
    }

    const { data: sessionData } = await supabase.auth.getSession()
    const user = sessionData.session?.user
    if (!user) {
      stopRealtimeSync()
      const s: SyncStatus = { state: 'signed_out' }
      emitStatus(s)
      return s
    }

    const userId = user.id
    const previousUser = localStorage.getItem(LAST_USER_KEY)
    if (previousUser && previousUser !== userId) {
      // Different account signed in on this browser — clear previous user's local cache
      remoteApplyDepth += 1
      try {
        await db.transaction(
          'rw',
          [
            db.transactions,
            db.moneyCategories,
            db.socialAccounts,
            db.posts,
            db.watchLaterPlaylists,
            db.watchLaterItems,
            db.deletedRecords,
          ],
          async () => {
            await db.transactions.clear()
            await db.moneyCategories.clear()
            await db.socialAccounts.clear()
            await db.posts.clear()
            await db.watchLaterPlaylists.clear()
            await db.watchLaterItems.clear()
            await db.deletedRecords.clear()
          },
        )
      } finally {
        remoteApplyDepth = Math.max(0, remoteApplyDepth - 1)
      }
      localStorage.removeItem(`${LAST_SYNC_KEY_PREFIX}${userId}`)
    }
    localStorage.setItem(LAST_USER_KEY, userId)

    emitStatus({ state: 'syncing' })

    if (pendingTombstoneWrites.size > 0) {
      await Promise.allSettled(Array.from(pendingTombstoneWrites))
    }

    const lastSyncedAt = forceFullPull ? 0 : getLastSyncedAt(userId)
    const syncStartedAt = Date.now()

    // Phase 1: Push local soft-delete tombstones BEFORE pulling/pushing upserts
    const tombstones = await db.deletedRecords.toArray()
    if (tombstones.length > 0) {
      const byTable = new Map<SyncTableName, typeof tombstones>()
      for (const t of tombstones) {
        const list = byTable.get(t.table) ?? []
        list.push(t)
        byTable.set(t.table, list)
      }

      const deleteResults = await Promise.all(
        Array.from(byTable.entries()).map(async ([table, records]) => {
          const ids = records.map((r) => r.id)
          const now = Date.now()
          return supabase
            .from(table)
            .update({ deleted_at: now, updated_at: now })
            .eq('user_id', userId)
            .in('id', ids)
        }),
      )

      const delErr = deleteResults.find((r) => r.error !== null)?.error
      if (delErr) {
        const s: SyncStatus = { state: 'error', message: delErr.message }
        emitStatus(s)
        return s
      }

      await db.deletedRecords.bulkDelete(tombstones.map((t) => t.key))
    }

    // Phase 2: Pull remote changes (including tombstones on full pull, and with
    // a 5-minute clock-skew overlap on incremental pulls so cross-device deletes
    // are never missed due to client clock drift).
    const buildPullQuery = (table: SyncTableName) => {
      const q = supabase.from(table).select('*').eq('user_id', userId)
      if (lastSyncedAt > 0) {
        return q.gte('updated_at', Math.max(0, lastSyncedAt - CLOCK_SKEW_OVERLAP_MS))
      }
      return q
    }

    const [
      txRemote,
      moneyCategoriesRemote,
      socialRemote,
      postsRemote,
      watchLaterPlaylistsRemote,
      watchLaterItemsRemote,
    ] = await Promise.all([
      buildPullQuery('transactions'),
      buildPullQuery('money_categories'),
      buildPullQuery('social_accounts'),
      buildPullQuery('posts'),
      buildPullQuery('watch_later_playlists'),
      buildPullQuery('watch_later_items'),
    ])

    const pullErr =
      txRemote.error ??
      moneyCategoriesRemote.error ??
      socialRemote.error ??
      postsRemote.error ??
      watchLaterPlaylistsRemote.error ??
      watchLaterItemsRemote.error

    if (pullErr) {
      const s: SyncStatus = { state: 'error', message: pullErr.message }
      emitStatus(s)
      return s
    }

    const supersededIds = new Map<SyncTableName, Set<string>>()
    const markSuperseded = (tableName: SyncTableName, id: string) => {
      let set = supersededIds.get(tableName)
      if (!set) {
        set = new Set<string>()
        supersededIds.set(tableName, set)
      }
      set.add(id)
    }

    remoteApplyDepth += 1
    try {
      await db.transaction(
        'rw',
        [
          db.transactions,
          db.moneyCategories,
          db.socialAccounts,
          db.posts,
          db.watchLaterPlaylists,
          db.watchLaterItems,
        ],
        async () => {
          const applyRows = async <
            T extends { id: string; createdAt?: number; updatedAt?: number },
          >(
            tableName: SyncTableName,
            rows: Record<string, unknown>[] | null,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            table: any,
            mapper: (r: Record<string, unknown>) => T,
          ) => {
            if (!rows || rows.length === 0) return
            const ids = rows.map((r) => String(r.id))
            const existingRows = (await table.bulkGet(ids)) as Array<
              T | undefined
            >
            const existingMap = new Map<string, T>()
            for (const ex of existingRows) {
              if (ex) existingMap.set(ex.id, ex)
            }

            const toPut: T[] = []
            const toDelete: string[] = []
            for (const r of rows) {
              const id = String(r.id)
              const local = existingMap.get(id)
              const localTs = local
                ? (local.updatedAt ?? local.createdAt ?? 0)
                : 0
              if (r.deleted_at) {
                const remoteDelTs = Number(r.deleted_at ?? r.updated_at ?? 0)
                if (!local || remoteDelTs === 0 || remoteDelTs >= localTs) {
                  if (local) toDelete.push(id)
                  markSuperseded(tableName, id)
                }
              } else {
                const mapped = mapper(r)
                const remoteTs = mapped.updatedAt ?? mapped.createdAt ?? 0
                if (!local || remoteTs >= localTs) {
                  toPut.push(mapped)
                  markSuperseded(tableName, id)
                }
              }
            }
            if (toPut.length > 0) await table.bulkPut(toPut)
            if (toDelete.length > 0) await table.bulkDelete(toDelete)
          }

          await applyRows('transactions', txRemote.data, db.transactions, mapRemoteTransaction)
          await applyRows(
            'money_categories',
            moneyCategoriesRemote.data,
            db.moneyCategories,
            mapRemoteMoneyCategory,
          )
          await applyRows(
            'social_accounts',
            socialRemote.data,
            db.socialAccounts,
            mapRemoteSocialAccount,
          )
          await applyRows('posts', postsRemote.data, db.posts, mapRemotePost)
          await applyRows(
            'watch_later_playlists',
            watchLaterPlaylistsRemote.data,
            db.watchLaterPlaylists,
            mapRemoteWatchLaterPlaylist,
          )
          await applyRows(
            'watch_later_items',
            watchLaterItemsRemote.data,
            db.watchLaterItems,
            mapRemoteWatchLaterItem,
          )
        },
      )
    } finally {
      remoteApplyDepth = Math.max(0, remoteApplyDepth - 1)
    }

    // Phase 3: Push dirty local records (excluding any just updated/deleted by remote)
    const isDirtyLocal = (
      tableName: SyncTableName,
      id: string,
      ts: number,
    ): boolean => {
      if (supersededIds.get(tableName)?.has(id)) return false
      return lastSyncedAt === 0 || ts > lastSyncedAt
    }

    const [
      txLocal,
      moneyCategoriesLocal,
      socialLocal,
      postsLocal,
      watchLaterPlaylistsLocal,
      watchLaterItemsLocal,
    ] = await Promise.all([
      db.transactions.toArray(),
      db.moneyCategories.toArray(),
      db.socialAccounts.toArray(),
      db.posts.toArray(),
      db.watchLaterPlaylists.toArray(),
      db.watchLaterItems.toArray(),
    ])

    const dirtyTx = txLocal.filter((r) =>
      isDirtyLocal('transactions', r.id, r.updatedAt ?? r.createdAt),
    )
    const dirtyMoneyCategories = moneyCategoriesLocal.filter((r) =>
      isDirtyLocal('money_categories', r.id, r.updatedAt),
    )
    const dirtySocial = socialLocal.filter((r) =>
      isDirtyLocal('social_accounts', r.id, r.updatedAt),
    )
    const dirtyPosts = postsLocal.filter((r) =>
      isDirtyLocal('posts', r.id, r.updatedAt),
    )
    const dirtyWatchLaterPlaylists = watchLaterPlaylistsLocal.filter((r) =>
      isDirtyLocal('watch_later_playlists', r.id, r.updatedAt),
    )
    const dirtyWatchLaterItems = watchLaterItemsLocal.filter((r) =>
      isDirtyLocal('watch_later_items', r.id, r.updatedAt),
    )

    const upsertResults = await Promise.all([
      dirtyTx.length > 0
        ? supabase.from('transactions').upsert(
            dirtyTx.map((item) => ({
              id: item.id,
              user_id: userId,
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
          )
        : Promise.resolve({ error: null }),
      dirtyMoneyCategories.length > 0
        ? supabase.from('money_categories').upsert(
            dirtyMoneyCategories.map((item) => ({
              id: item.id,
              user_id: userId,
              name: item.name,
              icon: item.icon,
              created_at: item.createdAt,
              updated_at: item.updatedAt,
              deleted_at: null,
            })),
          )
        : Promise.resolve({ error: null }),
      dirtySocial.length > 0
        ? supabase.from('social_accounts').upsert(
            dirtySocial.map((item) => ({
              id: item.id,
              user_id: userId,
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
          )
        : Promise.resolve({ error: null }),
      dirtyPosts.length > 0
        ? supabase.from('posts').upsert(
            dirtyPosts.map((item) => ({
              id: item.id,
              user_id: userId,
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
          )
        : Promise.resolve({ error: null }),
      dirtyWatchLaterPlaylists.length > 0
        ? supabase.from('watch_later_playlists').upsert(
            dirtyWatchLaterPlaylists.map((item) => ({
              id: item.id,
              user_id: userId,
              name: item.name,
              category: item.category,
              created_at: item.createdAt,
              updated_at: item.updatedAt,
              deleted_at: null,
            })),
          )
        : Promise.resolve({ error: null }),
      dirtyWatchLaterItems.length > 0
        ? supabase.from('watch_later_items').upsert(
            dirtyWatchLaterItems.map((item) => ({
              id: item.id,
              user_id: userId,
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
          )
        : Promise.resolve({ error: null }),
    ])

    const upsertErr = upsertResults.find((r) => r.error !== null)?.error
    if (upsertErr) {
      const s: SyncStatus = { state: 'error', message: upsertErr.message }
      emitStatus(s)
      return s
    }

    setLastSyncedAt(userId, syncStartedAt)
    startRealtimeSync(userId)

    const s: SyncStatus = { state: 'synced', lastSyncedAt: syncStartedAt }
    emitStatus(s)
    return s
  })().finally(() => {
    syncInFlight = null
  })

  return syncInFlight
}
