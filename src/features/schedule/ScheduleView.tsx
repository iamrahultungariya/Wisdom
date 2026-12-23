import { addDays, format, parseISO } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, m } from 'framer-motion'
import { useCallback, useEffect, useMemo, useState } from 'react'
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
import { db } from '../../db/dexie'
import { useAppStore } from '../../store/useAppStore'
import type {
  CalendarPlan,
  Habit,
  HabitLog,
  HabitLogLevel,
  ScheduleBlock,
} from '../../types/domain'
import {
  WEEKLY_SKIP_BUDGET,
  computeHabitStreak,
  countWeeklySkips,
  getTimeOfDayFrictionInsight,
} from '../habits/habitStreak'
import { HabitCard } from './HabitCard'
import { HabitForm } from './HabitForm'
import { ScheduleBlockForm } from './ScheduleBlockForm'
import {
  buildLast7Days,
  computeEndTime,
  formatDisplayDate,
  formatDuration,
  getTodayIso,
  STARTER_HABITS,
  TIME_BUCKETS,
} from './scheduleUtils'
import { StreakBadge } from './StreakBadge'

type ScheduleFilter = 'all' | 'tasks' | 'habits'
type ModalTab = 'task' | 'habit'

type ScheduleQueryState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | {
      status: 'ready'
      blocks: ScheduleBlock[]
      plans: CalendarPlan[]
      habits: Habit[]
      habitLogs: HabitLog[]
    }

const LOADING_STATE: ScheduleQueryState = { status: 'loading' }

export function ScheduleView() {
  const selectedDate = useAppStore((s) => s.selectedDate)
  const setSelectedDate = useAppStore((s) => s.setSelectedDate)
  const setActiveModule = useAppStore((s) => s.setActiveModule)
  const pendingLinkedPlan = useAppStore((s) => s.pendingLinkedPlan)
  const setPendingLinkedPlan = useAppStore((s) => s.setPendingLinkedPlan)

  const [todayIso] = useState(() => getTodayIso())
  const [retryTick, setRetryTick] = useState(0)
  const [filter, setFilter] = useState<ScheduleFilter>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [modalTab, setModalTab] = useState<ModalTab>('task')
  const [editingBlock, setEditingBlock] = useState<ScheduleBlock | null>(null)
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [deletingBlock, setDeletingBlock] = useState<ScheduleBlock | null>(null)
  const [deletingHabit, setDeletingHabit] = useState<Habit | null>(null)
  const [expandedBlockId, setExpandedBlockId] = useState<string | null>(null)
  const [prefillPlanId, setPrefillPlanId] = useState<string | undefined>(undefined)

  useEffect(() => {
    if (!pendingLinkedPlan) return
    setEditingBlock(null)
    setEditingHabit(null)
    setModalTab('task')
    setPrefillPlanId(pendingLinkedPlan.id)
    setModalOpen(true)
    setPendingLinkedPlan(null)
  }, [pendingLinkedPlan, setPendingLinkedPlan])

  const rawState = useLiveQuery<ScheduleQueryState>(async () => {
    try {
      const [blocks, plans, habits, habitLogs] = await Promise.all([
        db.scheduleBlocks.where('date').equals(selectedDate).toArray(),
        db.calendarPlans.where('date').equals(selectedDate).toArray(),
        db.habits.toArray(),
        db.habitLogs.toArray(),
      ])
      return { status: 'ready', blocks, plans, habits, habitLogs }
    } catch (err) {
      return {
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to load daily schedule.',
      }
    }
  }, [selectedDate, retryTick])

  const state = rawState ?? LOADING_STATE
  const retry = useCallback(() => setRetryTick((t) => t + 1), [])

  const sortedBlocks = useMemo(() => {
    if (state.status !== 'ready') return []
    return [...state.blocks].sort((a, b) =>
      a.startTime !== b.startTime
        ? a.startTime.localeCompare(b.startTime)
        : a.createdAt - b.createdAt,
    )
  }, [state])

  const activeHabits = useMemo(() => {
    if (state.status !== 'ready') return []
    return state.habits.filter((h) => !h.archived).sort((a, b) => a.createdAt - b.createdAt)
  }, [state])

  const habitLogs = useMemo(() => (state.status === 'ready' ? state.habitLogs : []), [state])

  const logsByHabitId = useMemo(() => {
    const map = new Map<string, HabitLog[]>()
    for (const log of habitLogs) {
      const list = map.get(log.habitId) ?? []
      list.push(log)
      map.set(log.habitId, list)
    }
    return map
  }, [habitLogs])

  const logByHabitAndDate = useMemo(() => {
    const map = new Map<string, HabitLog>()
    for (const log of habitLogs) map.set(`${log.habitId}:${log.date}`, log)
    return map
  }, [habitLogs])

  const last7Days = useMemo(() => buildLast7Days(todayIso), [todayIso])
  const weeklySkipsUsed = useMemo(() => countWeeklySkips(habitLogs, todayIso), [habitLogs, todayIso])
  const frictionInsight = useMemo(
    () => getTimeOfDayFrictionInsight(activeHabits, habitLogs, todayIso),
    [activeHabits, habitLogs, todayIso],
  )

  const stats = useMemo(() => {
    let completedBlocks = 0
    let totalMinutes = 0
    for (const block of sortedBlocks) {
      if (block.completed) completedBlocks += 1
      totalMinutes += block.durationMinutes ?? 0
    }
    let habitsDone = 0
    let bestHabitStreak = 0
    for (const h of activeHabits) {
      const l = logByHabitAndDate.get(`${h.id}:${selectedDate}`)
      if (l && (l.level === 'full' || l.level === 'lite')) habitsDone += 1
      const s = computeHabitStreak(logsByHabitId.get(h.id) ?? [], todayIso)
      if (s > bestHabitStreak) bestHabitStreak = s
    }
    return {
      totalBlocks: sortedBlocks.length,
      completedBlocks,
      totalMinutes,
      totalHabits: activeHabits.length,
      habitsDone,
      bestHabitStreak,
    }
  }, [sortedBlocks, activeHabits, logByHabitAndDate, logsByHabitId, selectedDate, todayIso])

  function shiftDay(delta: number) {
    try {
      setSelectedDate(format(addDays(parseISO(selectedDate), delta), 'yyyy-MM-dd'))
    } catch {
      setSelectedDate(getTodayIso())
    }
  }

  async function toggleBlock(block: ScheduleBlock) {
    const nextCompleted = !block.completed
    await db.scheduleBlocks.update(block.id, { completed: nextCompleted })
    if (nextCompleted && block.linkedWatchLaterId) {
      await db.watchLaterItems.update(block.linkedWatchLaterId, { watched: true, updatedAt: Date.now() })
    }
  }

  async function handleSetHabitLog(habit: Habit, level: HabitLogLevel) {
    const existing = logByHabitAndDate.get(`${habit.id}:${selectedDate}`)
    const now = Date.now()
    if (existing && existing.level === level) {
      await db.habitLogs.delete(existing.id)
      return
    }
    if (level === 'skip' && (!existing || existing.level !== 'skip') && weeklySkipsUsed >= WEEKLY_SKIP_BUDGET) {
      toast('Weekly rest budget reached (2/2) — logged cleanly.')
    }
    await db.habitLogs.put({
      id: existing?.id ?? `${habit.id}_${selectedDate}`,
      habitId: habit.id,
      date: selectedDate,
      level,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    })
  }

  async function handleAddStarterHabit(starter: (typeof STARTER_HABITS)[number]) {
    const now = Date.now()
    await db.habits.put({ id: crypto.randomUUID(), ...starter, archived: false, createdAt: now, updatedAt: now })
    toast.success(`Added habit "${starter.title}"`)
  }

  async function handleScheduleFromHabit(habit: Habit) {
    const bucket = TIME_BUCKETS.find((b) => b.id === habit.timeOfDay)
    const now = Date.now()
    await db.scheduleBlocks.put({
      id: crypto.randomUUID(),
      title: `${habit.title} (${habit.fullTarget})`,
      date: selectedDate,
      startTime: bucket?.defaultTime ?? '08:00',
      durationMinutes: 30,
      completed: false,
      notes: `Lite fallback: ${habit.liteTarget}`,
      createdAt: now,
      updatedAt: now,
    })
    toast.success(`Blocked "${habit.title}" on ${selectedDate}`)
  }

  async function confirmDeleteBlock(block: ScheduleBlock) {
    await db.scheduleBlocks.delete(block.id)
    toast(`Removed "${block.title}"`, {
      description: block.durationMinutes ? `${block.startTime} · ${formatDuration(block.durationMinutes)}` : block.startTime,
      action: { label: 'Undo', onClick: () => void db.scheduleBlocks.put(block) },
    })
  }

  async function confirmDeleteHabit(habit: Habit) {
    const hLogs = logsByHabitId.get(habit.id) ?? []
    await db.transaction('rw', [db.habits, db.habitLogs], async () => {
      await db.habits.delete(habit.id)
      if (hLogs.length > 0) await db.habitLogs.bulkDelete(hLogs.map((l) => l.id))
    })
    toast.success(`Deleted "${habit.title}"`)
  }

  function openAddModal(initialTab: ModalTab = filter === 'habits' ? 'habit' : 'task') {
    setEditingBlock(null)
    setEditingHabit(null)
    setModalTab(initialTab)
    setModalOpen(true)
  }

  const isToday = selectedDate === todayIso
  const showTasks = filter === 'all' || filter === 'tasks'
  const showHabits = filter === 'all' || filter === 'habits'
  const isEditing = Boolean(editingBlock || editingHabit)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] leading-[1.1] text-[#1C1C1C]">
            Schedule &amp; Habits
          </h1>
          <p className="mt-1.5 text-sm text-[#575754] tabular-nums">
            {formatDisplayDate(selectedDate)}
            {isToday ? ' · Today' : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => shiftDay(-1)}>Prev</Button>
          <Button variant={isToday ? 'primary' : 'secondary'} size="sm" onClick={() => setSelectedDate(getTodayIso())}>Today</Button>
          <Button variant="secondary" size="sm" onClick={() => shiftDay(1)}>Next</Button>
          <DatePicker value={selectedDate} onChange={setSelectedDate} ariaLabel="Select schedule date" size="sm" align="right" className="w-[138px]" />
        </div>
      </div>

      <StreakBadge />

      <section aria-label="Daily summary" className="grid grid-cols-2 sm:grid-cols-4 rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] divide-y sm:divide-y-0 sm:divide-x divide-[#DADDD8] overflow-hidden surface-specular">
        <div className="p-4">
          <span className="text-xs font-medium text-[#575754]">Tasks</span>
          <p className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[#1C1C1C] tabular-nums">{stats.completedBlocks}/{stats.totalBlocks}</p>
        </div>
        <div className="p-4">
          <span className="text-xs font-medium text-[#575754]">Planned</span>
          <p className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[#1C1C1C] tabular-nums">{formatDuration(stats.totalMinutes)}</p>
        </div>
        <div className="p-4">
          <span className="text-xs font-medium text-[#575754]">Habits</span>
          <p className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[#15803D] tabular-nums">{stats.habitsDone}/{stats.totalHabits}</p>
        </div>
        <div className="p-4">
          <span className="text-xs font-medium text-[#575754]">Best Habit Streak</span>
          <p className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[#B45309] tabular-nums">{stats.bestHabitStreak}d</p>
        </div>
      </section>

      {state.status === 'ready' && state.plans.length > 0 && (
        <div className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] px-4 py-3 flex flex-wrap items-center justify-between gap-2 surface-specular">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-xs font-medium text-[#575754]">Also on this date:</span>
            {state.plans.map((p) => <Badge key={p.id} tone="accent">Plan: {p.title}</Badge>)}
          </div>
          <button type="button" onClick={() => setActiveModule('calendar')} className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer shrink-0">
            View in Calendar
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-[8px] bg-[#EEF0F2] border border-[#DADDD8]">
          {([
            { id: 'all', label: `All (${sortedBlocks.length + activeHabits.length})` },
            { id: 'tasks', label: `Schedule (${sortedBlocks.length})` },
            { id: 'habits', label: `Habits (${activeHabits.length})` },
          ] as const).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={[
                'h-7 px-3 text-xs font-medium rounded-[6px] transition-colors cursor-pointer',
                filter === opt.id
                  ? 'bg-[#FAFAFF] text-[#1C1C1C] border border-[#DADDD8] shadow-xs'
                  : 'text-[#575754] border border-transparent hover:text-[#1C1C1C]',
              ].join(' ')}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <Button variant="primary" size="sm" onClick={() => openAddModal()}>
          <PlusIcon size={14} />
          <span>Add</span>
        </Button>
      </div>

      {state.status === 'loading' && (
        <div aria-busy="true" className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] divide-y divide-[#DADDD8] overflow-hidden">
          {[0, 1, 2].map((i) => (
            <div key={i} className="px-4 py-3.5 flex items-center gap-3 animate-pulse">
              <div className="h-5 w-5 rounded-[6px] bg-[#ECEBE4]" />
              <div className="h-3.5 w-48 rounded bg-[#EEF0F2]" />
            </div>
          ))}
        </div>
      )}

      {state.status === 'error' && (
        <div role="alert" className="rounded-[12px] border border-[#BE123C]/25 bg-[#BE123C]/5 p-6 text-center">
          <p className="text-sm font-medium text-[#1C1C1C]">Unable to load schedule</p>
          <p className="mt-1 text-xs text-[#575754]">{state.message}</p>
          <Button variant="secondary" size="sm" className="mt-4" onClick={retry}>Retry</Button>
        </div>
      )}

      {state.status === 'ready' && (
        <div className="space-y-6">
          {showTasks && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#575754]">Schedule Timeline</h2>
                <span className="text-[11px] text-[#575754] tabular-nums">{stats.completedBlocks}/{stats.totalBlocks} done</span>
              </div>
              {sortedBlocks.length === 0 ? (
                <div className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] p-6 text-center surface-specular">
                  <div className="mx-auto h-8 w-8 rounded-[8px] bg-[#FAFAFF] border border-[#DADDD8] flex items-center justify-center text-[#575754]">
                    <ScheduleIcon size={16} />
                  </div>
                  <p className="mt-2.5 text-sm font-medium text-[#1C1C1C]">No blocks scheduled for {formatDisplayDate(selectedDate)}</p>
                  <Button variant="primary" size="sm" className="mt-4" onClick={() => openAddModal('task')}>
                    <PlusIcon size={14} />
                    <span>Add Block</span>
                  </Button>
                </div>
              ) : (
                <div className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] divide-y divide-[#DADDD8] surface-specular">
                  {sortedBlocks.map((block) => {
                    const isExpanded = expandedBlockId === block.id
                    const linkedPlan = block.linkedPlanId ? state.plans.find((p) => p.id === block.linkedPlanId) : undefined
                    return (
                      <div
                        key={block.id}
                        onClick={() => setExpandedBlockId((prev) => (prev === block.id ? null : block.id))}
                        className="px-4 py-3.5 hover:bg-[#EEF0F2]/60 transition-colors cursor-pointer first:rounded-t-[12px] last:rounded-b-[12px]"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={block.completed}
                              aria-label={`Mark "${block.title}" as ${block.completed ? 'incomplete' : 'complete'}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                void toggleBlock(block)
                              }}
                              className={[
                                'h-5 w-5 rounded-[6px] border-[1.5px] flex items-center justify-center transition-colors cursor-pointer shrink-0',
                                block.completed
                                  ? 'bg-[#15803D] border-[#15803D] text-[#FAFAFF]'
                                  : 'bg-[#FAFAFF] border-[#6E6E68] hover:border-[#1C1C1C]',
                              ].join(' ')}
                            >
                              {block.completed && <CheckIcon size={12} />}
                            </button>
                            <div className="min-w-0 flex-1 flex items-center gap-2">
                              <p className={['text-sm font-medium truncate', block.completed ? 'line-through text-[#575754]' : 'text-[#1C1C1C]'].join(' ')}>
                                {block.title}
                              </p>
                              <span className="hidden sm:inline-flex text-[11px] text-[#575754] tabular-nums shrink-0">{block.startTime}</span>
                              {linkedPlan && <Badge tone="accent" className="shrink-0">Plan: {linkedPlan.title}</Badge>}
                              {block.linkedWatchLaterId && <Badge tone="neutral" className="shrink-0">Watch Later</Badge>}
                            </div>
                          </div>
                          <RowActionMenu
                            ariaLabel={`Actions for ${block.title}`}
                            items={[
                              { label: 'Edit', icon: <EditIcon size={14} />, onClick: () => { setEditingHabit(null); setEditingBlock(block); setModalTab('task'); setModalOpen(true) } },
                              { label: 'Delete', icon: <TrashIcon size={14} />, tone: 'danger', onClick: () => setDeletingBlock(block) },
                            ]}
                          />
                        </div>
                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <m.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                              <div className="pt-2.5 pl-8 space-y-1.5 text-xs text-[#575754]">
                                <div className="flex flex-wrap items-center gap-2 tabular-nums">
                                  <span className="font-medium text-[#1C1C1C]">
                                    {block.durationMinutes != null ? `${block.startTime} – ${computeEndTime(block.startTime, block.durationMinutes)}` : block.startTime}
                                  </span>
                                  {block.durationMinutes != null && <Badge tone="neutral" className="tabular-nums">{formatDuration(block.durationMinutes)}</Badge>}
                                  {block.reminderMinutesBefore != null && (
                                    <Badge tone="accent" className="tabular-nums">
                                      {block.reminderMinutesBefore === 0 ? 'Reminder at start' : `Reminder ${block.reminderMinutesBefore}m before`}
                                    </Badge>
                                  )}
                                </div>
                                {block.notes && <p className="text-xs text-[#575754] leading-[1.5]">{block.notes}</p>}
                              </div>
                            </m.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          {showHabits && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#575754]">Daily Habits</h2>
                  <span className="text-[11px] text-[#575754] tabular-nums">Rest tokens: {weeklySkipsUsed}/{WEEKLY_SKIP_BUDGET}</span>
                </div>
                <span className="text-[11px] text-[#575754] tabular-nums">{stats.habitsDone}/{stats.totalHabits} done</span>
              </div>
              {frictionInsight && (
                <div className="rounded-[10px] border border-[#DADDD8] bg-[#ECEBE4] px-3.5 py-2.5 text-xs text-[#1C1C1C]">
                  <span className="font-semibold text-[#B45309]">Pattern tip: </span>
                  {frictionInsight}
                </div>
              )}
              {activeHabits.length === 0 ? (
                <div className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] p-6 text-center surface-specular">
                  <p className="text-sm font-medium text-[#1C1C1C]">No habits yet</p>
                  <p className="mt-1 text-xs text-[#575754]">Quick-add a starter habit:</p>
                  <div className="mt-3.5 flex flex-wrap justify-center gap-2">
                    {STARTER_HABITS.map((s) => (
                      <button
                        key={s.title}
                        type="button"
                        onClick={() => void handleAddStarterHabit(s)}
                        className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#DADDD8] bg-[#FAFAFF] px-3 py-1.5 text-xs font-medium text-[#1C1C1C] transition hover:bg-[#ECEBE4] cursor-pointer"
                      >
                        <span className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] border border-[#D97706]/50 bg-[#FEF3C7] text-[9px] font-bold text-[#B45309]">H</span>
                        <span>{s.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {activeHabits.map((habit) => (
                    <HabitCard
                      key={habit.id}
                      habit={habit}
                      currentLog={logByHabitAndDate.get(`${habit.id}:${selectedDate}`)}
                      streak={computeHabitStreak(logsByHabitId.get(habit.id) ?? [], todayIso)}
                      last7Days={last7Days}
                      selectedDate={selectedDate}
                      logByHabitAndDate={logByHabitAndDate}
                      onSetLog={(h, lvl) => void handleSetHabitLog(h, lvl)}
                      onEdit={(h) => { setEditingBlock(null); setEditingHabit(h); setModalTab('habit'); setModalOpen(true) }}
                      onSchedule={(h) => void handleScheduleFromHabit(h)}
                      onDelete={setDeletingHabit}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      <Dialog
        open={modalOpen}
        onOpenChange={(next) => {
          setModalOpen(next)
          if (!next) { setEditingBlock(null); setEditingHabit(null); setPrefillPlanId(undefined) }
        }}
        title={editingBlock ? 'Edit Schedule Block' : editingHabit ? 'Edit Habit' : 'Add to Schedule'}
        description={modalTab === 'task' ? 'Time-block a focused task or session.' : 'Build a daily habit with Full/Lite targets and background SVG sketch.'}
      >
        {modalOpen && (
          <div className="space-y-4">
            {!isEditing && (
              <div role="tablist" aria-label="Entry type" className="grid grid-cols-2 gap-1 p-1 rounded-[8px] bg-[#EEF0F2] border border-[#DADDD8]">
                <button type="button" role="tab" aria-selected={modalTab === 'task'} onClick={() => setModalTab('task')} className={['h-8 text-xs font-medium rounded-[6px] transition-colors cursor-pointer', modalTab === 'task' ? 'bg-[#FAFAFF] text-[#1C1C1C] border border-[#DADDD8] shadow-xs' : 'text-[#575754] hover:text-[#1C1C1C]'].join(' ')}>
                  Schedule Task
                </button>
                <button type="button" role="tab" aria-selected={modalTab === 'habit'} onClick={() => setModalTab('habit')} className={['h-8 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-[6px] transition-colors cursor-pointer', modalTab === 'habit' ? 'bg-[#FAFAFF] text-[#1C1C1C] border border-[#DADDD8] shadow-xs' : 'text-[#575754] hover:text-[#1C1C1C]'].join(' ')}>
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] border border-[#D97706]/55 bg-[#FEF3C7] text-[9px] font-bold leading-none text-[#B45309]">H</span>
                  <span>Habit</span>
                </button>
              </div>
            )}
            {modalTab === 'task' ? (
              <ScheduleBlockForm
                key={editingBlock?.id ?? prefillPlanId ?? 'new-task'}
                initialBlock={editingBlock}
                defaultDate={selectedDate}
                defaultLinkedPlanId={prefillPlanId}
                plans={state.status === 'ready' ? state.plans : []}
                onClose={() => { setModalOpen(false); setEditingBlock(null); setPrefillPlanId(undefined) }}
              />
            ) : (
              <HabitForm
                key={editingHabit?.id ?? 'new-habit'}
                initialHabit={editingHabit}
                onClose={() => { setModalOpen(false); setEditingHabit(null) }}
              />
            )}
          </div>
        )}
      </Dialog>

      <ConfirmDeleteDialog
        open={deletingBlock !== null}
        onOpenChange={(next) => { if (!next) setDeletingBlock(null) }}
        title="Delete Schedule Block?"
        itemLabel={deletingBlock ? `${deletingBlock.title} (${deletingBlock.startTime})` : ''}
        onConfirm={async () => { if (deletingBlock) await confirmDeleteBlock(deletingBlock) }}
      />
      <ConfirmDeleteDialog
        open={deletingHabit !== null}
        onOpenChange={(next) => { if (!next) setDeletingHabit(null) }}
        title="Delete Habit?"
        itemLabel={deletingHabit?.title ?? ''}
        onConfirm={async () => { if (deletingHabit) await confirmDeleteHabit(deletingHabit) }}
      />
    </div>
  )
}
