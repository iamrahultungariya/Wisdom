import { db } from './dexie'
import { getSupabaseClient } from '../lib/supabase'
import type {
  CalendarPlan,
  MoneyTransaction,
  PostItem,
  ScheduleBlock,
} from '../types/domain'

export type SyncStatus =
  | { state: 'local_only' }
  | { state: 'syncing' }
  | { state: 'synced'; lastSyncedAt: number }
  | { state: 'error'; message: string }

/**
 * Pulls user records from Supabase into local Dexie IndexedDB when configured
 * and authenticated. Safe no-op in local-only mode.
 */
export async function syncWithSupabase(): Promise<SyncStatus> {
  const supabase = getSupabaseClient()
  if (!supabase) {
    return { state: 'local_only' }
  }

  const { data: userData, error: authError } = await supabase.auth.getUser()
  if (authError || !userData.user) {
    return {
      state: 'error',
      message: authError?.message ?? 'Sign in required for cloud sync',
    }
  }

  const userId = userData.user.id

  const [txLocal, scheduleLocal, plansLocal, postsLocal] = await Promise.all([
    db.transactions.toArray(),
    db.scheduleBlocks.toArray(),
    db.calendarPlans.toArray(),
    db.posts.toArray(),
  ])

  const upsertResults = await Promise.all([
    txLocal.length > 0
      ? supabase.from('transactions').upsert(
          txLocal.map((item) => ({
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
          })),
        )
      : Promise.resolve({ error: null }),
    scheduleLocal.length > 0
      ? supabase.from('schedule_blocks').upsert(
          scheduleLocal.map((item) => ({
            id: item.id,
            user_id: userId,
            title: item.title,
            date: item.date,
            start_time: item.startTime,
            duration_minutes: item.durationMinutes,
            completed: item.completed,
            notes: item.notes ?? null,
            created_at: item.createdAt,
          })),
        )
      : Promise.resolve({ error: null }),
    plansLocal.length > 0
      ? supabase.from('calendar_plans').upsert(
          plansLocal.map((item) => ({
            id: item.id,
            user_id: userId,
            title: item.title,
            date: item.date,
            kind: item.kind,
            expected_amount_in_paise: item.expectedAmountInPaise ?? null,
            expected_type: item.expectedType ?? null,
            completed: item.completed,
            notes: item.notes ?? null,
            created_at: item.createdAt,
          })),
        )
      : Promise.resolve({ error: null }),
    postsLocal.length > 0
      ? supabase.from('posts').upsert(
          postsLocal.map((item) => ({
            id: item.id,
            user_id: userId,
            title: item.title,
            content: item.content,
            status: item.status,
            platform: item.platform,
            scheduled_date: item.scheduledDate ?? null,
            created_at: item.createdAt,
            updated_at: item.updatedAt,
          })),
        )
      : Promise.resolve({ error: null }),
  ])

  const firstError = upsertResults.find((res) => res.error !== null)?.error
  if (firstError) {
    return { state: 'error', message: firstError.message }
  }

  // Pull latest remote snapshot
  const [txRemote, scheduleRemote, plansRemote, postsRemote] = await Promise.all([
    supabase.from('transactions').select('*').eq('user_id', userId),
    supabase.from('schedule_blocks').select('*').eq('user_id', userId),
    supabase.from('calendar_plans').select('*').eq('user_id', userId),
    supabase.from('posts').select('*').eq('user_id', userId),
  ])

  if (txRemote.error || scheduleRemote.error || plansRemote.error || postsRemote.error) {
    const err =
      txRemote.error ??
      scheduleRemote.error ??
      plansRemote.error ??
      postsRemote.error
    return { state: 'error', message: err?.message ?? 'Sync fetch failed' }
  }

  await db.transaction(
    'rw',
    [db.transactions, db.scheduleBlocks, db.calendarPlans, db.posts],
    async () => {
      if (txRemote.data) {
        const mapped: MoneyTransaction[] = txRemote.data.map((r) => ({
          id: String(r.id),
          type: r.type,
          amountInPaise: Number(r.amount_in_paise),
          account: r.account,
          note: String(r.note),
          category: String(r.category),
          date: String(r.date),
          linkedPlanId: r.linked_plan_id ? String(r.linked_plan_id) : undefined,
          createdAt: Number(r.created_at),
        }))
        await db.transactions.bulkPut(mapped)
      }
      if (scheduleRemote.data) {
        const mapped: ScheduleBlock[] = scheduleRemote.data.map((r) => ({
          id: String(r.id),
          title: String(r.title),
          date: String(r.date),
          startTime: String(r.start_time),
          durationMinutes: Number(r.duration_minutes),
          completed: Boolean(r.completed),
          notes: r.notes ? String(r.notes) : undefined,
          createdAt: Number(r.created_at),
        }))
        await db.scheduleBlocks.bulkPut(mapped)
      }
      if (plansRemote.data) {
        const mapped: CalendarPlan[] = plansRemote.data.map((r) => ({
          id: String(r.id),
          title: String(r.title),
          date: String(r.date),
          kind: r.kind,
          expectedAmountInPaise: r.expected_amount_in_paise
            ? Number(r.expected_amount_in_paise)
            : undefined,
          expectedType: r.expected_type ?? undefined,
          completed: Boolean(r.completed),
          notes: r.notes ? String(r.notes) : undefined,
          createdAt: Number(r.created_at),
        }))
        await db.calendarPlans.bulkPut(mapped)
      }
      if (postsRemote.data) {
        const mapped: PostItem[] = postsRemote.data.map((r) => ({
          id: String(r.id),
          title: String(r.title),
          content: String(r.content),
          status: r.status,
          platform: r.platform,
          scheduledDate: r.scheduled_date ? String(r.scheduled_date) : undefined,
          createdAt: Number(r.created_at),
          updatedAt: Number(r.updated_at),
        }))
        await db.posts.bulkPut(mapped)
      }
    },
  )

  return { state: 'synced', lastSyncedAt: Date.now() }
}
