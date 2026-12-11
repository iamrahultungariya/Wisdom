import Dexie, { type EntityTable } from 'dexie'
import type {
  BhaktiNotebook,
  CalendarPlan,
  MoneyTransaction,
  PostItem,
  ScheduleBlock,
  SocialAccount,
  WatchLaterItem,
  WatchLaterPlaylist,
  YouTubeScript,
} from '../types/domain'

export type SyncTableName =
  | 'transactions'
  | 'schedule_blocks'
  | 'calendar_plans'
  | 'social_accounts'
  | 'posts'
  | 'youtube_scripts'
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
  scheduleBlocks!: EntityTable<ScheduleBlock, 'id'>
  calendarPlans!: EntityTable<CalendarPlan, 'id'>
  socialAccounts!: EntityTable<SocialAccount, 'id'>
  posts!: EntityTable<PostItem, 'id'>
  youtubeScripts!: EntityTable<YouTubeScript, 'id'>
  watchLaterPlaylists!: EntityTable<WatchLaterPlaylist, 'id'>
  watchLaterItems!: EntityTable<WatchLaterItem, 'id'>
  bhaktiNotebooks!: EntityTable<BhaktiNotebook, 'notebookId'>
  deletedRecords!: EntityTable<DeletedRecord, 'key'>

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
  }
}

export const db = new WisdomDatabase()
