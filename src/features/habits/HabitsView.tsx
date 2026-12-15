import { addDays, format, parseISO, subDays } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EditIcon,
  HabitsIcon,
  PlusIcon,
  ScheduleIcon,
  TrashIcon,
} from '../../components/icons/Icons'
import { Button } from '../../components/ui/Button'
import { ConfirmDeleteDialog } from '../../components/ui/ConfirmDeleteDialog'
import { DatePicker } from '../../components/ui/DatePicker'
import { Dialog } from '../../components/ui/Dialog'
import { Select } from '../../components/ui/Select'
import { TimePicker } from '../../components/ui/TimePicker'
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

function StarterIcon({ id }: { id: string }) {
  if (id === 'workout') {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />
      </svg>
    )
  }
  if (id === 'reading') {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H10a2 2 0 0 1 2 2v14.5a1.5 1.5 0 0 0-1.5-1.5H4.5A2.5 2.5 0 0 0 2 20.5v-15Z" />
        <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H14a2 2 0 0 0-2 2v14.5a1.5 1.5 0 0 1 1.5-1.5h6a2.5 2.5 0 0 1 2.5 2.5v-15Z" />
      </svg>
    )
  }
  if (id === 'focus') {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="8" />
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
      </svg>
    )
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3a6 6 0 0 0-6 6c0 4 6 11 6 11s6-7 6-11a6 6 0 0 0-6-6Z" />
      <circle cx="12" cy="9" r="2" />
    </svg>
  )
}

const STARTER_HABITS: Array<{
  iconId: 'workout' | 'reading' | 'focus' | 'mindfulness'
  title: string
  fullTarget: string
  liteTarget: string
  timeOfDay: HabitTimeOfDay
}> = [
  {
    iconId: 'workout',
    title: 'Workout',
    fullTarget: '30 min workout',
    liteTarget: '5 min stretch',
    timeOfDay: 'morning',
  },
  {
    iconId: 'reading',
    title: 'Reading',
    fullTarget: '20 pages',
    liteTarget: '2 pages',
    timeOfDay: 'evening',
  },
  {
    iconId: 'focus',
    title: 'Deep Focus',
    fullTarget: '60 min no-phone work',
    liteTarget: '15 min sprint',
    timeOfDay: 'afternoon',
  },
  {
    iconId: 'mindfulness',
    title: 'Mindfulness',
    fullTarget: '15 min meditation',
    liteTarget: '2 min breathing',
    timeOfDay: 'anytime',
  },
]

const SCHEDULE_DURATIONS = [10, 15, 30, 45, 60, 90]
const DURATION_OPTIONS = SCHEDULE_DURATIONS.map((m) => ({
  value: String(m),
  label: `${m} minutes`,
}))
const TIME_OF_DAY_OPTIONS = TIME_BUCKETS.map((b) => ({
  value: b.id,
  label: b.label,
}))

function formatHabitDateLabel(dateIso: string, todayIso: string): string {
  if (dateIso === todayIso) return 'Today'
  const todayDate = parseISO(todayIso)
  if (dateIso === format(subDays(todayDate, 1), 'yyyy-MM-dd')) {
    return 'Yesterday'
  }
  if (dateIso === format(addDays(todayDate, 1), 'yyyy-MM-dd')) {
    return 'Tomorrow'
  }
  return format(parseISO(dateIso), 'dd-MMM-yyyy')
}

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
  const tomorrowIso = useMemo(
    () => format(addDays(parseISO(todayIso), 1), 'yyyy-MM-dd'),
    [todayIso],
  )
  const [selectedDate, setSelectedDate] = useState(todayIso)
  const selectedDateLabel = useMemo(
    () => formatHabitDateLabel(selectedDate, todayIso),
    [selectedDate, todayIso],
  )
  const [modalOpen, setModalOpen] = useState(false)
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [habitToDelete, setHabitToDelete] = useState<Habit | null>(null)
  const [scheduleHabit, setScheduleHabit] = useState<Habit | null>(null)
  const [scheduleDate, setScheduleDate] = useState(todayIso)
  const [scheduleStartTime, setScheduleStartTime] = useState('07:30')
  const [scheduleDuration, setScheduleDuration] = useState(30)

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

  const openScheduleModal = (habit: Habit) => {
    const bucket = TIME_BUCKETS.find((b) => b.id === habit.timeOfDay)
    setScheduleHabit(habit)
    setScheduleDate(selectedDate)
    setScheduleStartTime(bucket?.defaultTime ?? '11:00')
    setScheduleDuration(30)
  }

  const handleConfirmScheduleBlock = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!scheduleHabit) return
    const safeDuration = Math.max(5, Math.min(480, Number(scheduleDuration) || 30))
    const now = Date.now()

    await db.scheduleBlocks.put({
      id: crypto.randomUUID(),
      title: `${scheduleHabit.title} (${scheduleHabit.fullTarget})`,
      date: scheduleDate,
      startTime: scheduleStartTime,
      durationMinutes: safeDuration,
      completed: false,
      notes: `Lite fallback: ${scheduleHabit.liteTarget}`,
      createdAt: now,
      updatedAt: now,
    })

    const bookedHabitTitle = scheduleHabit.title
    setScheduleHabit(null)
    toast.success(
      `Blocked "${bookedHabitTitle}" at ${scheduleStartTime} (${safeDuration}m)`,
      {
        action: {
          label: 'Open Schedule',
          onClick: () => setActiveModule('schedule'),
        },
      },
    )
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
          <div className="inline-flex items-center gap-1 rounded-[8px] border border-[#DADDD8] bg-[#EEF0F2] p-1">
            <button
              type="button"
              onClick={() =>
                setSelectedDate(format(subDays(parseISO(selectedDate), 1), 'yyyy-MM-dd'))
              }
              className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] text-[#575754] transition hover:bg-[#FAFAFF] hover:text-[#1C1C1C] cursor-pointer"
              aria-label="Previous day"
              title="Previous day"
            >
              <ChevronLeftIcon size={14} />
            </button>
            <DatePicker
              value={selectedDate}
              onChange={(iso) => {
                if (iso) setSelectedDate(iso)
              }}
              size="sm"
              ariaLabel="Select habit date"
              className="w-[136px]"
            />
            <button
              type="button"
              onClick={() =>
                setSelectedDate(format(addDays(parseISO(selectedDate), 1), 'yyyy-MM-dd'))
              }
              disabled={selectedDate >= tomorrowIso}
              className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] text-[#575754] transition hover:bg-[#FAFAFF] hover:text-[#1C1C1C] disabled:opacity-40 cursor-pointer"
              aria-label="Next day"
              title="Next day"
            >
              <ChevronRightIcon size={14} />
            </button>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={openCreateModal}
            className="hidden sm:inline-flex"
          >
            <PlusIcon size={14} />
            New Habit
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="surface-specular rounded-xl border border-[#DADDD8] bg-[#EEF0F2] p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#575754]">
            Done ({selectedDateLabel})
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DADDD8] bg-[#FAFAFF] px-3 py-1.5 text-xs font-medium text-[#1C1C1C] transition hover:bg-[#ECEBE4]"
              >
                <span className="text-[#575754]">
                  <StarterIcon id={s.iconId} />
                </span>
                <span>
                  {s.title} ({s.fullTarget} / {s.liteTarget})
                </span>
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

                <div className="grid gap-3.5 md:grid-cols-2">
                  {bucketHabits.map((habit) => {
                    const currentLog = logByHabitAndDate.get(
                      `${habit.id}:${selectedDate}`,
                    )
                    const hLogs = logsByHabitId.get(habit.id) ?? []
                    const streak = computeHabitStreak(hLogs, todayIso)
                    const statusAccent =
                      currentLog?.level === 'full'
                        ? 'border-l-[#15803D]'
                        : currentLog?.level === 'lite'
                          ? 'border-l-[#1D4ED8]'
                          : currentLog?.level === 'skip'
                            ? 'border-l-[#B45309]'
                            : 'border-l-[#DADDD8]'

                    return (
                      <article
                        key={habit.id}
                        className={`surface-specular group relative flex flex-col justify-between rounded-2xl border border-[#DADDD8] border-l-4 ${statusAccent} bg-[#EEF0F2] p-4 transition-all duration-150 hover:border-[#C5C8C2]`}
                      >
                        <div>
                          {/* Card Header */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="truncate text-[15px] font-semibold tracking-tight text-[#1C1C1C]">
                                  {habit.title}
                                </h3>
                                <span
                                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                                    streak > 0
                                      ? 'border-[#15803D]/25 bg-[#15803D]/10 text-[#15803D]'
                                      : 'border-[#DADDD8] bg-[#FAFAFF] text-[#575754]'
                                  }`}
                                >
                                  {streak}d streak
                                </span>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1 rounded-lg border border-[#DADDD8] bg-[#FAFAFF] p-0.5">
                              <button
                                type="button"
                                onClick={() => openScheduleModal(habit)}
                                title="Block in Schedule"
                                aria-label="Block in Schedule"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#575754] transition hover:bg-[#ECEBE4] hover:text-[#1C1C1C] cursor-pointer"
                              >
                                <ScheduleIcon size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(habit)}
                                title="Edit habit"
                                aria-label="Edit habit"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#575754] transition hover:bg-[#ECEBE4] hover:text-[#1C1C1C] cursor-pointer"
                              >
                                <EditIcon size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setHabitToDelete(habit)}
                                title="Delete habit"
                                aria-label="Delete habit"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#575754] transition hover:bg-[#BE123C]/10 hover:text-[#BE123C] cursor-pointer"
                              >
                                <TrashIcon size={13} />
                              </button>
                            </div>
                          </div>

                          {/* Structured Full / Lite Targets */}
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <div className="rounded-xl border border-[#DADDD8] bg-[#FAFAFF] px-3 py-2">
                              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#15803D]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
                                Full Target
                              </div>
                              <div className="mt-0.5 truncate text-xs font-medium text-[#1C1C1C]">
                                {habit.fullTarget}
                              </div>
                            </div>
                            <div className="rounded-xl border border-[#DADDD8] bg-[#FAFAFF] px-3 py-2">
                              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                                Lite Target
                              </div>
                              <div className="mt-0.5 truncate text-xs font-medium text-[#1C1C1C]">
                                {habit.liteTarget}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-3.5 space-y-3">
                          {/* 7-day strip */}
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#DADDD8]/70 bg-[#FAFAFF]/70 px-3 py-1.5">
                            <span className="text-[10px] font-medium uppercase tracking-wider text-[#575754]">
                              7-Day Rhythm
                            </span>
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
                                    className={`h-2.5 w-2.5 rounded-full transition-transform ${dotClass} ${
                                      dayIso === selectedDate
                                        ? 'scale-110 ring-2 ring-[#1C1C1C] ring-offset-1 ring-offset-[#FAFAFF]'
                                        : ''
                                    }`}
                                  />
                                )
                              })}
                            </div>
                          </div>

                          {/* 1-tap Full / Lite / Skip segmented buttons */}
                          <div className="grid grid-cols-3 gap-2">
                            <button
                              type="button"
                              onClick={() => void handleSetLog(habit, 'full')}
                              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition cursor-pointer ${
                                currentLog?.level === 'full'
                                  ? 'border-[#15803D] bg-[#15803D] text-[#FAFAFF] shadow-xs'
                                  : 'border-[#DADDD8] bg-[#FAFAFF] text-[#1C1C1C] hover:bg-[#ECEBE4]'
                              }`}
                            >
                              {currentLog?.level === 'full' && <CheckIcon size={12} />}
                              Full
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleSetLog(habit, 'lite')}
                              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition cursor-pointer ${
                                currentLog?.level === 'lite'
                                  ? 'border-[#1D4ED8] bg-[#1D4ED8] text-[#FAFAFF] shadow-xs'
                                  : 'border-[#DADDD8] bg-[#FAFAFF] text-[#1C1C1C] hover:bg-[#ECEBE4]'
                              }`}
                            >
                              {currentLog?.level === 'lite' && <CheckIcon size={12} />}
                              Lite
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleSetLog(habit, 'skip')}
                              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition cursor-pointer ${
                                currentLog?.level === 'skip'
                                  ? 'border-[#B45309] bg-[#B45309] text-[#FAFAFF] shadow-xs'
                                  : 'border-[#DADDD8] bg-[#FAFAFF] text-[#575754] hover:bg-[#ECEBE4] hover:text-[#1C1C1C]'
                              }`}
                            >
                              Rest / Skip
                            </button>
                          </div>
                        </div>
                      </article>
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
      <Dialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingHabit ? 'Edit Habit' : 'New Habit'}
        description="Set a Full target for strong days and a Lite fallback to protect your streak."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleSaveHabit(e)} className="space-y-4">
          <div>
            <label
              htmlFor="habit-title-input"
              className="block text-xs font-medium text-[#1C1C1C]"
            >
              Habit Name
            </label>
            <input
              id="habit-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Workout, Reading, Deep Focus"
              className="mt-1.5 h-10 w-full rounded-[8px] border border-[#DADDD8] bg-[#EEF0F2] px-3 text-sm text-[#1C1C1C] transition focus:border-[#1C1C1C] focus:bg-[#FAFAFF] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#DADDD8] bg-[#EEF0F2]/60 p-3">
              <label
                htmlFor="habit-full-target"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#15803D]"
              >
                <span className="h-2 w-2 rounded-full bg-[#15803D]" />
                Full Target
              </label>
              <p className="mt-0.5 text-[11px] text-[#575754]">Strong day goal</p>
              <input
                id="habit-full-target"
                type="text"
                value={fullTarget}
                onChange={(e) => setFullTarget(e.target.value)}
                placeholder="e.g. 30 min gym"
                className="mt-2 h-9 w-full rounded-[8px] border border-[#DADDD8] bg-[#FAFAFF] px-3 text-sm text-[#1C1C1C] transition focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-[#DADDD8] bg-[#EEF0F2]/60 p-3">
              <label
                htmlFor="habit-lite-target"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8]"
              >
                <span className="h-2 w-2 rounded-full bg-[#1D4ED8]" />
                Lite Target
              </label>
              <p className="mt-0.5 text-[11px] text-[#575754]">Keep-alive minimum</p>
              <input
                id="habit-lite-target"
                type="text"
                value={liteTarget}
                onChange={(e) => setLiteTarget(e.target.value)}
                placeholder="e.g. 5 min stretch"
                className="mt-2 h-9 w-full rounded-[8px] border border-[#DADDD8] bg-[#FAFAFF] px-3 text-sm text-[#1C1C1C] transition focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="habit-time-of-day"
              className="block text-xs font-medium text-[#1C1C1C] mb-1.5"
            >
              Time of Day
            </label>
            <Select
              id="habit-time-of-day"
              searchable={false}
              ariaLabel="Time of Day"
              value={timeOfDay}
              onChange={(val) => setTimeOfDay(val as HabitTimeOfDay)}
              options={TIME_OF_DAY_OPTIONS}
            />
          </div>

          {formError && (
            <p className="rounded-lg border border-[#BE123C]/25 bg-[#BE123C]/10 px-3 py-2 text-xs font-medium text-[#BE123C]">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-[#DADDD8] pt-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              {editingHabit ? 'Save Changes' : 'Create Habit'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Block in Schedule Slot Modal */}
      <Dialog
        open={Boolean(scheduleHabit)}
        onOpenChange={(open) => {
          if (!open) setScheduleHabit(null)
        }}
        title="Block in Schedule"
        description="Reserve a dedicated time-block on your schedule for this habit."
        maxWidthClass="max-w-sm"
      >
        {scheduleHabit && (
          <form
            onSubmit={(e) => void handleConfirmScheduleBlock(e)}
            className="space-y-4"
          >
            <div className="rounded-xl border border-[#DADDD8] bg-[#EEF0F2] px-3.5 py-2.5">
              <div className="text-sm font-semibold text-[#1C1C1C]">
                {scheduleHabit.title}
              </div>
              <div className="mt-0.5 text-xs text-[#575754]">
                Full: {scheduleHabit.fullTarget} · Lite: {scheduleHabit.liteTarget}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="habit-schedule-date"
                  className="block text-xs font-medium text-[#1C1C1C] mb-1.5"
                >
                  Date
                </label>
                <DatePicker
                  id="habit-schedule-date"
                  value={scheduleDate}
                  onChange={(iso) => {
                    if (iso) setScheduleDate(iso)
                  }}
                  ariaLabel="Schedule date"
                />
              </div>

              <div>
                <label
                  htmlFor="habit-schedule-time"
                  className="block text-xs font-medium text-[#1C1C1C] mb-1.5"
                >
                  Start Time
                </label>
                <TimePicker
                  id="habit-schedule-time"
                  value={scheduleStartTime}
                  onChange={setScheduleStartTime}
                  ariaLabel="Schedule start time"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="habit-schedule-duration"
                className="block text-xs font-medium text-[#1C1C1C] mb-1.5"
              >
                Duration
              </label>
              <Select
                id="habit-schedule-duration"
                searchable={false}
                ariaLabel="Schedule duration"
                value={String(scheduleDuration)}
                onChange={(val) => setScheduleDuration(Number(val))}
                options={DURATION_OPTIONS}
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-[#DADDD8] pt-4">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setScheduleHabit(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Add to Schedule
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      <ConfirmDeleteDialog
        open={Boolean(habitToDelete)}
        onOpenChange={(open) => {
          if (!open) setHabitToDelete(null)
        }}
        title="Delete Habit"
        itemLabel={habitToDelete?.title ?? ''}
        description="This removes the habit and all its logged check-ins from your local database and synced devices."
        onConfirm={async () => {
          if (habitToDelete) {
            await handleDeleteHabit(habitToDelete)
          }
        }}
      />
    </div>
  )
}
