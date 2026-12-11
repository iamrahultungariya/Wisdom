import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  CalendarIcon,
  CheckIcon,
  EditIcon,
  PlusIcon,
  TrashIcon,
} from '../../components/icons/Icons'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ConfirmDeleteDialog } from '../../components/ui/ConfirmDeleteDialog'
import { DatePicker } from '../../components/ui/DatePicker'
import { Dialog } from '../../components/ui/Dialog'
import { RowActionMenu } from '../../components/ui/RowActionMenu'
import { Select } from '../../components/ui/Select'
import { db } from '../../db/dexie'
import { formatPaise, parseRupeesToPaise } from '../../lib/money'
import { planEntrySchema } from '../../lib/schemas'
import { useAppStore } from '../../store/useAppStore'
import type {
  CalendarPlan,
  MoneyTransaction,
  PlanKind,
  PostItem,
  ScheduleBlock,
  TransactionType,
} from '../../types/domain'

type CalendarQueryState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | {
      status: 'ready'
      plans: CalendarPlan[]
      posts: PostItem[]
      blocks: ScheduleBlock[]
    }

const LOADING_STATE: CalendarQueryState = { status: 'loading' }
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const PLAN_KIND_OPTIONS: Array<{ value: PlanKind; label: string }> = [
  { value: 'event', label: 'Event' },
  { value: 'milestone', label: 'Milestone' },
  { value: 'expected_payment', label: 'Expected payment' },
]

const DIRECTION_OPTIONS: Array<{ value: TransactionType; label: string }> = [
  { value: 'credit', label: '+ Inflow' },
  { value: 'debit', label: '- Outflow' },
]

const inputClass =
  'w-full h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100'

function getTodayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function CalendarView() {
  const selectedDate = useAppStore((s) => s.selectedDate)
  const setSelectedDate = useAppStore((s) => s.setSelectedDate)
  const setActiveModule = useAppStore((s) => s.setActiveModule)
  const setPendingLinkedPlan = useAppStore((s) => s.setPendingLinkedPlan)

  const [monthCursor, setMonthCursor] = useState<Date>(() => {
    try {
      return startOfMonth(parseISO(selectedDate))
    } catch {
      return startOfMonth(new Date())
    }
  })
  const [retryTick, setRetryTick] = useState(0)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<CalendarPlan | null>(null)
  const [deletingPlan, setDeletingPlan] = useState<CalendarPlan | null>(null)
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(null)

  const rawState = useLiveQuery<CalendarQueryState>(async () => {
    try {
      const [plans, posts, blocks] = await Promise.all([
        db.calendarPlans.toArray(),
        db.posts.toArray(),
        db.scheduleBlocks.toArray(),
      ])
      return { status: 'ready', plans, posts, blocks }
    } catch (err) {
      return {
        status: 'error',
        message:
          err instanceof Error ? err.message : 'Failed to load calendar data.',
      }
    }
  }, [retryTick])

  const state = rawState ?? LOADING_STATE

  const retry = useCallback(() => {
    setRetryTick((t) => t + 1)
  }, [])

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(monthCursor), { weekStartsOn: 1 })
    const end = endOfWeek(endOfMonth(monthCursor), { weekStartsOn: 1 })
    return eachDayOfInterval({ start, end })
  }, [monthCursor])

  const dayIndex = useMemo(() => {
    const map = new Map<
      string,
      { plans: CalendarPlan[]; posts: PostItem[]; blocks: ScheduleBlock[] }
    >()
    if (state.status !== 'ready') return map

    const ensure = (iso: string) => {
      let entry = map.get(iso)
      if (!entry) {
        entry = { plans: [], posts: [], blocks: [] }
        map.set(iso, entry)
      }
      return entry
    }

    for (const p of state.plans) ensure(p.date).plans.push(p)
    for (const post of state.posts) {
      if (post.scheduledDate) ensure(post.scheduledDate).posts.push(post)
    }
    for (const b of state.blocks) ensure(b.date).blocks.push(b)

    return map
  }, [state])

  const selectedDayData = dayIndex.get(selectedDate) ?? {
    plans: [],
    posts: [],
    blocks: [],
  }

  const todayIso = getTodayIso()

  const monthStats = useMemo(() => {
    let plans = 0
    let payments = 0
    let posts = 0
    for (const day of calendarDays) {
      if (!isSameMonth(day, monthCursor)) continue
      const data = dayIndex.get(format(day, 'yyyy-MM-dd'))
      if (!data) continue
      for (const p of data.plans) {
        if (p.kind === 'expected_payment') payments += 1
        else plans += 1
      }
      posts += data.posts.length
    }
    return { plans, payments, posts }
  }, [calendarDays, monthCursor, dayIndex])

  async function togglePlan(plan: CalendarPlan) {
    await db.calendarPlans.update(plan.id, { completed: !plan.completed })
  }

  async function confirmDelete(plan: CalendarPlan) {
    await db.calendarPlans.delete(plan.id)
    toast(`Removed plan "${plan.title}"`, {
      description: plan.date,
      action: {
        label: 'Undo',
        onClick: () => {
          void db.calendarPlans.put(plan)
        },
      },
    })
  }

  async function settleExpectedPayment(plan: CalendarPlan) {
    if (!plan.expectedAmountInPaise) return
    const txId = crypto.randomUUID()
    const txType = plan.expectedType ?? 'credit'
    const tx: MoneyTransaction = {
      id: txId,
      type: txType,
      amountInPaise: plan.expectedAmountInPaise,
      account: 'bank',
      note: plan.title,
      category: 'Planned',
      date: plan.date,
      linkedPlanId: plan.id,
      createdAt: Date.now(),
    }

    await db.transaction('rw', [db.transactions, db.calendarPlans], async () => {
      await db.transactions.add(tx)
      await db.calendarPlans.update(plan.id, { completed: true })
    })

    toast.success(`Settled "${plan.title}" to Money Ledger`, {
      description: `${formatPaise(tx.amountInPaise, { sign: tx.type })} · Bank`,
      action: {
        label: 'Undo',
        onClick: () => {
          void db.transaction(
            'rw',
            [db.transactions, db.calendarPlans],
            async () => {
              await db.transactions.delete(txId)
              await db.calendarPlans.update(plan.id, { completed: false })
            },
          )
        },
      },
    })
  }

  function handleJumpToday() {
    const today = new Date()
    setMonthCursor(startOfMonth(today))
    setSelectedDate(getTodayIso())
  }

  function openAddModal() {
    setEditingPlan(null)
    setModalOpen(true)
  }

  function openEditModal(plan: CalendarPlan) {
    setEditingPlan(plan)
    setModalOpen(true)
  }

  let selectedDateLabel = selectedDate
  try {
    selectedDateLabel = format(parseISO(selectedDate), 'EEEE, dd MMM yyyy')
  } catch {
    selectedDateLabel = selectedDate
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] leading-[1.1] text-[#1C1C1C]">
            Calendar &amp; Plans
          </h1>
          <p className="mt-1.5 text-sm text-[#575754]">
            Future milestones, scheduled posts, and expected payments.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleJumpToday}>
            Today
          </Button>
          <Button variant="primary" size="sm" onClick={openAddModal}>
            <PlusIcon size={14} />
            <span>Add Plan</span>
          </Button>
        </div>
      </div>

      {state.status === 'error' && (
        <div
          role="alert"
          className="rounded-[12px] border border-[#BE123C]/25 bg-[#BE123C]/5 p-6 text-center"
        >
          <p className="text-sm font-medium text-[#1C1C1C]">
            Unable to load calendar
          </p>
          <p className="mt-1 text-xs text-[#575754]">{state.message}</p>
          <div className="mt-4">
            <Button variant="secondary" size="sm" onClick={retry}>
              Retry
            </Button>
          </div>
        </div>
      )}

      {/* Month Grid */}
      <section
        aria-label="Month calendar"
        className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] overflow-hidden surface-specular"
      >
        <div className="px-4 py-3 bg-[#EEF0F2] border-b border-[#DADDD8] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center rounded-[6px] border border-[#DADDD8] bg-[#FAFAFF] p-0.5">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setMonthCursor((d) => subMonths(d, 1))}
                className="h-6 w-6 inline-flex items-center justify-center rounded-[4px] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#EEF0F2] transition-colors cursor-pointer"
              >
                <span aria-hidden="true" className="text-xs font-semibold">
                  ‹
                </span>
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setMonthCursor((d) => addMonths(d, 1))}
                className="h-6 w-6 inline-flex items-center justify-center rounded-[4px] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#EEF0F2] transition-colors cursor-pointer"
              >
                <span aria-hidden="true" className="text-xs font-semibold">
                  ›
                </span>
              </button>
            </div>
            <h2 className="text-sm font-semibold tracking-[-0.015em] text-[#1C1C1C]">
              {format(monthCursor, 'MMMM yyyy')}
            </h2>
            {(monthStats.plans > 0 ||
              monthStats.payments > 0 ||
              monthStats.posts > 0) && (
              <span className="hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#FAFAFF] border border-[#DADDD8] text-[10px] font-medium text-[#575754] tabular-nums">
                {monthStats.plans > 0 && <span>{monthStats.plans} plans</span>}
                {monthStats.payments > 0 && (
                  <span>
                    {monthStats.plans > 0 ? '· ' : ''}
                    {monthStats.payments} pay
                  </span>
                )}
                {monthStats.posts > 0 && (
                  <span>
                    {monthStats.plans > 0 || monthStats.payments > 0 ? '· ' : ''}
                    {monthStats.posts} posts
                  </span>
                )}
              </span>
            )}
          </div>
          <div className="hidden sm:flex items-center gap-3 text-[11px] text-[#575754]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#1D4ED8]" />
              Plan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#15803D]" />
              Payment
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#B45309]" />
              Post
            </span>
          </div>
        </div>

        <div className="grid grid-cols-7 border-b border-[#DADDD8] bg-[#EEF0F2]/50">
          {WEEKDAYS.map((day, idx) => (
            <div
              key={day}
              className={[
                'py-2 text-center text-[11px] font-medium border-r last:border-r-0 border-[#DADDD8]',
                idx >= 5 ? 'text-[#575754]/80' : 'text-[#575754]',
              ].join(' ')}
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {calendarDays.map((day, idx) => {
            const iso = format(day, 'yyyy-MM-dd')
            const inMonth = isSameMonth(day, monthCursor)
            const isSelected = iso === selectedDate
            const isToday = iso === todayIso
            const isWeekend = idx % 7 >= 5
            const data = dayIndex.get(iso)
            const hasPayment = data?.plans.some(
              (p) => p.kind === 'expected_payment',
            )
            const hasPlan = data?.plans.some(
              (p) => p.kind !== 'expected_payment',
            )
            const hasPost = (data?.posts.length ?? 0) > 0
            const blockCount = data?.blocks.length ?? 0

            const previewItems: Array<{
              id: string
              label: string
              dotClass: string
              bgClass: string
              done?: boolean
            }> = []
            if (data) {
              for (const p of data.plans) {
                previewItems.push({
                  id: p.id,
                  label: p.title,
                  dotClass:
                    p.kind === 'expected_payment'
                      ? 'bg-[#15803D]'
                      : 'bg-[#1D4ED8]',
                  bgClass:
                    p.kind === 'expected_payment'
                      ? 'bg-[#15803D]/10 text-[#15803D]'
                      : 'bg-[#1D4ED8]/10 text-[#1D4ED8]',
                  done: p.completed,
                })
              }
              for (const post of data.posts) {
                previewItems.push({
                  id: post.id,
                  label: post.title,
                  dotClass: 'bg-[#B45309]',
                  bgClass: 'bg-[#B45309]/10 text-[#B45309]',
                })
              }
            }
            const visiblePreview = previewItems.slice(0, 2)
            const extraCount = Math.max(0, previewItems.length - 2)

            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDate(iso)}
                className={[
                  'min-h-[68px] sm:min-h-[96px] p-1.5 sm:p-2 text-left border-b border-r border-[#DADDD8] [&:nth-child(7n)]:border-r-0',
                  'flex flex-col justify-between transition-colors duration-100 cursor-pointer relative',
                  isSelected
                    ? 'bg-[#ECEBE4]/85 ring-1 ring-inset ring-[#1C1C1C]'
                    : inMonth
                      ? isWeekend
                        ? 'bg-[#EEF0F2]/30 hover:bg-[#EEF0F2]/75'
                        : 'bg-[#FAFAFF] hover:bg-[#EEF0F2]/70'
                      : 'bg-[#EEF0F2]/45 text-[#575754]/55 hover:bg-[#EEF0F2]/70',
                ].join(' ')}
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <span
                    className={[
                      'inline-flex items-center justify-center h-6 w-6 rounded-[6px] text-xs font-medium tabular-nums',
                      isToday
                        ? 'bg-[#1C1C1C] text-[#FAFAFF] font-semibold'
                        : isSelected
                          ? 'text-[#1C1C1C] font-semibold'
                          : inMonth
                            ? 'text-[#1C1C1C]'
                            : 'text-[#575754]/55',
                    ].join(' ')}
                  >
                    {format(day, 'd')}
                  </span>

                  {blockCount > 0 && (
                    <span
                      title={`${blockCount} schedule task${blockCount === 1 ? '' : 's'}`}
                      className="px-1.5 py-0.2 rounded-[4px] bg-[#EEF0F2] border border-[#DADDD8] text-[9px] font-medium text-[#575754] tabular-nums"
                    >
                      {blockCount}t
                    </span>
                  )}
                </div>

                {/* Desktop/Tablet compact event chips */}
                {visiblePreview.length > 0 && (
                  <div className="hidden sm:flex flex-col gap-0.5 mt-1 w-full min-w-0">
                    {visiblePreview.map((item) => (
                      <div
                        key={item.id}
                        className={[
                          'flex items-center gap-1 px-1 py-0.5 rounded-[4px] text-[10px] leading-tight font-medium truncate',
                          item.bgClass,
                          item.done ? 'opacity-60 line-through' : '',
                        ].join(' ')}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full shrink-0 ${item.dotClass}`}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>
                    ))}
                    {extraCount > 0 && (
                      <span className="text-[9px] font-medium text-[#575754] pl-1 tabular-nums">
                        +{extraCount} more
                      </span>
                    )}
                  </div>
                )}

                {/* Mobile indicator dots */}
                <div className="flex sm:hidden items-center gap-1 mt-1">
                  {hasPlan && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                  )}
                  {hasPayment && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
                  )}
                  {hasPost && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#B45309]" />
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* Selected Day Cross-Linked Detail Panel */}
      <section
        aria-label="Selected day details"
        className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] surface-specular"
      >
        <div className="px-4 py-3.5 bg-[#EEF0F2] border-b border-[#DADDD8] rounded-t-[12px] flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#575754]">Selected Date</p>
            <h3 className="text-sm font-semibold text-[#1C1C1C] tabular-nums">
              {selectedDateLabel}
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setActiveModule('schedule')}
            >
              Open Schedule ({selectedDayData.blocks.length})
            </Button>
            <Button variant="primary" size="sm" onClick={openAddModal}>
              <PlusIcon size={14} />
              <span>Add Plan</span>
            </Button>
          </div>
        </div>

        {state.status === 'loading' ? (
          <div className="p-6 text-xs text-[#575754]">
            Loading day details...
          </div>
        ) : selectedDayData.plans.length === 0 &&
          selectedDayData.posts.length === 0 ? (
          <div className="p-8 text-center">
            <div className="mx-auto h-8 w-8 rounded-[8px] bg-[#EEF0F2] border border-[#DADDD8] flex items-center justify-center text-[#575754]">
              <CalendarIcon size={16} />
            </div>
            <p className="mt-2.5 text-sm font-medium text-[#1C1C1C]">
              No plans or scheduled posts on this date
            </p>
            <p className="mt-1 text-xs text-[#575754]">
              Click Add Plan above to schedule an event, milestone, or expected
              payment.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#DADDD8]">
            {selectedDayData.plans.map((plan) => {
              const isExpanded = expandedPlanId === plan.id
              const linkedTasks = selectedDayData.blocks.filter(
                (b) => b.linkedPlanId === plan.id,
              )
              const completedLinkedTasks = linkedTasks.filter(
                (b) => b.completed,
              ).length
              const canSettle = Boolean(
                plan.kind === 'expected_payment' &&
                  plan.expectedAmountInPaise &&
                  !plan.completed,
              )

              return (
                <div
                  key={plan.id}
                  onClick={() =>
                    setExpandedPlanId((prev) =>
                      prev === plan.id ? null : plan.id,
                    )
                  }
                  className="px-4 py-3.5 hover:bg-[#EEF0F2]/60 transition-colors duration-100 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={plan.completed}
                        aria-label={`Toggle "${plan.title}"`}
                        onClick={(e) => {
                          e.stopPropagation()
                          void togglePlan(plan)
                        }}
                        className={[
                          'h-5 w-5 rounded-[6px] border flex items-center justify-center transition-colors duration-100 cursor-pointer shrink-0',
                          plan.completed
                            ? 'bg-[#15803D] border-[#15803D] text-[#FAFAFF]'
                            : 'bg-[#EEF0F2] border-[#DADDD8] hover:border-[#1C1C1C]',
                        ].join(' ')}
                      >
                        {plan.completed && <CheckIcon size={12} />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <p
                            className={[
                              'text-sm font-medium truncate',
                              plan.completed
                                ? 'line-through text-[#575754]'
                                : 'text-[#1C1C1C]',
                            ].join(' ')}
                          >
                            {plan.title}
                          </p>
                          <Badge
                            tone={
                              plan.kind === 'expected_payment'
                                ? 'credit'
                                : plan.kind === 'milestone'
                                  ? 'warning'
                                  : 'accent'
                            }
                          >
                            {plan.kind.replace('_', ' ')}
                          </Badge>
                          {linkedTasks.length > 0 && (
                            <Badge tone="neutral" className="tabular-nums">
                              {completedLinkedTasks}/{linkedTasks.length} tasks
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {plan.kind === 'expected_payment' &&
                        plan.expectedAmountInPaise && (
                          <span
                            className={[
                              'text-xs font-semibold tabular-nums',
                              plan.expectedType === 'debit'
                                ? 'text-[#BE123C]'
                                : 'text-[#15803D]',
                            ].join(' ')}
                          >
                            {formatPaise(plan.expectedAmountInPaise, {
                              sign: plan.expectedType ?? 'credit',
                            })}
                          </span>
                        )}

                      <RowActionMenu
                        ariaLabel={`Actions for ${plan.title}`}
                        items={[
                          ...(canSettle
                            ? [
                                {
                                  label: 'Settle to Ledger',
                                  icon: <CheckIcon size={14} />,
                                  onClick: () =>
                                    void settleExpectedPayment(plan),
                                },
                              ]
                            : []),
                          {
                            label: 'Add Task',
                            icon: <PlusIcon size={14} />,
                            onClick: () => {
                              setSelectedDate(plan.date)
                              setPendingLinkedPlan({
                                id: plan.id,
                                title: plan.title,
                                date: plan.date,
                              })
                              setActiveModule('schedule')
                            },
                          },
                          {
                            label: 'Edit',
                            icon: <EditIcon size={14} />,
                            onClick: () => openEditModal(plan),
                          },
                          {
                            label: 'Delete',
                            icon: <TrashIcon size={14} />,
                            tone: 'danger' as const,
                            onClick: () => setDeletingPlan(plan),
                          },
                        ]}
                      />
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-2.5 pl-8 space-y-1.5 text-xs text-[#575754]">
                      <div className="flex flex-wrap items-center gap-2 tabular-nums">
                        <span className="font-medium text-[#1C1C1C]">
                          {format(parseISO(plan.date), 'dd MMM yyyy')}
                        </span>
                        <span className="text-[#DADDD8]">·</span>
                        <span className="capitalize">
                          {plan.kind.replace('_', ' ')}
                        </span>
                      </div>
                      {plan.notes && (
                        <p className="text-xs text-[#575754] leading-[1.5]">
                          {plan.notes}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )
            })}

            {selectedDayData.posts.map((post) => (
              <div
                key={post.id}
                className="px-4 py-3.5 flex items-center justify-between gap-3 bg-[#EEF0F2]/40"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge tone="warning">{post.platform.toUpperCase()}</Badge>
                    <p className="text-sm font-medium text-[#1C1C1C] truncate">
                      {post.title}
                    </p>
                  </div>
                  <p className="mt-0.5 text-xs text-[#575754]">
                    Post · {post.status}
                  </p>
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setActiveModule('posts')}
                >
                  Open Posts
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Page-Specific Add / Edit Dialog */}
      <Dialog
        open={modalOpen}
        onOpenChange={(next) => {
          setModalOpen(next)
          if (!next) setEditingPlan(null)
        }}
        title={editingPlan ? 'Edit Plan' : 'Add Calendar Plan'}
        description={
          editingPlan
            ? 'Update date, kind, or expected payment.'
            : 'Schedule an event, milestone, or expected payment.'
        }
      >
        {modalOpen && (
          <PlanForm
            key={editingPlan?.id ?? 'new'}
            initialPlan={editingPlan}
            defaultDate={selectedDate}
            onClose={() => {
              setModalOpen(false)
              setEditingPlan(null)
            }}
          />
        )}
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDeleteDialog
        open={deletingPlan !== null}
        onOpenChange={(next) => {
          if (!next) setDeletingPlan(null)
        }}
        title="Delete Plan?"
        itemLabel={
          deletingPlan ? `${deletingPlan.title} (${deletingPlan.date})` : ''
        }
        onConfirm={async () => {
          if (deletingPlan) {
            await confirmDelete(deletingPlan)
          }
        }}
      />
    </div>
  )
}

function PlanForm({
  initialPlan,
  defaultDate,
  onClose,
}: {
  initialPlan: CalendarPlan | null
  defaultDate: string
  onClose: () => void
}) {
  const [title, setTitle] = useState(initialPlan?.title ?? '')
  const [date, setDate] = useState(initialPlan?.date ?? defaultDate)
  const [kind, setKind] = useState<PlanKind>(initialPlan?.kind ?? 'event')
  const [amount, setAmount] = useState(
    initialPlan?.expectedAmountInPaise
      ? String(initialPlan.expectedAmountInPaise / 100)
      : '',
  )
  const [expectedType, setExpectedType] = useState<TransactionType>(
    initialPlan?.expectedType ?? 'credit',
  )
  const [notes, setNotes] = useState(initialPlan?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    let expectedAmountInPaise: number | undefined
    if (kind === 'expected_payment' && amount.trim().length > 0) {
      const parsedPaise = parseRupeesToPaise(amount)
      if (parsedPaise === null) {
        setError('Expected payment amount must be a positive number.')
        return
      }
      expectedAmountInPaise = parsedPaise
    }

    const parsed = planEntrySchema.safeParse({
      title,
      date,
      kind,
      expectedAmountInPaise,
      expectedType: kind === 'expected_payment' ? expectedType : undefined,
      notes: notes.trim() || undefined,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid calendar plan.')
      return
    }

    setSubmitting(true)
    try {
      if (initialPlan) {
        await db.calendarPlans.update(initialPlan.id, parsed.data)
        toast.success(`Updated "${parsed.data.title}"`)
      } else {
        const id = crypto.randomUUID()
        await db.calendarPlans.add({
          id,
          ...parsed.data,
          completed: false,
          createdAt: Date.now(),
        })
        toast.success(`Plan added: "${parsed.data.title}"`, {
          description: `${parsed.data.date} · ${parsed.data.kind.replace('_', ' ')}`,
          action: {
            label: 'Undo',
            onClick: () => {
              void db.calendarPlans.delete(id)
            },
          },
        })
      }
      onClose()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="plan-title"
          className="block text-xs font-medium text-[#575754] mb-1.5"
        >
          Plan title<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
        </label>
        <input
          id="plan-title"
          type="text"
          autoFocus
          placeholder="Retainer payout, design launch..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="plan-date"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Target date<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <DatePicker
            id="plan-date"
            value={date}
            onChange={setDate}
            ariaLabel="Target date"
          />
        </div>
        <div>
          <label
            htmlFor="plan-kind"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Kind<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <Select
            id="plan-kind"
            value={kind}
            onChange={setKind}
            options={PLAN_KIND_OPTIONS}
            ariaLabel="Plan kind"
            align="right"
          />
        </div>
      </div>

      {kind === 'expected_payment' && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="plan-amount"
              className="block text-xs font-medium text-[#575754] mb-1.5"
            >
              Expected Amount (₹)<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
            </label>
            <input
              id="plan-amount"
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label
              htmlFor="plan-direction"
              className="block text-xs font-medium text-[#575754] mb-1.5"
            >
              Direction<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
            </label>
            <Select
              id="plan-direction"
              value={expectedType}
              onChange={setExpectedType}
              options={DIRECTION_OPTIONS}
              ariaLabel="Payment direction"
              align="right"
            />
          </div>
        </div>
      )}

      <div>
        <label
          htmlFor="plan-notes"
          className="block text-xs font-medium text-[#575754] mb-1.5"
        >
          Notes (optional)
        </label>
        <input
          id="plan-notes"
          type="text"
          placeholder="Details"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={inputClass}
        />
      </div>

      {error && (
        <p
          role="alert"
          className="text-xs font-medium text-[#BE123C] bg-[#BE123C]/8 border border-[#BE123C]/20 rounded-[6px] px-3 py-2"
        >
          {error}
        </p>
      )}

      <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#DADDD8]">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm" disabled={submitting}>
          {submitting
            ? 'Saving...'
            : initialPlan
              ? 'Save Changes'
              : 'Save Plan'}
        </Button>
      </div>
    </form>
  )
}
