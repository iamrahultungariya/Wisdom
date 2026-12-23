export type AppModule =
  | 'home'
  | 'manifest'
  | 'schedule'
  | 'habits'
  | 'calendar'
  | 'watch_later'
  | 'money'
  | 'market'
  | 'bhakti'
  | 'profile'

export type EntryKind =
  | 'money'
  | 'schedule'
  | 'plan'
  | 'post'
  | 'watch_later'

export type TransactionType = 'credit' | 'debit'

export type AccountKind = 'bank' | 'cash'

export interface MoneyTransaction {
  id: string
  type: TransactionType
  /** Stored as integer paise to prevent floating-point rounding drift. */
  amountInPaise: number
  account: AccountKind
  note: string
  category: string
  /** ISO date string YYYY-MM-DD */
  date: string
  /** Optional link to a future calendar plan if this was settled from one */
  linkedPlanId?: string
  createdAt: number
  updatedAt?: number
}

export interface ScheduleBlock {
  id: string
  title: string
  /** ISO date string YYYY-MM-DD */
  date: string
  /** 24h format HH:mm, e.g. "09:30" */
  startTime: string
  durationMinutes?: number
  completed: boolean
  notes?: string
  /** Optional cross-module links */
  linkedPlanId?: string
  linkedWatchLaterId?: string
  linkedPostId?: string
  /** Epoch ms (UTC) when the reminder should fire */
  reminderAt?: number
  /** Minutes before startTime (0 = at start time) */
  reminderMinutesBefore?: number
  reminderSent?: boolean
  createdAt: number
  updatedAt?: number
}

export type PlanKind = 'event' | 'milestone' | 'expected_payment'

export interface CalendarPlan {
  id: string
  title: string
  /** ISO date string YYYY-MM-DD */
  date: string
  kind: PlanKind
  /** Optional expected amount in integer paise when kind === 'expected_payment' */
  expectedAmountInPaise?: number
  expectedType?: TransactionType
  completed: boolean
  notes?: string
  /** Optional cross-module links */
  linkedPlanId?: string
  linkedWatchLaterId?: string
  linkedPostId?: string
  /** Epoch ms (UTC) when the reminder should fire */
  reminderAt?: number
  /** Minutes before startTime (0 = at start time) */
  reminderMinutesBefore?: number
  reminderSent?: boolean
  createdAt: number
  updatedAt?: number
}

export type PostStatus = 'idea' | 'draft' | 'scheduled' | 'published'

export type PostPlatform =
  | 'x'
  | 'instagram'
  | 'youtube'
  | 'threads'
  | 'linkedin'
  | 'blog'
  | 'other'

export type SocialPlatform = 'instagram' | 'x' | 'youtube' | 'threads'

export interface SocialAccount {
  id: string
  platform: SocialPlatform
  profileUrl: string
  username: string
  displayName: string
  bio: string
  avatarUrl?: string
  bannerUrl?: string
  followersCount?: string
  postsCount?: string
  fetchedAt: number
  createdAt: number
  updatedAt: number
}

export interface PostItem {
  id: string
  title: string
  content: string
  status: PostStatus
  platform: PostPlatform
  /** ISO date string YYYY-MM-DD when scheduled or published */
  scheduledDate?: string
  /** Optional linked creator social account */
  socialAccountId?: string
  createdAt: number
  updatedAt: number
}


export type WatchLaterPlatform = 'youtube' | 'instagram' | 'x' | 'pinterest'

export interface WatchLaterPlaylist {
  id: string
  name: string
  category: string
  createdAt: number
  updatedAt: number
}

export interface WatchLaterItem {
  id: string
  url: string
  platform: WatchLaterPlatform
  title: string
  thumbnailUrl?: string
  /** Formatted duration for YouTube videos, e.g. "12:45" */
  duration?: string
  category: string
  playlistId?: string
  /** Optional personal note (e.g., why saved / who it's for) */
  note?: string
  watched: boolean
  createdAt: number
  updatedAt: number
}

/**
 * Bhakti Naam Jap notebook — strictly stores only notebookId, godName, and target.
 */
export interface BhaktiNotebook {
  notebookId: string
  godName: string
  target: number
}

export interface MediaBlobRecord {
  id: string
  mimeType: string
  blob: Blob
  sizeBytes: number
  durationMs?: number
  fileName: string
  createdAt: number
}

export interface MoneyCategoryRecord {
  id: string
  name: string
  icon: string
  createdAt: number
  updatedAt: number
}

export type HabitTimeOfDay = 'morning' | 'afternoon' | 'evening' | 'anytime'

export type HabitLogLevel = 'full' | 'lite' | 'skip'

export interface Habit {
  id: string
  title: string
  fullTarget: string
  liteTarget: string
  timeOfDay: HabitTimeOfDay
  illustration?: string
  archived?: boolean
  createdAt: number
  updatedAt: number
}

// ---------------------------------------------------------------------------
// 02. Manifest — Daily Manifestation Journal
// ---------------------------------------------------------------------------

export type ManifestMode = 'morning' | 'night' | 'free'

export type ManifestMethod =
  | 'scripting'
  | 'gratitude'
  | 'affirmations'
  | 'future_self'
  | 'intention'
  | 'reflection'
  | 'free_writing'

export interface ManifestPromptAnswer {
  id: string
  question: string
  answer: string
}

export interface ManifestEntry {
  id: string
  /** ISO date YYYY-MM-DD */
  date: string
  mode: ManifestMode
  method: ManifestMethod
  prompts: ManifestPromptAnswer[]
  body: string
  wordCount: number
  /** Epoch ms when a Future Self Letter unlocks */
  unlockAt?: number
  isLockedLetter?: boolean
  archivedAt?: number
  createdAt: number
  updatedAt: number
}

export interface AffirmationItem {
  id: string
  text: string
  category: string
  audioAssetId?: string
  isFavorite: boolean
  createdAt: number
  updatedAt: number
}

export interface HabitLog {
  id: string
  habitId: string
  date: string
  level: HabitLogLevel
  skipReason?: string
  createdAt: number
  updatedAt: number
}
