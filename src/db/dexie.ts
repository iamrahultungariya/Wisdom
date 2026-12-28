import Dexie, { type EntityTable } from 'dexie'
import type {
  BhaktiNotebook,
  MediaBlobRecord,
  MoneyCategoryRecord,
  MoneyTransaction,
  PostItem,
  SocialAccount,
  WatchLaterItem,
  WatchLaterPlaylist,
} from '../types/domain'

export type SyncTableName =
  | 'transactions'
  | 'money_categories'
  | 'social_accounts'
  | 'posts'
  | 'watch_later_playlists'
  | 'watch_later_items'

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
  socialAccounts!: EntityTable<SocialAccount, 'id'>
  posts!: EntityTable<PostItem, 'id'>
  watchLaterPlaylists!: EntityTable<WatchLaterPlaylist, 'id'>
  watchLaterItems!: EntityTable<WatchLaterItem, 'id'>
  bhaktiNotebooks!: EntityTable<BhaktiNotebook, 'notebookId'>
  deletedRecords!: EntityTable<DeletedRecord, 'key'>
  mediaBlobs!: EntityTable<MediaBlobRecord, 'id'>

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
    this.version(8).stores({
      youtubeScripts: null,
      visionBoards: null,
      visionNodes: null,
      visionEdges: null,
    })
    this.version(9).stores({
      habits: null,
      habitLogs: null,
      scheduleBlocks: null,
      calendarPlans: null,
      manifestEntries: null,
      affirmations: null,
    })
  }
}

export const db = new WisdomDatabase()
