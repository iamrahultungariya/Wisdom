import { addDays, format, parseISO } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, m } from 'framer-motion'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  CheckIcon,
  EditIcon,
  PlusIcon,
  ScheduleIcon,
  TrashIcon,
} from '../../components/icons/Icons'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ConfirmDeleteDialog } from '../../components/ui/ConfirmDeleteDialog'
import { DatePicker } from '../../components/ui/DatePicker'
import { Dialog } from '../../components/ui/Dialog'
import { RowActionMenu } from '../../components/ui/RowActionMenu'
import { Select } from '../../components/ui/Select'
import { TimePicker } from '../../components/ui/TimePicker'
import { db } from '../../db/dexie'
import { requestNotificationPermissionSoft } from '../../lib/pushNotifications'
import { triggerReminderSweep } from '../../lib/reminderEngine'
import { scheduleEntrySchema } from '../../lib/schemas'
import { useAppStore } from '../../store/useAppStore'
import type { CalendarPlan, PostItem, ScheduleBlock } from '../../types/domain'
import { StreakBadge } from './StreakBadge'

type ScheduleQueryState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | {
      status: 'ready'
      blocks: ScheduleBlock[]
      plans: CalendarPlan[]
      posts: PostItem[]
    }

const LOADING_STATE: ScheduleQueryState = { status: 'loading' }

const inputClass =
  'w-full h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100'

function getTodayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${month}-${d}`
}

function computeEndTime(startTime: string, durationMinutes: number): string {
  const [hStr, mStr] = startTime.split(':')
  const total = Number(hStr) * 60 + Number(mStr) + durationMinutes
  const clamped = ((total % 1440) + 1440) % 1440
  const endH = String(Math.floor(clamped / 60)).padStart(2, '0')
  const endM = String(clamped % 60).padStart(2, '0')
  return `${endH}:${endM}`
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`
  const h = Math.floor(minutes / 60)
  const rem = minutes % 60
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`
}

function formatDisplayDate(isoDate: string): string {
  try {
    return format(parseISO(isoDate), 'EEEE, dd MMM yyyy')
  } catch {
    return isoDate
  }
}

export function ScheduleView() {
  const selectedDate = useAppStore((s) => s.selectedDate)
  const setSelectedDate = useAppStore((s) => s.setSelectedDate)
  const setActiveModule = useAppStore((s) => s.setActiveModule)
  const pendingLinkedPlan = useAppStore((s) => s.pendingLinkedPlan)
  const setPendingLinkedPlan = useAppStore((s) => s.setPendingLinkedPlan)

  const [retryTick, setRetryTick] = useState(0)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingBlock, setEditingBlock] = useState<ScheduleBlock | null>(null)
  const [deletingBlock, setDeletingBlock] = useState<ScheduleBlock | null>(null)
  const [expandedBlockId, setExpandedBlockId] = useState<string | null>(null)
  const [prefillPlanId, setPrefillPlanId] = useState<string | undefined>(undefined)

  useEffect(() => {
    if (!pendingLinkedPlan) return
    setEditingBlock(null)
    setPrefillPlanId(pendingLinkedPlan.id)
    setModalOpen(true)
    setPendingLinkedPlan(null)
  }, [pendingLinkedPlan, setPendingLinkedPlan])

  const rawState = useLiveQuery<ScheduleQueryState>(async () => {
    try {
      const [blocks, plans, posts] = await Promise.all([
        db.scheduleBlocks.where('date').equals(selectedDate).toArray(),
        db.calendarPlans.where('date').equals(selectedDate).toArray(),
        db.posts.where('scheduledDate').equals(selectedDate).toArray(),
      ])
      return { status: 'ready', blocks, plans, posts }
    } catch (err) {
      return {
        status: 'error',
        message:
          err instanceof Error ? err.message : 'Failed to load daily schedule.',
      }
    }
  }, [selectedDate, retryTick])

  const state = rawState ?? LOADING_STATE

  const retry = useCallback(() => {
    setRetryTick((t) => t + 1)
  }, [])

  const sortedBlocks = useMemo(() => {
    if (state.status !== 'ready') return []
    return [...state.blocks].sort((a, b) => {
      if (a.startTime !== b.startTime) return a.startTime.localeCompare(b.startTime)
      return a.createdAt - b.createdAt
    })
  }, [state])

  const stats = useMemo(() => {
    let completed = 0
    let totalMinutes = 0
    for (const block of sortedBlocks) {
      if (block.completed) completed += 1
      totalMinutes += block.durationMinutes ?? 0
    }
    return {
      total: sortedBlocks.length,
      completed,
      totalMinutes,
    }
  }, [sortedBlocks])

  function shiftDay(delta: number) {
    try {
      const next = format(addDays(parseISO(selectedDate), delta), 'yyyy-MM-dd')
      setSelectedDate(next)
    } catch {
      setSelectedDate(getTodayIso())
    }
  }

  async function toggleBlock(block: ScheduleBlock) {
    const nextCompleted = !block.completed
    await db.scheduleBlocks.update(block.id, { completed: nextCompleted })
    if (nextCompleted && block.linkedWatchLaterId) {
      await db.watchLaterItems.update(block.linkedWatchLaterId, {
        watched: true,
        updatedAt: Date.now(),
      })
    }
  }

  async function confirmDelete(block: ScheduleBlock) {
    await db.scheduleBlocks.delete(block.id)
    toast(`Removed "${block.title}"`, {
      description: block.durationMinutes
        ? `${block.startTime} · ${formatDuration(block.durationMinutes)}`
        : block.startTime,
      action: {
        label: 'Undo',
        onClick: () => {
          void db.scheduleBlocks.put(block)
        },
      },
    })
  }

  function openAddModal() {
    setEditingBlock(null)
    setModalOpen(true)
  }

  function openEditModal(block: ScheduleBlock) {
    setEditingBlock(block)
    setModalOpen(true)
  }

  const isToday = selectedDate === getTodayIso()

  return (
    <div className="space-y-6">
      {/* Header & Date Navigator */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] leading-[1.1] text-[#1C1C1C]">
            Daily Schedule
          </h1>
          <p className="mt-1.5 text-sm text-[#575754] tabular-nums">
            {formatDisplayDate(selectedDate)}
            {isToday ? ' · Today' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => shiftDay(-1)}>
            Prev
          </Button>
          <Button
            variant={isToday ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setSelectedDate(getTodayIso())}
          >
            Today
          </Button>
          <Button variant="secondary" size="sm" onClick={() => shiftDay(1)}>
            Next
          </Button>
          <DatePicker
            value={selectedDate}
            onChange={setSelectedDate}
            ariaLabel="Select schedule date"
            size="sm"
            align="right"
            className="w-[138px]"
          />
        </div>
      </div>

      {/* Daily Task Streak */}
      <StreakBadge />

      {/* Hairline Summary Strip */}
      <section
        aria-label="Daily schedule summary"
        className="grid grid-cols-3 rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] divide-x divide-[#DADDD8] overflow-hidden surface-specular"
      >
        <div className="p-4">
          <span className="text-xs font-medium text-[#575754]">Blocks</span>
          <p className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[#1C1C1C] tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="p-4">
          <span className="text-xs font-medium text-[#575754]">Completed</span>
          <p className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[#15803D] tabular-nums">
            {stats.completed}/{stats.total}
          </p>
        </div>
        <div className="p-4">
          <span className="text-xs font-medium text-[#575754]">Planned</span>
          <p className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[#1C1C1C] tabular-nums">
            {formatDuration(stats.totalMinutes)}
          </p>
        </div>
      </section>

      {/* Cross-linked Plans & Posts for this date (if any) */}
      {state.status === 'ready' &&
        (state.plans.length > 0 || state.posts.length > 0) && (
          <div className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] px-4 py-3 flex flex-wrap items-center justify-between gap-2 surface-specular">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-xs font-medium text-[#575754]">
                Also on this date:
              </span>
              {state.plans.map((p) => (
                <Badge key={p.id} tone="accent">
                  Plan: {p.title}
                </Badge>
              ))}
              {state.posts.map((post) => (
                <Badge key={post.id} tone="warning">
                  Post: {post.title}
                </Badge>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('calendar')}
              className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer shrink-0"
            >
              View in Calendar
            </button>
          </div>
        )}

      {/* Action Bar */}
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-[#575754]">
          Timeline ({sortedBlocks.length})
        </span>
        <Button variant="primary" size="sm" onClick={openAddModal}>
          <PlusIcon size={14} />
          <span>Add Block</span>
        </Button>
      </div>

      {/* 4-State Schedule List */}
      {state.status === 'loading' && (
        <div
          aria-busy="true"
          className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] divide-y divide-[#DADDD8] overflow-hidden"
        >
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="px-4 py-3.5 flex items-center justify-between gap-4 animate-pulse"
            >
              <div className="flex items-center gap-3 flex-1">
                <div className="h-5 w-5 rounded-[6px] bg-[#ECEBE4]" />
                <div className="h-3.5 w-24 rounded bg-[#ECEBE4]" />
                <div className="h-3.5 w-48 rounded bg-[#EEF0F2]" />
              </div>
              <div className="h-4 w-12 rounded bg-[#ECEBE4]" />
            </div>
          ))}
        </div>
      )}

      {state.status === 'error' && (
        <div
          role="alert"
          className="rounded-[12px] border border-[#BE123C]/25 bg-[#BE123C]/5 p-6 text-center"
        >
          <p className="text-sm font-medium text-[#1C1C1C]">
            Unable to load schedule blocks
          </p>
          <p className="mt-1 text-xs text-[#575754]">{state.message}</p>
          <div className="mt-4">
            <Button variant="secondary" size="sm" onClick={retry}>
              Retry
            </Button>
          </div>
        </div>
      )}

      {state.status === 'ready' && sortedBlocks.length === 0 && (
        <div className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] p-8 sm:p-10 text-center surface-specular">
          <div className="mx-auto h-9 w-9 rounded-[8px] bg-[#FAFAFF] border border-[#DADDD8] flex items-center justify-center text-[#575754]">
            <ScheduleIcon size={18} />
          </div>
          <p className="mt-3 text-sm font-medium text-[#1C1C1C]">
            No blocks scheduled for {formatDisplayDate(selectedDate)}
          </p>
          <p className="mt-1.5 text-xs text-[#575754] max-w-sm mx-auto leading-[1.6]">
            Time-block your focused sessions and tasks for this day.
          </p>
          <div className="mt-5">
            <Button variant="primary" size="sm" onClick={openAddModal}>
              <PlusIcon size={14} />
              <span>Add Block</span>
            </Button>
          </div>
        </div>
      )}

      {state.status === 'ready' && sortedBlocks.length > 0 && (
        <div className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] divide-y divide-[#DADDD8] surface-specular">
          {sortedBlocks.map((block) => {
            const isExpanded = expandedBlockId === block.id
            const linkedPlan =
              block.linkedPlanId && state.status === 'ready'
                ? state.plans.find((p) => p.id === block.linkedPlanId)
                : undefined
            return (
              <div
                key={block.id}
                onClick={() =>
                  setExpandedBlockId((prev) =>
                    prev === block.id ? null : block.id,
                  )
                }
                className="px-4 py-3.5 hover:bg-[#EEF0F2]/60 transition-colors duration-100 cursor-pointer first:rounded-t-[12px] last:rounded-b-[12px]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={block.completed}
                      aria-label={`Mark "${block.title}" as ${
                        block.completed ? 'incomplete' : 'complete'
                      }`}
                      onClick={(e) => {
                        e.stopPropagation()
                        void toggleBlock(block)
                      }}
                      className={[
                        'h-5 w-5 rounded-[6px] border-[1.5px] flex items-center justify-center transition-colors duration-100 cursor-pointer shrink-0',
                        block.completed
                          ? 'bg-[#15803D] border-[#15803D] text-[#FAFAFF]'
                          : 'bg-[#FAFAFF] border-[#6E6E68] hover:border-[#1C1C1C]',
                      ].join(' ')}
                    >
                      {block.completed && <CheckIcon size={12} />}
                    </button>

                    <div className="min-w-0 flex-1 flex items-center gap-2">
                      <p
                        className={[
                          'text-sm font-medium truncate',
                          block.completed
                            ? 'line-through text-[#575754]'
                            : 'text-[#1C1C1C]',
                        ].join(' ')}
                      >
                        {block.title}
                      </p>
                      {linkedPlan && (
                        <Badge tone="accent" className="shrink-0">
                          Plan: {linkedPlan.title}
                        </Badge>
                      )}
                      {block.linkedWatchLaterId && (
                        <Badge tone="neutral" className="shrink-0">
                          Watch Later
                        </Badge>
                      )}
                    </div>
                  </div>

                  <RowActionMenu
                    ariaLabel={`Actions for ${block.title}`}
                    items={[
                      {
                        label: 'Edit',
                        icon: <EditIcon size={14} />,
                        onClick: () => openEditModal(block),
                      },
                      {
                        label: 'Delete',
                        icon: <TrashIcon size={14} />,
                        tone: 'danger',
                        onClick: () => setDeletingBlock(block),
                      },
                    ]}
                  />
                </div>

                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <m.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="pt-2.5 pl-8 space-y-1.5 text-xs text-[#575754]">
                        <div className="flex flex-wrap items-center gap-2 tabular-nums">
                          <span className="font-medium text-[#1C1C1C]">
                            {block.durationMinutes != null
                              ? `${block.startTime} – ${computeEndTime(block.startTime, block.durationMinutes)}`
                              : block.startTime}
                          </span>
                          {block.durationMinutes != null && (
                            <Badge tone="neutral" className="tabular-nums">
                              {formatDuration(block.durationMinutes)}
                            </Badge>
                          )}
                          {block.reminderMinutesBefore != null && (
                            <Badge tone="accent" className="tabular-nums">
                              {block.reminderMinutesBefore === 0
                                ? 'Reminder at start'
                                : `Reminder ${block.reminderMinutesBefore}m before`}
                            </Badge>
                          )}
                          <span className="text-[#DADDD8]">·</span>
                          <span>{formatDisplayDate(block.date)}</span>
                        </div>
                        {block.notes && (
                          <p className="text-xs text-[#575754] leading-[1.5]">
                            {block.notes}
                          </p>
                        )}
                      </div>
                    </m.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </div>
      )}

      {/* Page-Specific Add / Edit Dialog */}
      <Dialog
        open={modalOpen}
        onOpenChange={(next) => {
          setModalOpen(next)
          if (!next) {
            setEditingBlock(null)
            setPrefillPlanId(undefined)
          }
        }}
        title={editingBlock ? 'Edit Schedule Block' : 'Add Schedule Block'}
        description={
          editingBlock
            ? 'Adjust time, duration, or notes.'
            : 'Time-block a focused task or session.'
        }
      >
        {modalOpen && (
          <ScheduleBlockForm
            key={editingBlock?.id ?? prefillPlanId ?? 'new'}
            initialBlock={editingBlock}
            defaultDate={selectedDate}
            defaultLinkedPlanId={prefillPlanId}
            plans={state.status === 'ready' ? state.plans : []}
            onClose={() => {
              setModalOpen(false)
              setEditingBlock(null)
              setPrefillPlanId(undefined)
            }}
          />
        )}
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDeleteDialog
        open={deletingBlock !== null}
        onOpenChange={(next) => {
          if (!next) setDeletingBlock(null)
        }}
        title="Delete Schedule Block?"
        itemLabel={
          deletingBlock
            ? `${deletingBlock.title} (${deletingBlock.startTime})`
            : ''
        }
        onConfirm={async () => {
          if (deletingBlock) {
            await confirmDelete(deletingBlock)
          }
        }}
      />
    </div>
  )
}

function ScheduleBlockForm({
  initialBlock,
  defaultDate,
  defaultLinkedPlanId,
  plans,
  onClose,
}: {
  initialBlock: ScheduleBlock | null
  defaultDate: string
  defaultLinkedPlanId?: string
  plans: CalendarPlan[]
  onClose: () => void
}) {
  const [title, setTitle] = useState(initialBlock?.title ?? '')
  const [date, setDate] = useState(initialBlock?.date ?? defaultDate)
  const [startTime, setStartTime] = useState(initialBlock?.startTime ?? '09:00')
  const [duration, setDuration] = useState(
    initialBlock?.durationMinutes != null
      ? String(initialBlock.durationMinutes)
      : '',
  )
  const [notes, setNotes] = useState(initialBlock?.notes ?? '')
  const [linkedPlanId, setLinkedPlanId] = useState(
    initialBlock?.linkedPlanId ?? defaultLinkedPlanId ?? '',
  )
  const [reminderOption, setReminderOption] = useState<string>(
    initialBlock?.reminderMinutesBefore != null
      ? String(initialBlock.reminderMinutesBefore)
      : 'none',
  )
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const trimmedDuration = duration.trim()
    const parsedDuration = trimmedDuration ? Number(trimmedDuration) : undefined

    const parsed = scheduleEntrySchema.safeParse({
      title,
      date,
      startTime,
      durationMinutes: parsedDuration,
      notes: notes.trim() || undefined,
      linkedPlanId: linkedPlanId || undefined,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid schedule block.')
      return
    }

    const reminderMinutesBefore =
      reminderOption === 'none' ? undefined : Number(reminderOption)
    let reminderAt: number | undefined
    if (reminderMinutesBefore != null && Number.isFinite(reminderMinutesBefore)) {
      const startMs = new Date(`${parsed.data.date}T${parsed.data.startTime}:00`).getTime()
      if (Number.isFinite(startMs)) {
        reminderAt = startMs - reminderMinutesBefore * 60_000
      }
    }

    const reminderChanged =
      initialBlock?.reminderAt !== reminderAt ||
      initialBlock?.reminderMinutesBefore !== reminderMinutesBefore

    setSubmitting(true)
    try {
      if (initialBlock) {
        await db.scheduleBlocks.update(initialBlock.id, {
          ...parsed.data,
          reminderAt,
          reminderMinutesBefore,
          reminderSent: reminderChanged ? false : initialBlock.reminderSent,
          updatedAt: Date.now(),
        })
        toast.success(`Updated "${parsed.data.title}"`)
      } else {
        const id = crypto.randomUUID()
        const now = Date.now()
        await db.scheduleBlocks.add({
          id,
          ...parsed.data,
          reminderAt,
          reminderMinutesBefore,
          reminderSent: false,
          completed: false,
          createdAt: now,
          updatedAt: now,
        })
        toast.success(`Scheduled "${parsed.data.title}"`, {
          description: parsed.data.durationMinutes
            ? `${parsed.data.date} at ${parsed.data.startTime} (${parsed.data.durationMinutes}m)`
            : `${parsed.data.date} at ${parsed.data.startTime}`,
          action: {
            label: 'Undo',
            onClick: () => {
              void db.scheduleBlocks.delete(id)
            },
          },
        })
      }
      if (reminderAt != null) {
        triggerReminderSweep()
        void requestNotificationPermissionSoft()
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
          htmlFor="sched-title"
          className="block text-xs font-medium text-[#575754] mb-1.5"
        >
          Task title<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
        </label>
        <input
          id="sched-title"
          type="text"
          autoFocus
          placeholder="Deep work — architecture review"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label
            htmlFor="sched-date"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Date<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <DatePicker
            id="sched-date"
            value={date}
            onChange={setDate}
            ariaLabel="Schedule date"
          />
        </div>
        <div>
          <label
            htmlFor="sched-time"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Start<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <TimePicker
            id="sched-time"
            value={startTime}
            onChange={setStartTime}
            ariaLabel="Start time"
          />
        </div>
        <div>
          <label
            htmlFor="sched-duration"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Duration (m, opt)
          </label>
          <input
            id="sched-duration"
            type="number"
            min={5}
            max={720}
            step={5}
            placeholder="Optional"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="sched-reminder"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Push Reminder
          </label>
          <Select
            id="sched-reminder"
            value={reminderOption}
            onChange={setReminderOption}
            searchable={false}
            options={[
              { value: 'none', label: 'No reminder' },
              { value: '0', label: 'At start time' },
              { value: '10', label: '10 min before' },
              { value: '30', label: '30 min before' },
              { value: '60', label: '1 hour before' },
            ]}
          />
        </div>

        <div>
          <label
            htmlFor="sched-notes"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Notes (optional)
          </label>
          <input
            id="sched-notes"
            type="text"
            placeholder="Context or deliverable"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      {(plans.length > 0 || linkedPlanId) && (
        <div>
          <label
            htmlFor="sched-plan"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Link to Plan (optional)
          </label>
          <Select
            id="sched-plan"
            value={linkedPlanId}
            onChange={setLinkedPlanId}
            searchable={false}
            options={[
              { value: '', label: 'No linked plan' },
              ...plans.map((p) => ({
                value: p.id,
                label: p.title,
              })),
            ]}
          />
        </div>
      )}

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
            : initialBlock
              ? 'Save Changes'
              : 'Save Block'}
        </Button>
      </div>
    </form>
  )
}
