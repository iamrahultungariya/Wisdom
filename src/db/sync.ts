import type { RealtimeChannel } from '@supabase/supabase-js'
import { db, type SyncTableName } from './dexie'
import { getSupabaseClient } from '../lib/supabase'
import {
  mirrorLastSyncedAtForSw,
  registerBackgroundSync,
} from '../lib/swAuthBridge'
import type {
  AffirmationItem,
  CalendarPlan,
  Habit,
  HabitLog,
  ManifestEntry,
  MoneyCategoryRecord,
  MoneyTransaction,
  PostItem,
  ScheduleBlock,
  SocialAccount,
  VisionBoard,
  VisionEdge,
  VisionNode,
  WatchLaterItem,
  WatchLaterPlaylist,
  YouTubeScript,
  YouTubeTimestamp,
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
let isApplyingRemote = false
let hooksAttached = false
let syncInFlight: Promise<SyncStatus> | null = null
let debounceTimer: ReturnType<typeof setTimeout> | null = null
let realtimeChannel: RealtimeChannel | null = null
let activeRealtimeUserId: string | null = null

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

function mapRemoteHabit(r: Record<string, unknown>): Habit {
  return {
    id: String(r.id),
    title: String(r.title),
    fullTarget: String(r.full_target),
    liteTarget: String(r.lite_target),
    timeOfDay: (r.time_of_day as Habit['timeOfDay']) ?? 'anytime',
    archived: Boolean(r.archived),
    createdAt: Number(r.created_at),
    updatedAt: r.updated_at ? Number(r.updated_at) : Number(r.created_at),
  }
}

function mapRemoteHabitLog(r: Record<string, unknown>): HabitLog {
  return {
    id: String(r.id),
    habitId: String(r.habit_id),
    date: String(r.date),
    level: r.level as HabitLog['level'],
    skipReason: r.skip_reason ? String(r.skip_reason) : undefined,
    createdAt: Number(r.created_at),
    updatedAt: r.updated_at ? Number(r.updated_at) : Number(r.created_at),
  }
}

function mapRemoteSchedule(r: Record<string, unknown>): ScheduleBlock {
  return {
    id: String(r.id),
    title: String(r.title),
    date: String(r.date),
    startTime: String(r.start_time),
    durationMinutes:
      r.duration_minutes != null ? Number(r.duration_minutes) : undefined,
    completed: Boolean(r.completed),
    notes: r.notes ? String(r.notes) : undefined,
    linkedPlanId: r.linked_plan_id ? String(r.linked_plan_id) : undefined,
    linkedWatchLaterId: r.linked_watch_later_id
      ? String(r.linked_watch_later_id)
      : undefined,
    linkedPostId: r.linked_post_id ? String(r.linked_post_id) : undefined,
    reminderAt: r.reminder_at != null ? Number(r.reminder_at) : undefined,
    reminderMinutesBefore:
      r.reminder_minutes_before != null
        ? Number(r.reminder_minutes_before)
        : undefined,
    reminderSent:
      r.reminder_sent != null ? Boolean(r.reminder_sent) : undefined,
    createdAt: Number(r.created_at),
    updatedAt: r.updated_at ? Number(r.updated_at) : Number(r.created_at),
  }
}

function mapRemotePlan(r: Record<string, unknown>): CalendarPlan {
  return {
    id: String(r.id),
    title: String(r.title),
    date: String(r.date),
    kind: r.kind as CalendarPlan['kind'],
    expectedAmountInPaise: r.expected_amount_in_paise
      ? Number(r.expected_amount_in_paise)
      : undefined,
    expectedType: (r.expected_type as CalendarPlan['expectedType']) ?? undefined,
    completed: Boolean(r.completed),
    notes: r.notes ? String(r.notes) : undefined,
    linkedPlanId: r.linked_plan_id ? String(r.linked_plan_id) : undefined,
    linkedWatchLaterId: r.linked_watch_later_id
      ? String(r.linked_watch_later_id)
      : undefined,
    linkedPostId: r.linked_post_id ? String(r.linked_post_id) : undefined,
    reminderAt: r.reminder_at != null ? Number(r.reminder_at) : undefined,
    reminderMinutesBefore:
      r.reminder_minutes_before != null
        ? Number(r.reminder_minutes_before)
        : undefined,
    reminderSent:
      r.reminder_sent != null ? Boolean(r.reminder_sent) : undefined,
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

function mapRemoteYouTubeScript(r: Record<string, unknown>): YouTubeScript {
  const rawTimestamps = Array.isArray(r.timestamps) ? r.timestamps : []
  const timestamps: YouTubeTimestamp[] = rawTimestamps
    .filter(
      (t): t is Record<string, unknown> =>
        typeof t === 'object' && t !== null,
    )
    .map((t) => ({
      id: String(t.id ?? crypto.randomUUID()),
      time: String(t.time ?? '00:00'),
      label: String(t.label ?? ''),
    }))

  return {
    id: String(r.id),
    title: String(r.title),
    description: String(r.description ?? ''),
    script: String(r.script ?? ''),
    timestamps,
    status: r.status as YouTubeScript['status'],
    scheduledDate: r.scheduled_date ? String(r.scheduled_date) : undefined,
    socialAccountId: r.social_account_id
      ? String(r.social_account_id)
      : undefined,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }
}

function mapRemoteVisionBoard(r: Record<string, unknown>): VisionBoard {
  const vp = (r.viewport as Record<string, unknown> | undefined) ?? {}
  return {
    id: String(r.id),
    title: String(r.title),
    category: String(r.category ?? 'Dream Life'),
    coverColor: String(r.cover_color ?? '#EEF0F2'),
    viewport: {
      x: Number(vp.x ?? 80),
      y: Number(vp.y ?? 60),
      zoom: Number(vp.zoom ?? 1),
    },
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }
}

function mapRemoteVisionNode(r: Record<string, unknown>): VisionNode {
  return {
    id: String(r.id),
    boardId: String(r.board_id),
    type: r.type as VisionNode['type'],
    x: Number(r.x ?? 0),
    y: Number(r.y ?? 0),
    width: Number(r.width ?? 220),
    height: Number(r.height ?? 180),
    zIndex: Number(r.z_index ?? 1),
    locked: Boolean(r.locked),
    frameId: r.frame_id ? String(r.frame_id) : undefined,
    timelineStage: (r.timeline_stage as VisionNode['timelineStage']) ?? 'working_on',
    achievedAt: r.achieved_at != null ? Number(r.achieved_at) : undefined,
    linkedHabitIds: Array.isArray(r.linked_habit_ids)
      ? r.linked_habit_ids.map(String)
      : [],
    data: (r.data as VisionNode['data']) ?? {},
    archivedAt: r.archived_at != null ? Number(r.archived_at) : undefined,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }
}

function mapRemoteVisionEdge(r: Record<string, unknown>): VisionEdge {
  return {
    id: String(r.id),
    boardId: String(r.board_id),
    fromNodeId: String(r.from_node_id),
    toNodeId: String(r.to_node_id),
    label: r.label ? String(r.label) : undefined,
    style: (r.style as VisionEdge['style']) ?? 'solid',
    createdAt: Number(r.created_at),
  }
}

function mapRemoteManifestEntry(r: Record<string, unknown>): ManifestEntry {
  return {
    id: String(r.id),
    date: String(r.date),
    mode: r.mode as ManifestEntry['mode'],
    method: r.method as ManifestEntry['method'],
    prompts: Array.isArray(r.prompts)
      ? (r.prompts as ManifestEntry['prompts'])
      : [],
    body: String(r.body ?? ''),
    wordCount: Number(r.word_count ?? 0),
    linkedVisionNodeId: r.linked_vision_node_id
      ? String(r.linked_vision_node_id)
      : undefined,
    unlockAt: r.unlock_at != null ? Number(r.unlock_at) : undefined,
    isLockedLetter:
      r.is_locked_letter != null ? Boolean(r.is_locked_letter) : undefined,
    archivedAt: r.archived_at != null ? Number(r.archived_at) : undefined,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }
}

function mapRemoteAffirmation(r: Record<string, unknown>): AffirmationItem {
  return {
    id: String(r.id),
    text: String(r.text),
    category: String(r.category ?? 'Mindset'),
    audioAssetId: r.audio_asset_id ? String(r.audio_asset_id) : undefined,
    isFavorite: Boolean(r.is_favorite),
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
      | typeof db.habits
      | typeof db.habitLogs
      | typeof db.scheduleBlocks
      | typeof db.calendarPlans
      | typeof db.socialAccounts
      | typeof db.posts
      | typeof db.youtubeScripts
      | typeof db.watchLaterPlaylists
      | typeof db.watchLaterItems
      | typeof db.visionBoards
      | typeof db.visionNodes
      | typeof db.visionEdges
      | typeof db.manifestEntries
      | typeof db.affirmations,
  ) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dexieTable = table as any
    dexieTable.hook('creating', (_primKey: string, obj: T) => {
      if (isApplyingRemote) return
      if (!obj.updatedAt) {
        obj.updatedAt = Date.now()
      }
      schedulePushSync()
    })

    dexieTable.hook('updating', (mods: Partial<T>) => {
      if (isApplyingRemote) return
      schedulePushSync()
      if (mods.updatedAt === undefined) {
        return { updatedAt: Date.now() }
      }
      return undefined
    })

    dexieTable.hook('deleting', (primKey: string) => {
      if (isApplyingRemote) return
      const now = Date.now()
      void db.deletedRecords.put({
        key: `${tableName}:${primKey}`,
        table: tableName,
        id: primKey,
        deletedAt: now,
      })
      schedulePushSync()
    })
  }

  registerTableHooks('transactions', db.transactions)
  registerTableHooks('money_categories', db.moneyCategories)
  registerTableHooks('habits', db.habits)
  registerTableHooks('habit_logs', db.habitLogs)
  registerTableHooks('schedule_blocks', db.scheduleBlocks)
  registerTableHooks('calendar_plans', db.calendarPlans)
  registerTableHooks('social_accounts', db.socialAccounts)
  registerTableHooks('posts', db.posts)
  registerTableHooks('youtube_scripts', db.youtubeScripts)
  registerTableHooks('watch_later_playlists', db.watchLaterPlaylists)
  registerTableHooks('watch_later_items', db.watchLaterItems)
  registerTableHooks('vision_boards', db.visionBoards)
  registerTableHooks('vision_nodes', db.visionNodes)
  registerTableHooks('vision_edges', db.visionEdges)
  registerTableHooks('manifest_entries', db.manifestEntries)
  registerTableHooks('affirmations', db.affirmations)
}

async function applyRealtimeChange(
  tableName: SyncTableName,
  eventType: 'INSERT' | 'UPDATE' | 'DELETE',
  row: Record<string, unknown> | null,
  oldRow: Record<string, unknown> | null,
) {
  isApplyingRemote = true
  try {
    const id = String(row?.id ?? oldRow?.id ?? '')
    if (!id) return

    const isDeleted = eventType === 'DELETE' || Boolean(row?.deleted_at)

    if (tableName === 'transactions') {
      if (isDeleted) {
        const local = await db.transactions.get(id)
        const remoteTs = Number(row?.deleted_at ?? row?.updated_at ?? 0)
        if (
          !local ||
          remoteTs === 0 ||
          remoteTs >= (local.updatedAt ?? local.createdAt)
        ) {
          await db.transactions.delete(id)
        }
      } else if (row) {
        const mapped = mapRemoteTransaction(row)
        const local = await db.transactions.get(id)
        if (
          !local ||
          (mapped.updatedAt ?? mapped.createdAt) >=
            (local.updatedAt ?? local.createdAt)
        ) {
          await db.transactions.put(mapped)
        }
      }
    } else if (tableName === 'money_categories') {
      if (isDeleted) {
        const local = await db.moneyCategories.get(id)
        const remoteTs = Number(row?.deleted_at ?? row?.updated_at ?? 0)
        if (!local || remoteTs === 0 || remoteTs >= local.updatedAt) {
          await db.moneyCategories.delete(id)
        }
      } else if (row) {
        const mapped = mapRemoteMoneyCategory(row)
        const local = await db.moneyCategories.get(id)
        if (!local || mapped.updatedAt >= local.updatedAt) {
          await db.moneyCategories.put(mapped)
        }
      }
    } else if (tableName === 'habits') {
      if (isDeleted) {
        const local = await db.habits.get(id)
        const remoteTs = Number(row?.deleted_at ?? row?.updated_at ?? 0)
        if (!local || remoteTs === 0 || remoteTs >= local.updatedAt) {
          await db.habits.delete(id)
        }
      } else if (row) {
        const mapped = mapRemoteHabit(row)
        const local = await db.habits.get(id)
        if (!local || mapped.updatedAt >= local.updatedAt) {
          await db.habits.put(mapped)
        }
      }
    } else if (tableName === 'habit_logs') {
      if (isDeleted) {
        const local = await db.habitLogs.get(id)
        const remoteTs = Number(row?.deleted_at ?? row?.updated_at ?? 0)
        if (!local || remoteTs === 0 || remoteTs >= local.updatedAt) {
          await db.habitLogs.delete(id)
        }
      } else if (row) {
        const mapped = mapRemoteHabitLog(row)
        const local = await db.habitLogs.get(id)
        if (!local || mapped.updatedAt >= local.updatedAt) {
          await db.habitLogs.put(mapped)
        }
      }
    } else if (tableName === 'schedule_blocks') {
      if (isDeleted) await db.scheduleBlocks.delete(id)
      else if (row) await db.scheduleBlocks.put(mapRemoteSchedule(row))
    } else if (tableName === 'calendar_plans') {
      if (isDeleted) await db.calendarPlans.delete(id)
      else if (row) await db.calendarPlans.put(mapRemotePlan(row))
    } else if (tableName === 'social_accounts') {
      if (isDeleted) await db.socialAccounts.delete(id)
      else if (row) await db.socialAccounts.put(mapRemoteSocialAccount(row))
    } else if (tableName === 'posts') {
      if (isDeleted) await db.posts.delete(id)
      else if (row) await db.posts.put(mapRemotePost(row))
    } else if (tableName === 'youtube_scripts') {
      if (isDeleted) await db.youtubeScripts.delete(id)
      else if (row) await db.youtubeScripts.put(mapRemoteYouTubeScript(row))
    } else if (tableName === 'watch_later_playlists') {
      if (isDeleted) await db.watchLaterPlaylists.delete(id)
      else if (row)
        await db.watchLaterPlaylists.put(mapRemoteWatchLaterPlaylist(row))
    } else if (tableName === 'watch_later_items') {
      if (isDeleted) await db.watchLaterItems.delete(id)
      else if (row) await db.watchLaterItems.put(mapRemoteWatchLaterItem(row))
    } else if (tableName === 'vision_boards') {
      if (isDeleted) await db.visionBoards.delete(id)
      else if (row) await db.visionBoards.put(mapRemoteVisionBoard(row))
    } else if (tableName === 'vision_nodes') {
      if (isDeleted) await db.visionNodes.delete(id)
      else if (row) await db.visionNodes.put(mapRemoteVisionNode(row))
    } else if (tableName === 'vision_edges') {
      if (isDeleted) await db.visionEdges.delete(id)
      else if (row) await db.visionEdges.put(mapRemoteVisionEdge(row))
    } else if (tableName === 'manifest_entries') {
      if (isDeleted) await db.manifestEntries.delete(id)
      else if (row) await db.manifestEntries.put(mapRemoteManifestEntry(row))
    } else if (tableName === 'affirmations') {
      if (isDeleted) await db.affirmations.delete(id)
      else if (row) await db.affirmations.put(mapRemoteAffirmation(row))
    }
  } finally {
    isApplyingRemote = false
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
    'habits',
    'habit_logs',
    'schedule_blocks',
    'calendar_plans',
    'social_accounts',
    'posts',
    'youtube_scripts',
    'watch_later_playlists',
    'watch_later_items',
    'vision_boards',
    'vision_nodes',
    'vision_edges',
    'manifest_entries',
    'affirmations',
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
      isApplyingRemote = true
      try {
        await db.transaction(
          'rw',
          [
            db.transactions,
            db.moneyCategories,
            db.habits,
            db.habitLogs,
            db.scheduleBlocks,
            db.calendarPlans,
            db.socialAccounts,
            db.posts,
            db.youtubeScripts,
            db.watchLaterPlaylists,
            db.watchLaterItems,
            db.deletedRecords,
          ],
          async () => {
            await db.transactions.clear()
            await db.moneyCategories.clear()
            await db.habits.clear()
            await db.habitLogs.clear()
            await db.scheduleBlocks.clear()
            await db.calendarPlans.clear()
            await db.socialAccounts.clear()
            await db.posts.clear()
            await db.youtubeScripts.clear()
            await db.watchLaterPlaylists.clear()
            await db.watchLaterItems.clear()
            await db.deletedRecords.clear()
          },
        )
      } finally {
        isApplyingRemote = false
      }
      localStorage.removeItem(`${LAST_SYNC_KEY_PREFIX}${userId}`)
    }
    localStorage.setItem(LAST_USER_KEY, userId)

    emitStatus({ state: 'syncing' })

    const lastSyncedAt = forceFullPull ? 0 : getLastSyncedAt(userId)
    const syncStartedAt = Date.now()

    const [
      txLocal,
      moneyCategoriesLocal,
      habitsLocal,
      habitLogsLocal,
      scheduleLocal,
      plansLocal,
      socialLocal,
      postsLocal,
      youtubeLocal,
      watchLaterPlaylistsLocal,
      watchLaterItemsLocal,
      visionBoardsLocal,
      visionNodesLocal,
      visionEdgesLocal,
      manifestEntriesLocal,
      affirmationsLocal,
      tombstones,
    ] = await Promise.all([
      db.transactions.toArray(),
      db.moneyCategories.toArray(),
      db.habits.toArray(),
      db.habitLogs.toArray(),
      db.scheduleBlocks.toArray(),
      db.calendarPlans.toArray(),
      db.socialAccounts.toArray(),
      db.posts.toArray(),
      db.youtubeScripts.toArray(),
      db.watchLaterPlaylists.toArray(),
      db.watchLaterItems.toArray(),
      db.visionBoards.toArray(),
      db.visionNodes.toArray(),
      db.visionEdges.toArray(),
      db.manifestEntries.toArray(),
      db.affirmations.toArray(),
      db.deletedRecords.toArray(),
    ])

    const dirtyTx =
      lastSyncedAt === 0
        ? txLocal
        : txLocal.filter((r) => (r.updatedAt ?? r.createdAt) > lastSyncedAt)
    const dirtyMoneyCategories =
      lastSyncedAt === 0
        ? moneyCategoriesLocal
        : moneyCategoriesLocal.filter((r) => r.updatedAt > lastSyncedAt)
    const dirtyHabits =
      lastSyncedAt === 0
        ? habitsLocal
        : habitsLocal.filter((r) => r.updatedAt > lastSyncedAt)
    const dirtyHabitLogs =
      lastSyncedAt === 0
        ? habitLogsLocal
        : habitLogsLocal.filter((r) => r.updatedAt > lastSyncedAt)
    const dirtySchedule =
      lastSyncedAt === 0
        ? scheduleLocal
        : scheduleLocal.filter((r) => (r.updatedAt ?? r.createdAt) > lastSyncedAt)
    const dirtyPlans =
      lastSyncedAt === 0
        ? plansLocal
        : plansLocal.filter((r) => (r.updatedAt ?? r.createdAt) > lastSyncedAt)
    const dirtySocial =
      lastSyncedAt === 0
        ? socialLocal
        : socialLocal.filter((r) => r.updatedAt > lastSyncedAt)
    const dirtyPosts =
      lastSyncedAt === 0
        ? postsLocal
        : postsLocal.filter((r) => r.updatedAt > lastSyncedAt)
    const dirtyYoutube =
      lastSyncedAt === 0
        ? youtubeLocal
        : youtubeLocal.filter((r) => r.updatedAt > lastSyncedAt)
    const dirtyWatchLaterPlaylists =
      lastSyncedAt === 0
        ? watchLaterPlaylistsLocal
        : watchLaterPlaylistsLocal.filter((r) => r.updatedAt > lastSyncedAt)
    const dirtyWatchLaterItems =
      lastSyncedAt === 0
        ? watchLaterItemsLocal
        : watchLaterItemsLocal.filter((r) => r.updatedAt > lastSyncedAt)
    const dirtyVisionBoards =
      lastSyncedAt === 0
        ? visionBoardsLocal
        : visionBoardsLocal.filter((r) => r.updatedAt > lastSyncedAt)
    const dirtyVisionNodes =
      lastSyncedAt === 0
        ? visionNodesLocal
        : visionNodesLocal.filter((r) => r.updatedAt > lastSyncedAt)
    const dirtyVisionEdges =
      lastSyncedAt === 0
        ? visionEdgesLocal
        : visionEdgesLocal.filter((r) => r.createdAt > lastSyncedAt)
    const dirtyManifestEntries =
      lastSyncedAt === 0
        ? manifestEntriesLocal
        : manifestEntriesLocal.filter((r) => r.updatedAt > lastSyncedAt)
    const dirtyAffirmations =
      lastSyncedAt === 0
        ? affirmationsLocal
        : affirmationsLocal.filter((r) => r.updatedAt > lastSyncedAt)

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
      dirtyHabits.length > 0
        ? supabase.from('habits').upsert(
            dirtyHabits.map((item) => ({
              id: item.id,
              user_id: userId,
              title: item.title,
              full_target: item.fullTarget,
              lite_target: item.liteTarget,
              time_of_day: item.timeOfDay,
              archived: Boolean(item.archived),
              created_at: item.createdAt,
              updated_at: item.updatedAt,
              deleted_at: null,
            })),
          )
        : Promise.resolve({ error: null }),
      dirtyHabitLogs.length > 0
        ? supabase.from('habit_logs').upsert(
            dirtyHabitLogs.map((item) => ({
              id: item.id,
              user_id: userId,
              habit_id: item.habitId,
              date: item.date,
              level: item.level,
              skip_reason: item.skipReason ?? null,
              created_at: item.createdAt,
              updated_at: item.updatedAt,
              deleted_at: null,
            })),
          )
        : Promise.resolve({ error: null }),
      dirtySchedule.length > 0
        ? supabase.from('schedule_blocks').upsert(
            dirtySchedule.map((item) => ({
              id: item.id,
              user_id: userId,
              title: item.title,
              date: item.date,
              start_time: item.startTime,
              duration_minutes: item.durationMinutes ?? null,
              completed: item.completed,
              notes: item.notes ?? null,
              linked_plan_id: item.linkedPlanId ?? null,
              linked_watch_later_id: item.linkedWatchLaterId ?? null,
              linked_post_id: item.linkedPostId ?? null,
              reminder_at: item.reminderAt ?? null,
              reminder_minutes_before: item.reminderMinutesBefore ?? null,
              reminder_sent: item.reminderSent ?? false,
              created_at: item.createdAt,
              updated_at: item.updatedAt ?? item.createdAt,
              deleted_at: null,
            })),
          )
        : Promise.resolve({ error: null }),
      dirtyPlans.length > 0
        ? supabase.from('calendar_plans').upsert(
            dirtyPlans.map((item) => ({
              id: item.id,
              user_id: userId,
              title: item.title,
              date: item.date,
              kind: item.kind,
              expected_amount_in_paise: item.expectedAmountInPaise ?? null,
              expected_type: item.expectedType ?? null,
              completed: item.completed,
              notes: item.notes ?? null,
              linked_plan_id: item.linkedPlanId ?? null,
              linked_watch_later_id: item.linkedWatchLaterId ?? null,
              linked_post_id: item.linkedPostId ?? null,
              reminder_at: item.reminderAt ?? null,
              reminder_minutes_before: item.reminderMinutesBefore ?? null,
              reminder_sent: item.reminderSent ?? false,
              created_at: item.createdAt,
              updated_at: item.updatedAt ?? item.createdAt,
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
      dirtyYoutube.length > 0
        ? supabase.from('youtube_scripts').upsert(
            dirtyYoutube.map((item) => ({
              id: item.id,
              user_id: userId,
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
      dirtyVisionBoards.length > 0
        ? supabase.from('vision_boards').upsert(
            dirtyVisionBoards.map((item) => ({
              id: item.id,
              user_id: userId,
              title: item.title,
              category: item.category,
              cover_color: item.coverColor,
              viewport: item.viewport,
              created_at: item.createdAt,
              updated_at: item.updatedAt,
              deleted_at: null,
            })),
          )
        : Promise.resolve({ error: null }),
      dirtyVisionNodes.length > 0
        ? supabase.from('vision_nodes').upsert(
            dirtyVisionNodes.map((item) => ({
              id: item.id,
              user_id: userId,
              board_id: item.boardId,
              type: item.type,
              x: item.x,
              y: item.y,
              width: item.width,
              height: item.height,
              z_index: item.zIndex,
              locked: item.locked,
              frame_id: item.frameId ?? null,
              timeline_stage: item.timelineStage,
              achieved_at: item.achievedAt ?? null,
              linked_habit_ids: item.linkedHabitIds,
              data: item.data,
              archived_at: item.archivedAt ?? null,
              created_at: item.createdAt,
              updated_at: item.updatedAt,
              deleted_at: null,
            })),
          )
        : Promise.resolve({ error: null }),
      dirtyVisionEdges.length > 0
        ? supabase.from('vision_edges').upsert(
            dirtyVisionEdges.map((item) => ({
              id: item.id,
              user_id: userId,
              board_id: item.boardId,
              from_node_id: item.fromNodeId,
              to_node_id: item.toNodeId,
              label: item.label ?? null,
              style: item.style,
              created_at: item.createdAt,
              updated_at: item.createdAt,
              deleted_at: null,
            })),
          )
        : Promise.resolve({ error: null }),
      dirtyManifestEntries.length > 0
        ? supabase.from('manifest_entries').upsert(
            dirtyManifestEntries.map((item) => ({
              id: item.id,
              user_id: userId,
              date: item.date,
              mode: item.mode,
              method: item.method,
              prompts: item.prompts,
              body: item.body,
              word_count: item.wordCount,
              linked_vision_node_id: item.linkedVisionNodeId ?? null,
              unlock_at: item.unlockAt ?? null,
              is_locked_letter: item.isLockedLetter ?? false,
              archived_at: item.archivedAt ?? null,
              created_at: item.createdAt,
              updated_at: item.updatedAt,
              deleted_at: null,
            })),
          )
        : Promise.resolve({ error: null }),
      dirtyAffirmations.length > 0
        ? supabase.from('affirmations').upsert(
            dirtyAffirmations.map((item) => ({
              id: item.id,
              user_id: userId,
              text: item.text,
              category: item.category,
              audio_asset_id: item.audioAssetId ?? null,
              is_favorite: item.isFavorite,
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

    // Push soft-delete tombstones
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

    // Incremental pull: only rows changed since lastSyncedAt
    const buildPullQuery = (table: SyncTableName) => {
      const q = supabase.from(table).select('*').eq('user_id', userId)
      if (lastSyncedAt > 0) {
        return q.gt('updated_at', lastSyncedAt)
      }
      return q.is('deleted_at', null)
    }

    const [
      txRemote,
      moneyCategoriesRemote,
      habitsRemote,
      habitLogsRemote,
      scheduleRemote,
      plansRemote,
      socialRemote,
      postsRemote,
      youtubeRemote,
      watchLaterPlaylistsRemote,
      watchLaterItemsRemote,
      visionBoardsRemote,
      visionNodesRemote,
      visionEdgesRemote,
      manifestEntriesRemote,
      affirmationsRemote,
    ] = await Promise.all([
      buildPullQuery('transactions'),
      buildPullQuery('money_categories'),
      buildPullQuery('habits'),
      buildPullQuery('habit_logs'),
      buildPullQuery('schedule_blocks'),
      buildPullQuery('calendar_plans'),
      buildPullQuery('social_accounts'),
      buildPullQuery('posts'),
      buildPullQuery('youtube_scripts'),
      buildPullQuery('watch_later_playlists'),
      buildPullQuery('watch_later_items'),
      buildPullQuery('vision_boards'),
      buildPullQuery('vision_nodes'),
      buildPullQuery('vision_edges'),
      buildPullQuery('manifest_entries'),
      buildPullQuery('affirmations'),
    ])

    const pullErr =
      txRemote.error ??
      moneyCategoriesRemote.error ??
      habitsRemote.error ??
      habitLogsRemote.error ??
      scheduleRemote.error ??
      plansRemote.error ??
      socialRemote.error ??
      postsRemote.error ??
      youtubeRemote.error ??
      watchLaterPlaylistsRemote.error ??
      watchLaterItemsRemote.error ??
      visionBoardsRemote.error ??
      visionNodesRemote.error ??
      visionEdgesRemote.error ??
      manifestEntriesRemote.error ??
      affirmationsRemote.error

    if (pullErr) {
      const s: SyncStatus = { state: 'error', message: pullErr.message }
      emitStatus(s)
      return s
    }

    isApplyingRemote = true
    try {
      await db.transaction(
        'rw',
        [
          db.transactions,
          db.moneyCategories,
          db.habits,
          db.habitLogs,
          db.scheduleBlocks,
          db.calendarPlans,
          db.socialAccounts,
          db.posts,
          db.youtubeScripts,
          db.watchLaterPlaylists,
          db.watchLaterItems,
          db.visionBoards,
          db.visionNodes,
          db.visionEdges,
          db.manifestEntries,
          db.affirmations,
        ],
        async () => {
          const applyRows = async <
            T extends { id: string; createdAt?: number; updatedAt?: number },
          >(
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
                  toDelete.push(id)
                }
              } else {
                const mapped = mapper(r)
                const remoteTs = mapped.updatedAt ?? mapped.createdAt ?? 0
                if (!local || remoteTs >= localTs) {
                  toPut.push(mapped)
                }
              }
            }
            if (toPut.length > 0) await table.bulkPut(toPut)
            if (toDelete.length > 0) await table.bulkDelete(toDelete)
          }

          await applyRows(txRemote.data, db.transactions, mapRemoteTransaction)
          await applyRows(
            moneyCategoriesRemote.data,
            db.moneyCategories,
            mapRemoteMoneyCategory,
          )
          await applyRows(habitsRemote.data, db.habits, mapRemoteHabit)
          await applyRows(habitLogsRemote.data, db.habitLogs, mapRemoteHabitLog)
          await applyRows(
            scheduleRemote.data,
            db.scheduleBlocks,
            mapRemoteSchedule,
          )
          await applyRows(plansRemote.data, db.calendarPlans, mapRemotePlan)
          await applyRows(
            socialRemote.data,
            db.socialAccounts,
            mapRemoteSocialAccount,
          )
          await applyRows(postsRemote.data, db.posts, mapRemotePost)
          await applyRows(
            youtubeRemote.data,
            db.youtubeScripts,
            mapRemoteYouTubeScript,
          )
          await applyRows(
            watchLaterPlaylistsRemote.data,
            db.watchLaterPlaylists,
            mapRemoteWatchLaterPlaylist,
          )
          await applyRows(
            watchLaterItemsRemote.data,
            db.watchLaterItems,
            mapRemoteWatchLaterItem,
          )
          await applyRows(
            visionBoardsRemote.data,
            db.visionBoards,
            mapRemoteVisionBoard,
          )
          await applyRows(
            visionNodesRemote.data,
            db.visionNodes,
            mapRemoteVisionNode,
          )
          await applyRows(
            visionEdgesRemote.data,
            db.visionEdges,
            mapRemoteVisionEdge,
          )
          await applyRows(
            manifestEntriesRemote.data,
            db.manifestEntries,
            mapRemoteManifestEntry,
          )
          await applyRows(
            affirmationsRemote.data,
            db.affirmations,
            mapRemoteAffirmation,
          )
        },
      )
    } finally {
      isApplyingRemote = false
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
