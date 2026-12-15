import { z } from 'zod'

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/

export const moneyEntrySchema = z.object({
  type: z.enum(['credit', 'debit']),
  amountInPaise: z.number().int().positive('Amount must be greater than zero'),
  account: z.enum(['bank', 'cash']),
  note: z.string().trim().min(1, 'Short note is required').max(140),
  category: z.string().trim().min(1).max(40),
  date: z.string().regex(isoDateRegex, 'Invalid date format (YYYY-MM-DD)'),
})

export const scheduleEntrySchema = z.object({
  title: z.string().trim().min(1, 'Task title is required').max(120),
  date: z.string().regex(isoDateRegex, 'Invalid date format'),
  startTime: z
    .string()
    .regex(timeRegex, 'Enter a valid time with 2-digit minutes (00–59)'),
  durationMinutes: z.number().int().min(5).max(720).optional(),
  notes: z.string().trim().max(300).optional(),
  linkedPlanId: z.string().trim().min(1).optional(),
  linkedWatchLaterId: z.string().trim().min(1).optional(),
  linkedPostId: z.string().trim().min(1).optional(),
})

export const planEntrySchema = z.object({
  title: z.string().trim().min(1, 'Plan title is required').max(120),
  date: z.string().regex(isoDateRegex, 'Invalid date format'),
  kind: z.enum(['event', 'milestone', 'expected_payment']),
  expectedAmountInPaise: z.number().int().positive().optional(),
  expectedType: z.enum(['credit', 'debit']).optional(),
  notes: z.string().trim().max(300).optional(),
})

export const postEntrySchema = z.object({
  title: z.string().trim().min(1, 'Post title is required').max(160),
  content: z.string().trim().max(10000),
  status: z.enum(['idea', 'draft', 'scheduled', 'published']),
  platform: z.enum([
    'x',
    'instagram',
    'youtube',
    'threads',
    'linkedin',
    'blog',
    'other',
  ]),
  scheduledDate: z.string().regex(isoDateRegex).optional(),
  socialAccountId: z.string().trim().min(1).optional(),
})

export const socialAccountSchema = z.object({
  platform: z.enum(['instagram', 'x', 'youtube', 'threads']),
  profileUrl: z.string().trim().url('Enter a valid profile URL'),
  username: z.string().trim().min(1, 'Username is required').max(80),
  displayName: z.string().trim().min(1, 'Display name is required').max(120),
  bio: z.string().trim().max(600),
  avatarUrl: z.string().trim().url().optional().or(z.literal('')),
  bannerUrl: z.string().trim().url().optional().or(z.literal('')),
  followersCount: z.string().trim().max(40).optional(),
  postsCount: z.string().trim().max(40).optional(),
})

export const youtubeTimestampSchema = z.object({
  id: z.string().min(1),
  time: z
    .string()
    .trim()
    .regex(/^(\d{1,2}:)?[0-5]?\d:[0-5]\d$/, 'Use MM:SS or HH:MM:SS'),
  label: z.string().trim().min(1, 'Chapter label required').max(120),
})

export const youtubeScriptSchema = z.object({
  title: z.string().trim().min(1, 'Video title is required').max(100),
  description: z.string().trim().max(5000),
  script: z.string().trim().max(50000),
  timestamps: z.array(youtubeTimestampSchema),
  status: z.enum([
    'idea',
    'scripting',
    'filming',
    'editing',
    'scheduled',
    'published',
  ]),
  scheduledDate: z.string().regex(isoDateRegex).optional(),
  socialAccountId: z.string().trim().min(1).optional(),
})

export type MoneyEntryInput = z.infer<typeof moneyEntrySchema>
export type ScheduleEntryInput = z.infer<typeof scheduleEntrySchema>
export type PlanEntryInput = z.infer<typeof planEntrySchema>
export type PostEntryInput = z.infer<typeof postEntrySchema>
export type SocialAccountInput = z.infer<typeof socialAccountSchema>
export type YouTubeScriptInput = z.infer<typeof youtubeScriptSchema>

export const watchLaterPlaylistSchema = z.object({
  name: z.string().trim().min(1, 'Playlist name is required').max(80),
  category: z.string().trim().min(1, 'Category is required').max(50),
})

export const watchLaterItemSchema = z.object({
  url: z
    .string()
    .trim()
    .url('Enter a valid YouTube, Instagram, X, or Pinterest link'),
  platform: z.enum(['youtube', 'instagram', 'x', 'pinterest']),
  title: z.string().trim().min(1, 'Title is required').max(200),
  thumbnailUrl: z
    .string()
    .trim()
    .refine(
      (val) =>
        val === '' || /^https?:\/\//i.test(val) || /^data:image\//i.test(val),
      'Invalid thumbnail URL',
    )
    .optional(),
  duration: z.string().trim().max(24).optional(),
  category: z.string().trim().min(1, 'Category is required').max(50),
  playlistId: z.string().trim().optional(),
  note: z.string().trim().max(600).optional(),
  watched: z.boolean().default(false),
})

export type WatchLaterPlaylistInput = z.infer<typeof watchLaterPlaylistSchema>
export type WatchLaterItemInput = z.infer<typeof watchLaterItemSchema>

export const bhaktiNotebookSchema = z.object({
  godName: z.string().trim().min(1, 'God name is required').max(80),
  target: z
    .number()
    .int('Target must be a whole number')
    .min(1, 'Target must be at least 1')
    .max(1008, 'Target cannot exceed 1008'),
})

export type BhaktiNotebookInput = z.infer<typeof bhaktiNotebookSchema>

export const habitSchema = z.object({
  title: z.string().trim().min(1, 'Habit title is required').max(80),
  fullTarget: z.string().trim().min(1, 'Full target is required').max(80),
  liteTarget: z.string().trim().min(1, 'Lite target is required').max(80),
  timeOfDay: z.enum(['morning', 'afternoon', 'evening', 'anytime']),
})

export type HabitInput = z.infer<typeof habitSchema>
