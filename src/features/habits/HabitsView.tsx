import * as Dialog from '@radix-ui/react-dialog'
import { addDays, format, parseISO, subDays } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  CheckIcon,
  CloseIcon,
  EditIcon,
  HabitsIcon,
  PlusIcon,
  ScheduleIcon,
  TrashIcon,
} from '../../components/icons/Icons'
import { db } from '../../db/dexie'
import { habitSchema } from '../../lib/schemas'
import { useAppStore } from '../../store/useAppStore'
import type {
  Habit,
  HabitLog,
  HabitLogLevel,
  HabitTimeOfDay,
} from '../../types/domain'
import {
  WEEKLY_SKIP_BUDGET,
  computeHabitStreak,
  countWeeklySkips,
  getTimeOfDayFrictionInsight,
} from './habitStreak'

const TIME_BUCKETS: Array<{
  id: HabitTimeOfDay
  label: string
  defaultTime: string
}> = [
  { id: 'morning', label: 'Morning', defaultTime: '07:30' },
  { id: 'afternoon', label: 'Afternoon', defaultTime: '14:00' },
  { id: 'evening', label: 'Evening', defaultTime: '19:30' },
  { id: 'anytime', label: 'Anytime', defaultTime: '11:00' },
]

const STARTER_HABITS: Array<{
  title: string
  fullTarget: string
  liteTarget: string
  timeOfDay: HabitTimeOfDay
}> = [
  {
    title: 'Workout',
    fullTarget: '30 min workout',
    liteTarget: '5 min stretch',
    timeOfDay: 'morning',
  },
  {
    title: 'Reading',
    fullTarget: '20 pages',
    liteTarget: '2 pages',
    timeOfDay: 'evening',
  },
  {
    title: 'Deep Focus',
    fullTarget: '60 min no-phone work',
    liteTarget: '15 min sprint',
    timeOfDay: 'afternoon',
  },
  {
    title: 'Mindfulness',
    fullTarget: '15 min meditation',
    liteTarget: '2 min breathing',
    timeOfDay: 'anytime',
  },
]

function buildLast7Days(anchorIso: string): string[] {
  const anchor = parseISO(anchorIso)
  const days: string[] = []
  for (let i = 6; i >= 0; i -= 1) {
    days.push(format(subDays(anchor, i), 'yyyy-MM-dd'))
  }
  return days
}

export function HabitsView() {
  const setActiveModule = useAppStore((s) => s.setActiveModule)
  const [todayIso] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const [selectedDate, setSelectedDate] = useState(todayIso)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)

  const [title, setTitle] = useState('')
  const [fullTarget, setFullTarget] = useState('')
  const [liteTarget, setLiteTarget] = useState('')
  const [timeOfDay, setTimeOfDay] = useState<HabitTimeOfDay>('morning')
  const [formError, setFormError] = useState<string | null>(null)

  const habits = useLiveQuery(() => db.habits.toArray(), [], [])
  const logs = useLiveQuery(() => db.habitLogs.toArray(), [], [])

  const activeHabits = useMemo(
    () =>
      habits
        .filter((h) => !h.archived)
        .sort((a, b) => a.createdAt - b.createdAt),
    [habits],
  )

  const logsByHabitId = useMemo(() => {
    const map = new Map<string, HabitLog[]>()
    for (const log of logs) {
      const list = map.get(log.habitId) ?? []
      list.push(log)
      map.set(log.habitId, list)
    }
    return map
  }, [logs])

  const logByHabitAndDate = useMemo(() => {
    const map = new Map<string, HabitLog>()
    for (const log of logs) {
      map.set(`${log.habitId}:${log.date}`, log)
    }
    return map
  }, [logs])

  const last7Days = useMemo(() => buildLast7Days(todayIso), [todayIso])

  const weeklySkipsUsed = useMemo(
    () => countWeeklySkips(logs, todayIso),
    [logs, todayIso],
  )

  const summary = useMemo(() => {
    let doneToday = 0
    let fullToday = 0
    let liteToday = 0
    let bestStreak = 0

    for (const h of activeHabits) {
      const todayLog = logByHabitAndDate.get(`${h.id}:${selectedDate}`)
      if (todayLog) {
        if (todayLog.level === 'full') {
          doneToday += 1
          fullToday += 1
        } else if (todayLog.level === 'lite') {
          doneToday += 1
          liteToday += 1
        }
      }
      const hLogs = logsByHabitId.get(h.id) ?? []
      const streak = computeHabitStreak(hLogs, todayIso)
      if (streak > bestStreak) bestStreak = streak
    }

    let weekDone = 0
    const weekTotal = activeHabits.length * 7
    for (const h of activeHabits) {
      for (const day of last7Days) {
        const l = logByHabitAndDate.get(`${h.id}:${day}`)
        if (l && (l.level === 'full' || l.level === 'lite')) {
          weekDone += 1
        }
      }
    }
    const consistencyPct =
      weekTotal > 0 ? Math.round((weekDone / weekTotal) * 100) : 0

    return {
      doneToday,
      fullToday,
      liteToday,
      totalActive: activeHabits.length,
      bestStreak,
      consistencyPct,
    }
  }, [activeHabits, last7Days, logByHabitAndDate, logsByHabitId, selectedDate, todayIso])

  const frictionInsight = useMemo(
    () => getTimeOfDayFrictionInsight(activeHabits, logs, todayIso),
    [activeHabits, logs, todayIso],
  )

  const openCreateModal = () => {
    setEditingHabit(null)
    setTitle('')
    setFullTarget('')
    setLiteTarget('')
    setTimeOfDay('morning')
    setFormError(null)
    setModalOpen(true)
  }

  const openEditModal = (habit: Habit) => {
    setEditingHabit(habit)
    setTitle(habit.title)
    setFullTarget(habit.fullTarget)
    setLiteTarget(habit.liteTarget)
    setTimeOfDay(habit.timeOfDay)
    setFormError(null)
    setModalOpen(true)
  }

  const handleSaveHabit = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = habitSchema.safeParse({
      title,
      fullTarget,
      liteTarget,
      timeOfDay,
    })
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid habit details')
      return
    }

    const now = Date.now()
    if (editingHabit) {
      await db.habits.update(editingHabit.id, {
        ...parsed.data,
        updatedAt: now,
      })
      toast.success('Habit updated')
    } else {
      await db.habits.put({
        id: crypto.randomUUID(),
        ...parsed.data,
        archived: false,
        createdAt: now,
        updatedAt: now,
      })
      toast.success('Habit added')
    }
    setModalOpen(false)
  }

  const handleAddStarter = async (starter: (typeof STARTER_HABITS)[number]) => {
    const now = Date.now()
    await db.habits.put({
      id: crypto.randomUUID(),
      title: starter.title,
      fullTarget: starter.fullTarget,
      liteTarget: starter.liteTarget,
      timeOfDay: starter.timeOfDay,
      archived: false,
      createdAt: now,
      updatedAt: now,
    })
    toast.success(`Added "${starter.title}"`)
  }

  const handleDeleteHabit = async (habit: Habit) => {
    const habitLogs = logsByHabitId.get(habit.id) ?? []
    await db.transaction('rw', [db.habits, db.habitLogs], async () => {
      await db.habits.delete(habit.id)
      if (habitLogs.length > 0) {
        await db.habitLogs.bulkDelete(habitLogs.map((l) => l.id))
      }
    })
    toast.success(`Deleted "${habit.title}"`)
  }

  const handleSetLog = async (habit: Habit, level: HabitLogLevel) => {
    const key = `${habit.id}:${selectedDate}`
    const existing = logByHabitAndDate.get(key)
    const now = Date.now()

    if (existing && existing.level === level) {
      await db.habitLogs.delete(existing.id)
      return
    }

    if (
      level === 'skip' &&
      (!existing || existing.level !== 'skip') &&
      weeklySkipsUsed >= WEEKLY_SKIP_BUDGET
    ) {
      toast('Weekly rest budget reached (2/2) — still logged so you can recover cleanly.')
    }

    const id = existing?.id ?? `${habit.id}_${selectedDate}`
    await db.habitLogs.put({
      id,
      habitId: habit.id,
      date: selectedDate,
      level,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    })
  }

  const handleBlockInSchedule = async (habit: Habit) => {
    const bucket = TIME_BUCKETS.find((b) => b.id === habit.timeOfDay)
    const startTime = bucket?.defaultTime ?? '11:00'
    const now = Date.now()

    await db.scheduleBlocks.put({
      id: crypto.randomUUID(),
      title: `${habit.title} (${habit.fullTarget})`,
      date: selectedDate,
      startTime,
      durationMinutes: 30,
      completed: false,
      notes: `Lite fallback: ${habit.liteTarget}`,
      createdAt: now,
      updatedAt: now,
    })

    toast.success(`Blocked "${habit.title}" at ${startTime}`, {
      action: {
        label: 'Open Schedule',
        onClick: () => setActiveModule('schedule'),
      },
    })
  }

  return (
    <div className="space-y-6 pb-20 sm:pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#1C1C1C]">
            Habits
          </h1>
          <p className="mt-0.5 text-sm text-[#575754]">
            Full on strong days, Lite on busy days — keep your momentum alive without guilt.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-[#DADDD8] bg-[#EEF0F2] p-0.5 text-xs">
            <button
              type="button"
              onClick={() =>
                setSelectedDate(format(subDays(parseISO(selectedDate), 1), 'yyyy-MM-dd'))
              }
              className="rounded-md px-2 py-1 text-[#575754] hover:bg-[#FAFAFF] hover:text-[#1C1C1C]"
              aria-label="Previous day"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(todayIso)}
              className="rounded-md px-2.5 py-1 font-medium text-[#1C1C1C] hover:bg-[#FAFAFF]"
            >
              {selectedDate === todayIso ? 'Today' : selectedDate}
            </button>
            <button
              type="button"
              onClick={() =>
                setSelectedDate(format(addDays(parseISO(selectedDate), 1), 'yyyy-MM-dd'))
              }
              disabled={selectedDate >= todayIso}
              className="rounded-md px-2 py-1 text-[#575754] hover:bg-[#FAFAFF] hover:text-[#1C1C1C] disabled:opacity-40"
              aria-label="Next day"
            >
              Next
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#1C1C1C] px-3 py-2 text-xs font-medium text-[#FAFAFF] hover:opacity-90"
          >
            <PlusIcon size={14} />
            New Habit
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="surface-specular rounded-xl border border-[#DADDD8] bg-[#EEF0F2] p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#575754]">
            Done ({selectedDate === todayIso ? 'Today' : selectedDate})
          </div>
          <div className="mt-1 text-xl font-semibold text-[#1C1C1C]">
            {summary.doneToday}
            <span className="text-sm font-normal text-[#575754]">
              {' '}
              / {summary.totalActive}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-[#575754]">
            {summary.fullToday} Full · {summary.liteToday} Lite
          </div>
        </div>

        <div className="surface-specular rounded-xl border border-[#DADDD8] bg-[#EEF0F2] p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#575754]">
            Rest / Sick Tokens
          </div>
          <div className="mt-1 text-xl font-semibold text-[#1C1C1C]">
            {weeklySkipsUsed}
            <span className="text-sm font-normal text-[#575754]">
              {' '}
              / {WEEKLY_SKIP_BUDGET}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-[#575754]">
            Weekly freeze allowance
          </div>
        </div>

        <div className="surface-specular rounded-xl border border-[#DADDD8] bg-[#EEF0F2] p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#575754]">
            Best Active Streak
          </div>
          <div className="mt-1 text-xl font-semibold text-[#15803D]">
            {summary.bestStreak}d
          </div>
          <div className="mt-1 text-[11px] text-[#575754]">
            Full, Lite &amp; Skip preserve
          </div>
        </div>

        <div className="surface-specular rounded-xl border border-[#DADDD8] bg-[#EEF0F2] p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#575754]">
            7-Day Consistency
          </div>
          <div className="mt-1 text-xl font-semibold text-[#1C1C1C]">
            {summary.consistencyPct}%
          </div>
          <div className="mt-1 text-[11px] text-[#575754]">
            Across active habits
          </div>
        </div>
      </div>

      {frictionInsight && (
        <div className="rounded-xl border border-[#DADDD8] bg-[#ECEBE4] px-4 py-3 text-xs text-[#1C1C1C]">
          <span className="font-semibold text-[#B45309]">Pattern tip: </span>
          {frictionInsight}
        </div>
      )}

      {activeHabits.length === 0 ? (
        <div className="surface-specular rounded-2xl border border-[#DADDD8] bg-[#EEF0F2] p-6 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-[#DADDD8] bg-[#FAFAFF] text-[#1C1C1C]">
            <HabitsIcon size={18} />
          </div>
          <h2 className="mt-3 text-base font-semibold text-[#1C1C1C]">
            Start with 1–3 realistic habits
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#575754]">
            Every habit has a Full target for normal days and a Lite target for low-energy days. Pick a starter below or create your own.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {STARTER_HABITS.map((s) => (
              <button
                key={s.title}
                type="button"
                onClick={() => void handleAddStarter(s)}
                className="rounded-lg border border-[#DADDD8] bg-[#FAFAFF] px-3 py-1.5 text-xs font-medium text-[#1C1C1C] hover:bg-[#ECEBE4]"
              >
                + {s.title} ({s.fullTarget} / {s.liteTarget})
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1C1C1C] px-4 py-2 text-xs font-medium text-[#FAFAFF] hover:opacity-90"
          >
            <PlusIcon size={14} />
            Create Custom Habit
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {TIME_BUCKETS.map((bucket) => {
            const bucketHabits = activeHabits.filter(
              (h) => h.timeOfDay === bucket.id,
            )
            if (bucketHabits.length === 0) return null

            return (
              <section key={bucket.id} className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#575754]">
                    {bucket.label}
                  </h2>
                  <span className="text-[11px] text-[#575754]">
                    {bucketHabits.length} {bucketHabits.length === 1 ? 'habit' : 'habits'}
                  </span>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  {bucketHabits.map((habit) => {
                    const currentLog = logByHabitAndDate.get(
                      `${habit.id}:${selectedDate}`,
                    )
                    const hLogs = logsByHabitId.get(habit.id) ?? []
                    const streak = computeHabitStreak(hLogs, todayIso)

                    return (
                      <div
                        key={habit.id}
                        className="surface-specular rounded-xl border border-[#DADDD8] bg-[#EEF0F2] p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-semibold text-[#1C1C1C]">
                                {habit.title}
                              </h3>
                              <span className="rounded-md border border-[#DADDD8] bg-[#FAFAFF] px-1.5 py-0.5 text-[11px] font-medium text-[#15803D]">
                                {streak}d streak
                              </span>
                            </div>
                            <div className="mt-1 space-y-0.5 text-xs text-[#575754]">
                              <div>
                                <span className="font-medium text-[#1C1C1C]">Full:</span>{' '}
                                {habit.fullTarget}
                              </div>
                              <div>
                                <span className="font-medium text-[#1D4ED8]">Lite:</span>{' '}
                                {habit.liteTarget}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleBlockInSchedule(habit)}
                              title="Block in Today's Schedule"
                              className="rounded-md border border-[#DADDD8] bg-[#FAFAFF] p-1.5 text-[#575754] hover:text-[#1C1C1C]"
                            >
                              <ScheduleIcon size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(habit)}
                              title="Edit habit"
                              className="rounded-md border border-[#DADDD8] bg-[#FAFAFF] p-1.5 text-[#575754] hover:text-[#1C1C1C]"
                            >
                              <EditIcon size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteHabit(habit)}
                              title="Delete habit"
                              className="rounded-md border border-[#DADDD8] bg-[#FAFAFF] p-1.5 text-[#575754] hover:text-[#BE123C]"
                            >
                              <TrashIcon size={13} />
                            </button>
                          </div>
                        </div>

                        {/* 7-day strip */}
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {last7Days.map((dayIso) => {
                              const l = logByHabitAndDate.get(`${habit.id}:${dayIso}`)
                              let dotClass = 'bg-[#DADDD8]'
                              let label = 'Not logged'
                              if (l?.level === 'full') {
                                dotClass = 'bg-[#15803D]'
                                label = 'Full'
                              } else if (l?.level === 'lite') {
                                dotClass = 'bg-[#1D4ED8]'
                                label = 'Lite'
                              } else if (l?.level === 'skip') {
                                dotClass = 'bg-[#B45309]'
                                label = 'Rest/Skip'
                              }
                              return (
                                <span
                                  key={dayIso}
                                  title={`${dayIso}: ${label}`}
                                  className={`h-2.5 w-2.5 rounded-full ${dotClass} ${
                                    dayIso === selectedDate
                                      ? 'ring-2 ring-[#1C1C1C] ring-offset-1 ring-offset-[#EEF0F2]'
                                      : ''
                                  }`}
                                />
                              )
                            })}
                          </div>
                          <span className="text-[10px] text-[#575754]">Last 7d</span>
                        </div>

                        {/* 1-tap Full / Lite / Skip buttons */}
                        <div className="mt-3 grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => void handleSetLog(habit, 'full')}
                            className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                              currentLog?.level === 'full'
                                ? 'border-[#15803D] bg-[#15803D] text-[#FAFAFF]'
                                : 'border-[#DADDD8] bg-[#FAFAFF] text-[#1C1C1C] hover:bg-[#ECEBE4]'
                            }`}
                          >
                            {currentLog?.level === 'full' && <CheckIcon size={12} />}
                            Full
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleSetLog(habit, 'lite')}
                            className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                              currentLog?.level === 'lite'
                                ? 'border-[#1D4ED8] bg-[#1D4ED8] text-[#FAFAFF]'
                                : 'border-[#DADDD8] bg-[#FAFAFF] text-[#1C1C1C] hover:bg-[#ECEBE4]'
                            }`}
                          >
                            {currentLog?.level === 'lite' && <CheckIcon size={12} />}
                            Lite
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleSetLog(habit, 'skip')}
                            className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                              currentLog?.level === 'skip'
                                ? 'border-[#B45309] bg-[#B45309] text-[#FAFAFF]'
                                : 'border-[#DADDD8] bg-[#FAFAFF] text-[#575754] hover:bg-[#ECEBE4] hover:text-[#1C1C1C]'
                            }`}
                          >
                            Rest / Skip
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}

      {/* Mobile Floating Action Button */}
      <button
        type="button"
        onClick={openCreateModal}
        className="sm:hidden fixed bottom-20 right-4 z-20 inline-flex items-center gap-1.5 rounded-full bg-[#1C1C1C] px-4 py-3 text-xs font-semibold text-[#FAFAFF] shadow-lg"
      >
        <PlusIcon size={14} />
        Add Habit
      </button>

      {/* Add / Edit Modal */}
      <Dialog.Root open={modalOpen} onOpenChange={setModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[#DADDD8] bg-[#FAFAFF] p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <Dialog.Title className="text-base font-semibold text-[#1C1C1C]">
                {editingHabit ? 'Edit Habit' : 'New Habit'}
              </Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="rounded-lg p-1 text-[#575754] hover:bg-[#EEF0F2] hover:text-[#1C1C1C]"
                  aria-label="Close"
                >
                  <CloseIcon size={16} />
                </button>
              </Dialog.Close>
            </div>

            <form onSubmit={(e) => void handleSaveHabit(e)} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#1C1C1C]">
                  Habit Name
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Workout, Reading, Coding"
                  className="mt-1 w-full rounded-lg border border-[#DADDD8] bg-[#EEF0F2] px-3 py-2 text-sm text-[#1C1C1C] focus:border-[#1C1C1C] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#15803D]">
                    Full Target (Strong day)
                  </label>
                  <input
                    type="text"
                    value={fullTarget}
                    onChange={(e) => setFullTarget(e.target.value)}
                    placeholder="e.g. 30 min gym"
                    className="mt-1 w-full rounded-lg border border-[#DADDD8] bg-[#EEF0F2] px-3 py-2 text-sm text-[#1C1C1C] focus:border-[#1C1C1C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1D4ED8]">
                    Lite Target (Keep alive)
                  </label>
                  <input
                    type="text"
                    value={liteTarget}
                    onChange={(e) => setLiteTarget(e.target.value)}
                    placeholder="e.g. 5 min stretch"
                    className="mt-1 w-full rounded-lg border border-[#DADDD8] bg-[#EEF0F2] px-3 py-2 text-sm text-[#1C1C1C] focus:border-[#1C1C1C] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1C1C1C]">
                  Time of Day
                </label>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                  {TIME_BUCKETS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setTimeOfDay(b.id)}
                      className={`rounded-lg border px-2 py-1.5 text-xs font-medium ${
                        timeOfDay === b.id
                          ? 'border-[#1C1C1C] bg-[#1C1C1C] text-[#FAFAFF]'
                          : 'border-[#DADDD8] bg-[#EEF0F2] text-[#575754] hover:text-[#1C1C1C]'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              {formError && (
                <p className="text-xs font-medium text-[#BE123C]">{formError}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Dialog.Close asChild>
                  <button
                    type="button"
                    className="rounded-lg border border-[#DADDD8] bg-[#EEF0F2] px-3.5 py-2 text-xs font-medium text-[#1C1C1C]"
                  >
                    Cancel
                  </button>
                </Dialog.Close>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1C1C1C] px-4 py-2 text-xs font-medium text-[#FAFAFF] hover:opacity-90"
                >
                  {editingHabit ? 'Save Changes' : 'Create Habit'}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
