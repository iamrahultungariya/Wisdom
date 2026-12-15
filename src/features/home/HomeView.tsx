import type { User } from '@supabase/supabase-js'
import { format } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import {
  CalendarIcon,
  CheckIcon,
  HabitsIcon,
  ManifestIcon,
  MoneyIcon,
  RefreshIcon,
  ScheduleIcon,
  VisionIcon,
} from '../../components/icons/Icons'
import { db } from '../../db/dexie'
import { formatPaise } from '../../lib/money'
import { useAppStore } from '../../store/useAppStore'
import type { Habit, HabitLogLevel, ScheduleBlock } from '../../types/domain'
import { computeHabitStreak } from '../habits/habitStreak'
import {
  QUOTE_CATEGORIES,
  WISDOM_QUOTES,
  type QuoteCategory,
} from './quotesData'

interface HomeViewProps {
  user?: User | null
}

function getGreeting(hour: number): string {
  if (hour < 12) return 'Good Morning'
  if (hour < 17) return 'Good Afternoon'
  return 'Good Evening'
}

export function HomeView({ user }: HomeViewProps) {
  const setActiveModule = useAppStore((s) => s.setActiveModule)
  const [todayIso] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const [todayDisplay] = useState(() => format(new Date(), 'EEEE, d MMMM yyyy'))
  const [monthPrefix] = useState(() => format(new Date(), 'yyyy-MM'))
  const [greeting] = useState(() => getGreeting(new Date().getHours()))

  const firstName =
    typeof user?.user_metadata?.full_name === 'string' &&
    user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim().split(' ')[0]
      : (user?.email?.split('@')[0] ?? '')

  const [quoteCategory, setQuoteCategory] = useState<'all' | QuoteCategory>('all')
  const [quoteIndex, setQuoteIndex] = useState(() =>
    Math.floor(Math.random() * WISDOM_QUOTES.length),
  )
  const [isRefreshing, setIsRefreshing] = useState(false)

  const scheduleBlocks = useLiveQuery(
    () => db.scheduleBlocks.where('date').equals(todayIso).toArray(),
    [todayIso],
    [],
  )
  const habits = useLiveQuery(() => db.habits.toArray(), [], [])
  const habitLogs = useLiveQuery(() => db.habitLogs.toArray(), [], [])
  const transactions = useLiveQuery(() => db.transactions.toArray(), [], [])
  const calendarPlans = useLiveQuery(() => db.calendarPlans.toArray(), [], [])
  const posts = useLiveQuery(() => db.posts.toArray(), [], [])
  const youtubeScripts = useLiveQuery(() => db.youtubeScripts.toArray(), [], [])
  const visionBoards = useLiveQuery(() => db.visionBoards.toArray(), [], [])
  const manifestToday = useLiveQuery(
    () => db.manifestEntries.where('date').equals(todayIso).count(),
    [todayIso],
    0,
  )

  const filteredQuotes = useMemo(
    () =>
      quoteCategory === 'all'
        ? WISDOM_QUOTES
        : WISDOM_QUOTES.filter((q) => q.category === quoteCategory),
    [quoteCategory],
  )

  const currentQuote =
    filteredQuotes[quoteIndex % Math.max(filteredQuotes.length, 1)] ??
    WISDOM_QUOTES[0]

  const handleRefreshQuote = () => {
    setIsRefreshing(true)
    window.setTimeout(() => setIsRefreshing(false), 380)
    if (filteredQuotes.length <= 1) return
    const currentIdxInFiltered = quoteIndex % filteredQuotes.length
    let nextIdx = Math.floor(Math.random() * filteredQuotes.length)
    if (nextIdx === currentIdxInFiltered) {
      nextIdx = (currentIdxInFiltered + 1) % filteredQuotes.length
    }
    setQuoteIndex(nextIdx)
  }

  const handleSelectCategory = (cat: 'all' | QuoteCategory) => {
    setQuoteCategory(cat)
    setQuoteIndex(0)
  }

  const sortedBlocks = useMemo(
    () =>
      [...scheduleBlocks].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1
        return a.startTime.localeCompare(b.startTime)
      }),
    [scheduleBlocks],
  )
  const completedBlocksCount = scheduleBlocks.filter((b) => b.completed).length

  const toggleScheduleBlock = async (block: ScheduleBlock) => {
    await db.scheduleBlocks.update(block.id, {
      completed: !block.completed,
      updatedAt: Date.now(),
    })
  }

  const activeHabits = useMemo(
    () =>
      habits
        .filter((h) => !h.archived)
        .sort((a, b) => a.createdAt - b.createdAt),
    [habits],
  )

  const habitLogMap = useMemo(() => {
    const map = new Map<string, HabitLogLevel>()
    for (const l of habitLogs) {
      if (l.date === todayIso) {
        map.set(l.habitId, l.level)
      }
    }
    return map
  }, [habitLogs, todayIso])

  const habitsDoneToday = activeHabits.filter((h) => {
    const lvl = habitLogMap.get(h.id)
    return lvl === 'full' || lvl === 'lite'
  }).length

  const bestHabitStreak = useMemo(() => {
    let best = 0
    for (const h of activeHabits) {
      const hLogs = habitLogs.filter((l) => l.habitId === h.id)
      const s = computeHabitStreak(hLogs, todayIso)
      if (s > best) best = s
    }
    return best
  }, [activeHabits, habitLogs, todayIso])

  const handleQuickHabitLog = async (habit: Habit, level: 'full' | 'lite') => {
    const existing = habitLogs.find(
      (l) => l.habitId === habit.id && l.date === todayIso,
    )
    const now = Date.now()
    if (existing && existing.level === level) {
      await db.habitLogs.delete(existing.id)
      return
    }
    await db.habitLogs.put({
      id: existing?.id ?? `${habit.id}_${todayIso}`,
      habitId: habit.id,
      date: todayIso,
      level,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    })
  }

  const moneySnapshot = useMemo(() => {
    let incomePaise = 0
    let expensePaise = 0
    for (const tx of transactions) {
      if (!tx.date.startsWith(monthPrefix)) continue
      if (tx.type === 'credit') incomePaise += tx.amountInPaise
      else if (tx.type === 'debit') expensePaise += tx.amountInPaise
    }
    const recent = [...transactions]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
      .slice(0, 2)
    return {
      incomePaise,
      expensePaise,
      netPaise: incomePaise - expensePaise,
      recent,
    }
  }, [transactions, monthPrefix])

  const upcomingPlans = useMemo(
    () =>
      calendarPlans
        .filter((p) => !p.completed && p.date >= todayIso)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 3),
    [calendarPlans, todayIso],
  )

  const scheduledPostsCount = posts.filter((p) => p.status === 'scheduled').length
  const activeScriptsCount = youtubeScripts.filter(
    (s) => s.status !== 'published',
  ).length

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#575754]">
            {todayDisplay}
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-[#1C1C1C]">
            {greeting}
            {firstName ? `, ${firstName}` : ''}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveModule('vision')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DADDD8] bg-[#EEF0F2] px-3 py-1.5 text-xs font-medium text-[#1C1C1C] hover:bg-[#ECEBE4]"
          >
            <VisionIcon size={13} />
            Vision ({visionBoards.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('manifest')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DADDD8] bg-[#EEF0F2] px-3 py-1.5 text-xs font-medium text-[#1C1C1C] hover:bg-[#ECEBE4]"
          >
            <ManifestIcon size={13} />
            Manifest ({manifestToday})
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('money')}
            className="rounded-lg bg-[#1C1C1C] px-3 py-1.5 text-xs font-medium text-[#FAFAFF] hover:opacity-90"
          >
            + Log Money
          </button>
        </div>
      </div>

      {/* Quote + Hinglish Meaning Card */}
      <section className="surface-specular relative overflow-hidden rounded-2xl border border-[#DADDD8] bg-[#ECEBE4] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="quote-category-select"
              className="text-[11px] font-semibold uppercase tracking-wider text-[#575754]"
            >
              Quote Topic
            </label>
            <select
              id="quote-category-select"
              value={quoteCategory}
              onChange={(e) =>
                handleSelectCategory(e.target.value as 'all' | QuoteCategory)
              }
              className="rounded-lg border border-[#DADDD8] bg-[#FAFAFF] px-3 py-1.5 text-xs font-medium text-[#1C1C1C] transition focus:border-[#1C1C1C] focus:outline-none"
            >
              {QUOTE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleRefreshQuote}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DADDD8] bg-[#FAFAFF] px-3 py-1.5 text-xs font-medium text-[#1C1C1C] shadow-xs transition hover:bg-[#EEF0F2] active:scale-[0.98]"
          >
            <RefreshIcon
              size={13}
              className={
                isRefreshing
                  ? 'rotate-180 transition-transform duration-300'
                  : 'transition-transform duration-300'
              }
            />
            New Quote
          </button>
        </div>

        <div className="mt-5">
          <blockquote className="text-base font-medium leading-relaxed text-[#1C1C1C] sm:text-lg">
            &ldquo;{currentQuote.text}&rdquo;
          </blockquote>
          <div className="mt-2 flex items-center gap-2 text-xs text-[#575754]">
            <span className="font-semibold text-[#1C1C1C]">
              — {currentQuote.author}
            </span>
            <span>·</span>
            <span className="capitalize">{currentQuote.category}</span>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[#DADDD8] bg-[#FAFAFF] p-3.5 sm:p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#B45309]">
            Hinglish Meaning
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#1C1C1C] sm:text-sm">
            {currentQuote.hinglishMeaning}
          </p>
        </div>
      </section>

      {/* 4 Interactive Hub Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* 1. Today's Schedule */}
        <section className="surface-specular flex flex-col justify-between rounded-2xl border border-[#DADDD8] bg-[#EEF0F2] p-4 sm:p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#DADDD8] bg-[#FAFAFF] text-[#1C1C1C]">
                  <ScheduleIcon size={14} />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[#1C1C1C]">
                    Today&apos;s Schedule
                  </h2>
                  <p className="text-[11px] text-[#575754]">
                    {completedBlocksCount} / {scheduleBlocks.length} blocks done
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('schedule')}
                className="text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                Open →
              </button>
            </div>

            <div className="mt-3.5 space-y-2">
              {sortedBlocks.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#DADDD8] bg-[#FAFAFF] px-3 py-4 text-center text-xs text-[#575754]">
                  No time-blocks planned for today yet.
                </p>
              ) : (
                sortedBlocks.slice(0, 4).map((block) => (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => void toggleScheduleBlock(block)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#DADDD8] bg-[#FAFAFF] px-3 py-2 text-left transition hover:bg-[#ECEBE4]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          block.completed
                            ? 'border-[#15803D] bg-[#15803D] text-[#FAFAFF]'
                            : 'border-[#DADDD8] bg-[#EEF0F2]'
                        }`}
                      >
                        {block.completed && <CheckIcon size={10} />}
                      </span>
                      <span
                        className={`truncate text-xs font-medium ${
                          block.completed
                            ? 'text-[#575754] line-through'
                            : 'text-[#1C1C1C]'
                        }`}
                      >
                        {block.title}
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px] text-[#575754]">
                      {block.startTime}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </section>

        {/* 2. Today's Habits */}
        <section className="surface-specular flex flex-col justify-between rounded-2xl border border-[#DADDD8] bg-[#EEF0F2] p-4 sm:p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#DADDD8] bg-[#FAFAFF] text-[#1C1C1C]">
                  <HabitsIcon size={14} />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[#1C1C1C]">
                    Today&apos;s Habits
                  </h2>
                  <p className="text-[11px] text-[#575754]">
                    {habitsDoneToday} / {activeHabits.length} done · Best streak{' '}
                    <span className="font-medium text-[#15803D]">
                      {bestHabitStreak}d
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('habits')}
                className="text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                Open →
              </button>
            </div>

            <div className="mt-3.5 space-y-2">
              {activeHabits.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#DADDD8] bg-[#FAFAFF] px-3 py-4 text-center text-xs text-[#575754]">
                  No active habits yet. Add your first habit with Full &amp; Lite targets.
                </p>
              ) : (
                activeHabits.slice(0, 4).map((habit) => {
                  const lvl = habitLogMap.get(habit.id)
                  return (
                    <div
                      key={habit.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#DADDD8] bg-[#FAFAFF] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-[#1C1C1C]">
                          {habit.title}
                        </div>
                        <div className="truncate text-[10px] text-[#575754]">
                          {habit.fullTarget} · Lite: {habit.liteTarget}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleQuickHabitLog(habit, 'full')}
                          className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                            lvl === 'full'
                              ? 'border-[#15803D] bg-[#15803D] text-[#FAFAFF]'
                              : 'border-[#DADDD8] bg-[#EEF0F2] text-[#1C1C1C]'
                          }`}
                        >
                          Full
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleQuickHabitLog(habit, 'lite')}
                          className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                            lvl === 'lite'
                              ? 'border-[#1D4ED8] bg-[#1D4ED8] text-[#FAFAFF]'
                              : 'border-[#DADDD8] bg-[#EEF0F2] text-[#1C1C1C]'
                          }`}
                        >
                          Lite
                        </button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </section>

        {/* 3. Money Snapshot */}
        <section className="surface-specular flex flex-col justify-between rounded-2xl border border-[#DADDD8] bg-[#EEF0F2] p-4 sm:p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#DADDD8] bg-[#FAFAFF] text-[#1C1C1C]">
                  <MoneyIcon size={14} />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[#1C1C1C]">
                    Money Snapshot
                  </h2>
                  <p className="text-[11px] text-[#575754]">This month</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('money')}
                className="text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                Open →
              </button>
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-[#DADDD8] bg-[#FAFAFF] p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#575754]">
                  Income
                </div>
                <div className="mt-0.5 text-xs font-semibold text-[#15803D]">
                  {formatPaise(moneySnapshot.incomePaise)}
                </div>
              </div>
              <div className="rounded-xl border border-[#DADDD8] bg-[#FAFAFF] p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#575754]">
                  Expense
                </div>
                <div className="mt-0.5 text-xs font-semibold text-[#BE123C]">
                  {formatPaise(moneySnapshot.expensePaise)}
                </div>
              </div>
              <div className="rounded-xl border border-[#DADDD8] bg-[#FAFAFF] p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#575754]">
                  Net
                </div>
                <div className="mt-0.5 text-xs font-semibold text-[#1C1C1C]">
                  {formatPaise(moneySnapshot.netPaise)}
                </div>
              </div>
            </div>

            {moneySnapshot.recent.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                {moneySnapshot.recent.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded-lg border border-[#DADDD8] bg-[#FAFAFF] px-3 py-1.5 text-xs"
                  >
                    <span className="truncate text-[#1C1C1C]">
                      {tx.note || tx.category}
                    </span>
                    <span
                      className={`shrink-0 font-medium ${
                        tx.type === 'credit' ? 'text-[#15803D]' : 'text-[#BE123C]'
                      }`}
                    >
                      {tx.type === 'credit' ? '+' : '-'}
                      {formatPaise(tx.amountInPaise)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 4. Upcoming Plans & Creator Pulse */}
        <section className="surface-specular flex flex-col justify-between rounded-2xl border border-[#DADDD8] bg-[#EEF0F2] p-4 sm:p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#DADDD8] bg-[#FAFAFF] text-[#1C1C1C]">
                  <CalendarIcon size={14} />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[#1C1C1C]">
                    Upcoming Plans &amp; Creator
                  </h2>
                  <p className="text-[11px] text-[#575754]">
                    {scheduledPostsCount} scheduled posts · {activeScriptsCount}{' '}
                    active scripts
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('calendar')}
                className="text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                Calendar →
              </button>
            </div>

            <div className="mt-3.5 space-y-2">
              {upcomingPlans.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#DADDD8] bg-[#FAFAFF] px-3 py-4 text-center text-xs text-[#575754]">
                  No upcoming calendar plans.
                </p>
              ) : (
                upcomingPlans.map((plan) => (
                  <div
                    key={plan.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#DADDD8] bg-[#FAFAFF] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[#1C1C1C]">
                        {plan.title}
                      </div>
                      <div className="text-[10px] capitalize text-[#575754]">
                        {plan.kind.replace('_', ' ')}
                        {plan.expectedAmountInPaise
                          ? ` · ${formatPaise(plan.expectedAmountInPaise)}`
                          : ''}
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] text-[#575754]">
                      {plan.date}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
