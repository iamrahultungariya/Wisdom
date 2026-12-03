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
  startTime: z.string().regex(timeRegex, 'Invalid time format (HH:mm)'),
  durationMinutes: z.number().int().min(5).max(720),
  notes: z.string().trim().max(300).optional(),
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
  platform: z.enum(['x', 'linkedin', 'youtube', 'blog', 'other']),
  scheduledDate: z.string().regex(isoDateRegex).optional(),
})

export type MoneyEntryInput = z.infer<typeof moneyEntrySchema>
export type ScheduleEntryInput = z.infer<typeof scheduleEntrySchema>
export type PlanEntryInput = z.infer<typeof planEntrySchema>
export type PostEntryInput = z.infer<typeof postEntrySchema>
