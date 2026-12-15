import Dexie, { type EntityTable } from 'dexie'
import type {
  AffirmationItem,
  BhaktiNotebook,
  CalendarPlan,
  Habit,
  HabitLog,
  ManifestEntry,
  MediaBlobRecord,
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
} from '../types/domain'

export type SyncTableName =
  | 'transactions'
  | 'money_categories'
  | 'habits'
  | 'habit_logs'
  | 'schedule_blocks'
  | 'calendar_plans'
  | 'social_accounts'
  | 'posts'
  | 'youtube_scripts'
  | 'watch_later_playlists'
  | 'watch_later_items'
  | 'vision_boards'
  | 'vision_nodes'
  | 'vision_edges'
  | 'manifest_entries'
  | 'affirmations'

export interface DeletedRecord {
  /** Composite key `${table}:${id}` */
  key: string
  table: SyncTableName
  id: string
  deletedAt: number
}

class WisdomDatabase extends Dexie {
  transactions!: EntityTable<MoneyTransaction, 'id'>
  moneyCategories!: EntityTable<MoneyCategoryRecord, 'id'>
  habits!: EntityTable<Habit, 'id'>
  habitLogs!: EntityTable<HabitLog, 'id'>
  scheduleBlocks!: EntityTable<ScheduleBlock, 'id'>
  calendarPlans!: EntityTable<CalendarPlan, 'id'>
  socialAccounts!: EntityTable<SocialAccount, 'id'>
  posts!: EntityTable<PostItem, 'id'>
  youtubeScripts!: EntityTable<YouTubeScript, 'id'>
  watchLaterPlaylists!: EntityTable<WatchLaterPlaylist, 'id'>
  watchLaterItems!: EntityTable<WatchLaterItem, 'id'>
  bhaktiNotebooks!: EntityTable<BhaktiNotebook, 'notebookId'>
  deletedRecords!: EntityTable<DeletedRecord, 'key'>
  mediaBlobs!: EntityTable<MediaBlobRecord, 'id'>
  visionBoards!: EntityTable<VisionBoard, 'id'>
  visionNodes!: EntityTable<VisionNode, 'id'>
  visionEdges!: EntityTable<VisionEdge, 'id'>
  manifestEntries!: EntityTable<ManifestEntry, 'id'>
  affirmations!: EntityTable<AffirmationItem, 'id'>

  constructor() {
    super('wisdom_personal_os')
    this.version(1).stores({
      transactions: 'id, date, type, account, category, createdAt',
      scheduleBlocks: 'id, date, startTime, completed, createdAt',
      calendarPlans: 'id, date, kind, completed, createdAt',
      posts: 'id, status, platform, scheduledDate, updatedAt, createdAt',
    })
    this.version(2).stores({
      transactions: 'id, date, type, account, category, createdAt, updatedAt',
      scheduleBlocks: 'id, date, startTime, completed, createdAt, updatedAt',
      calendarPlans: 'id, date, kind, completed, createdAt, updatedAt',
      socialAccounts: 'id, platform, username, fetchedAt, updatedAt, createdAt',
      posts:
        'id, status, platform, scheduledDate, socialAccountId, updatedAt, createdAt',
      deletedRecords: 'key, table, id, deletedAt',
    })
    this.version(3).stores({
      transactions: 'id, date, type, account, category, createdAt, updatedAt',
      scheduleBlocks: 'id, date, startTime, completed, createdAt, updatedAt',
      calendarPlans: 'id, date, kind, completed, createdAt, updatedAt',
      socialAccounts: 'id, platform, username, fetchedAt, updatedAt, createdAt',
      posts:
        'id, status, platform, scheduledDate, socialAccountId, updatedAt, createdAt',
      youtubeScripts:
        'id, status, scheduledDate, socialAccountId, updatedAt, createdAt',
      deletedRecords: 'key, table, id, deletedAt',
    })
    this.version(4).stores({
      transactions: 'id, date, type, account, category, createdAt, updatedAt',
      scheduleBlocks: 'id, date, startTime, completed, createdAt, updatedAt',
      calendarPlans: 'id, date, kind, completed, createdAt, updatedAt',
      socialAccounts: 'id, platform, username, fetchedAt, updatedAt, createdAt',
      posts:
        'id, status, platform, scheduledDate, socialAccountId, updatedAt, createdAt',
      youtubeScripts:
        'id, status, scheduledDate, socialAccountId, updatedAt, createdAt',
      watchLaterPlaylists: 'id, category, name, updatedAt, createdAt',
      watchLaterItems:
        'id, platform, category, playlistId, watched, updatedAt, createdAt',
      deletedRecords: 'key, table, id, deletedAt',
    })
    this.version(5).stores({
      transactions: 'id, date, type, account, category, createdAt, updatedAt',
      scheduleBlocks:
        'id, date, startTime, completed, linkedPlanId, linkedWatchLaterId, createdAt, updatedAt',
      calendarPlans: 'id, date, kind, completed, createdAt, updatedAt',
      socialAccounts: 'id, platform, username, fetchedAt, updatedAt, createdAt',
      posts:
        'id, status, platform, scheduledDate, socialAccountId, updatedAt, createdAt',
      youtubeScripts:
        'id, status, scheduledDate, socialAccountId, updatedAt, createdAt',
      watchLaterPlaylists: 'id, category, name, updatedAt, createdAt',
      watchLaterItems:
        'id, platform, category, playlistId, watched, updatedAt, createdAt',
      bhaktiNotebooks: 'notebookId',
      deletedRecords: 'key, table, id, deletedAt',
    })
    this.version(6).stores({
      transactions: 'id, date, type, account, category, createdAt, updatedAt',
      scheduleBlocks:
        'id, date, startTime, completed, linkedPlanId, linkedWatchLaterId, createdAt, updatedAt',
      calendarPlans: 'id, date, kind, completed, createdAt, updatedAt',
      socialAccounts: 'id, platform, username, fetchedAt, updatedAt, createdAt',
      posts:
        'id, status, platform, scheduledDate, socialAccountId, updatedAt, createdAt',
      youtubeScripts:
        'id, status, scheduledDate, socialAccountId, updatedAt, createdAt',
      watchLaterPlaylists: 'id, category, name, updatedAt, createdAt',
      watchLaterItems:
        'id, platform, category, playlistId, watched, updatedAt, createdAt',
      bhaktiNotebooks: 'notebookId',
      deletedRecords: 'key, table, id, deletedAt',
      mediaBlobs: 'id, mimeType, createdAt',
      visionBoards: 'id, category, updatedAt, createdAt',
      visionNodes:
        'id, boardId, type, timelineStage, archivedAt, updatedAt, createdAt',
      visionEdges: 'id, boardId, fromNodeId, toNodeId, createdAt',
      manifestEntries:
        'id, date, mode, method, unlockAt, archivedAt, updatedAt, createdAt',
      affirmations: 'id, category, isFavorite, updatedAt, createdAt',
    })
    this.version(7).stores({
      transactions: 'id, date, type, account, category, createdAt, updatedAt',
      moneyCategories: 'id, name, createdAt, updatedAt',
      habits: 'id, timeOfDay, archived, createdAt, updatedAt',
      habitLogs: 'id, habitId, date, level, createdAt, updatedAt',
      scheduleBlocks:
        'id, date, startTime, completed, linkedPlanId, linkedWatchLaterId, createdAt, updatedAt',
      calendarPlans: 'id, date, kind, completed, createdAt, updatedAt',
      socialAccounts: 'id, platform, username, fetchedAt, updatedAt, createdAt',
      posts:
        'id, status, platform, scheduledDate, socialAccountId, updatedAt, createdAt',
      youtubeScripts:
        'id, status, scheduledDate, socialAccountId, updatedAt, createdAt',
      watchLaterPlaylists: 'id, category, name, updatedAt, createdAt',
      watchLaterItems:
        'id, platform, category, playlistId, watched, updatedAt, createdAt',
      bhaktiNotebooks: 'notebookId',
      deletedRecords: 'key, table, id, deletedAt',
      mediaBlobs: 'id, mimeType, createdAt',
      visionBoards: 'id, category, updatedAt, createdAt',
      visionNodes:
        'id, boardId, type, timelineStage, archivedAt, updatedAt, createdAt',
      visionEdges: 'id, boardId, fromNodeId, toNodeId, createdAt',
      manifestEntries:
        'id, date, mode, method, unlockAt, archivedAt, updatedAt, createdAt',
      affirmations: 'id, category, isFavorite, updatedAt, createdAt',
    })
  }
}

export const db = new WisdomDatabase()
