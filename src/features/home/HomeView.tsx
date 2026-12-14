import type { User } from '@supabase/supabase-js'
import { format } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import {
  ArrowUpRightIcon,
  CalendarIcon,
  CheckIcon,
  ManifestIcon,
  MoneyIcon,
  ScheduleIcon,
  VisionIcon,
} from '../../components/icons/Icons'
import { db } from '../../db/dexie'
import { formatPaise } from '../../lib/money'
import { useAppStore } from '../../store/useAppStore'

interface HomeViewProps {
  user: User | null
}

function getGreeting(hour: number): string {
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function HomeView({ user }: HomeViewProps) {
  const setActiveModule = useAppStore((s) => s.setActiveModule)
  const [nowMeta] = useState(() => {
    const now = new Date()
    return {
      iso: format(now, 'yyyy-MM-dd'),
      dateLabel: format(now, 'EEEE, MMMM d'),
      greeting: getGreeting(now.getHours()),
      nowMs: now.getTime(),
    }
  })

  const rawName =
    typeof user?.user_metadata?.full_name === 'string' &&
    user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim().split(' ')[0]
      : user?.email?.split('@')[0] ?? ''

  const boards = useLiveQuery(() => db.visionBoards.toArray(), [], [])
  const visionNodes = useLiveQuery(
    () =>
      db.visionNodes
        .filter(
          (n) =>
            !n.archivedAt &&
            n.timelineStage !== 'achieved' &&
            n.type !== 'frame' &&
            n.type !== 'drawing',
        )
        .toArray(),
    [],
    [],
  )
  const achievedCount = useLiveQuery(
    () => db.visionNodes.where('timelineStage').equals('achieved').count(),
    [],
    0,
  )

  const todayManifests = useLiveQuery(
    () =>
      db.manifestEntries
        .where('date')
        .equals(nowMeta.iso)
        .filter((e) => !e.archivedAt && !e.isLockedLetter)
        .toArray(),
    [nowMeta.iso],
    [],
  )

  const affirmations = useLiveQuery(
    () => db.affirmations.orderBy('createdAt').reverse().toArray(),
    [],
    [],
  )

  const todaySchedule = useLiveQuery(
    () =>
      db.scheduleBlocks
        .where('date')
        .equals(nowMeta.iso)
        .sortBy('startTime'),
    [nowMeta.iso],
    [],
  )

  const upcomingPlansCount = useLiveQuery(
    () =>
      db.calendarPlans
        .filter((p) => !p.completed && p.date >= nowMeta.iso)
        .count(),
    [nowMeta.iso],
    0,
  )

  const transactions = useLiveQuery(() => db.transactions.toArray(), [], [])

  const spotlightVision =
    visionNodes.find((n) => n.timelineStage === 'working_on') ??
    visionNodes.find((n) => n.timelineStage === 'next_90_days') ??
    visionNodes[0] ??
    null

  const spotlightBoard = spotlightVision
    ? boards.find((b) => b.id === spotlightVision.boardId)
    : boards[0]

  const morningDone = todayManifests.some((e) => e.mode === 'morning')
  const nightDone = todayManifests.some((e) => e.mode === 'night')
  const todayWords = todayManifests.reduce((sum, e) => sum + e.wordCount, 0)

  const spotlightAffirmation =
    affirmations.find((a) => a.isFavorite) ?? affirmations[0] ?? null

  const completedScheduleCount = todaySchedule.filter((b) => b.completed).length

  const netBalancePaise = transactions.reduce(
    (sum, t) => sum + (t.type === 'credit' ? t.amountInPaise : -t.amountInPaise),
    0,
  )

  async function toggleScheduleBlock(id: string, completed: boolean) {
    await db.scheduleBlocks.update(id, {
      completed: !completed,
      updatedAt: Date.now(),
    })
  }

  return (
    <div className="space-y-6">
      {/* Hero Greeting */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#DADDD8]">
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-wider text-[#575754]">
            {nowMeta.dateLabel}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.035em] leading-[1.08] text-[#1C1C1C]">
            {nowMeta.greeting}
            {rawName ? `, ${rawName}.` : '.'}
          </h1>
          <p className="text-sm text-[#575754]">
            Become, one day at a time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveModule('vision')}
            className="h-9 inline-flex items-center gap-1.5 px-3.5 text-xs font-medium rounded-[8px] bg-[#EEF0F2] hover:bg-[#ECEBE4] border border-[#DADDD8] text-[#1C1C1C] cursor-pointer transition-colors"
          >
            <VisionIcon size={14} />
            <span>Vision Studio</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('manifest')}
            className="h-9 inline-flex items-center gap-1.5 px-3.5 text-xs font-medium rounded-[8px] bg-[#1C1C1C] text-[#FAFAFF] hover:opacity-90 cursor-pointer transition-opacity"
          >
            <ManifestIcon size={14} />
            <span>Write Manifest</span>
          </button>
        </div>
      </section>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column: Vision Spotlight + Today's Schedule */}
        <div className="lg:col-span-7 space-y-4">
          {/* Today's Vision Spotlight */}
          <section className="rounded-[16px] border border-[#DADDD8] bg-[#FAFAFF] p-5 sm:p-6 surface-specular space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-[5px] bg-[#EEF0F2] text-[#575754] border border-[#DADDD8]">
                  Today&apos;s Vision
                </span>
                {spotlightBoard && (
                  <span className="text-xs font-medium text-[#575754]">
                    {spotlightBoard.title}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('vision')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1C1C1C] hover:underline cursor-pointer"
              >
                <span>Open Canvas</span>
                <ArrowUpRightIcon size={13} />
              </button>
            </div>

            {spotlightVision ? (
              <div className="space-y-3">
                <h2 className="text-lg sm:text-xl font-semibold tracking-[-0.025em] leading-snug text-[#1C1C1C]">
                  {spotlightVision.data.title ||
                    spotlightVision.data.text ||
                    'Active Vision'}
                </h2>
                {spotlightVision.data.title && spotlightVision.data.text && (
                  <p className="text-xs sm:text-sm leading-[1.6] text-[#575754] line-clamp-3">
                    {spotlightVision.data.text}
                  </p>
                )}
                {spotlightVision.type === 'goal' && (
                  <div className="flex items-center gap-3 pt-1">
                    <div className="flex-1 h-2 rounded-full bg-[#EEF0F2] overflow-hidden">
                      <div
                        className="h-full bg-[#1C1C1C] transition-all duration-200"
                        style={{
                          width: `${spotlightVision.data.progress ?? 0}%`,
                        }}
                      />
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-[#1C1C1C]">
                      {spotlightVision.data.progress ?? 0}%
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-4 pt-2 border-t border-[#DADDD8] text-[11px] text-[#575754] tabular-nums">
                  <span>{boards.length} boards</span>
                  <span>{visionNodes.length} active visions</span>
                  <span>{achievedCount} achieved</span>
                </div>
              </div>
            ) : (
              <div className="py-4 space-y-2">
                <p className="text-sm font-medium text-[#1C1C1C]">
                  See the life you want.
                </p>
                <p className="text-xs text-[#575754]">
                  Add sticky notes, goal cards, or images on your Vision Studio canvas to anchor your daily focus here.
                </p>
              </div>
            )}
          </section>

          {/* Today's Schedule */}
          <section className="rounded-[16px] border border-[#DADDD8] bg-[#FAFAFF] p-5 sm:p-6 surface-specular space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ScheduleIcon size={15} className="text-[#575754]" />
                <h2 className="text-sm font-semibold text-[#1C1C1C]">
                  Today&apos;s Schedule
                </h2>
                {todaySchedule.length > 0 && (
                  <span className="text-[11px] font-medium tabular-nums px-2 py-0.5 rounded-full bg-[#EEF0F2] text-[#575754] border border-[#DADDD8]">
                    {completedScheduleCount}/{todaySchedule.length}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('schedule')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1C1C1C] hover:underline cursor-pointer"
              >
                <span>View All</span>
                <ArrowUpRightIcon size={13} />
              </button>
            </div>

            {todaySchedule.length === 0 ? (
              <div className="rounded-[10px] border border-dashed border-[#DADDD8] bg-[#EEF0F2]/40 p-5 text-center space-y-2">
                <p className="text-xs text-[#575754]">
                  No time-blocks scheduled for today yet.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveModule('schedule')}
                  className="h-8 px-3 text-xs font-medium rounded-[6px] bg-[#EEF0F2] hover:bg-[#ECEBE4] border border-[#DADDD8] text-[#1C1C1C] cursor-pointer"
                >
                  Plan Today
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#DADDD8] border border-[#DADDD8] rounded-[10px] overflow-hidden">
                {todaySchedule.slice(0, 5).map((block) => (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() =>
                      void toggleScheduleBlock(block.id, block.completed)
                    }
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#FAFAFF] hover:bg-[#EEF0F2]/70 transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={[
                          'h-4 w-4 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors',
                          block.completed
                            ? 'bg-[#1C1C1C] border-[#1C1C1C] text-[#FAFAFF]'
                            : 'border-[#DADDD8] bg-[#EEF0F2]',
                        ].join(' ')}
                      >
                        {block.completed && <CheckIcon size={11} />}
                      </span>
                      <span
                        className={[
                          'text-xs font-medium truncate',
                          block.completed
                            ? 'line-through text-[#575754]'
                            : 'text-[#1C1C1C]',
                        ].join(' ')}
                      >
                        {block.title}
                      </span>
                    </div>
                    <span className="text-[11px] tabular-nums text-[#575754] shrink-0">
                      {block.startTime}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Daily Manifestation + Affirmation + Workspace Quick Cards */}
        <div className="lg:col-span-5 space-y-4">
          {/* Daily Manifestation */}
          <section className="rounded-[16px] border border-[#DADDD8] bg-[#FAFAFF] p-5 sm:p-6 surface-specular space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ManifestIcon size={15} className="text-[#575754]" />
                <h2 className="text-sm font-semibold text-[#1C1C1C]">
                  Daily Manifestation
                </h2>
              </div>
              <span className="text-[11px] font-medium tabular-nums text-[#575754]">
                {todayWords > 0 ? `${todayWords} words today` : '3 min ritual'}
              </span>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setActiveModule('manifest')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-[10px] border border-[#DADDD8] bg-[#EEF0F2]/60 hover:bg-[#ECEBE4] transition-colors cursor-pointer"
              >
                <span className="text-xs font-medium text-[#1C1C1C]">
                  Morning intention
                </span>
                <span
                  className={[
                    'text-[10px] font-semibold px-2 py-0.5 rounded-full border',
                    morningDone
                      ? 'bg-[#E4F0E6] text-[#15803D] border-[#C9DFCD]'
                      : 'bg-[#FAFAFF] text-[#575754] border-[#DADDD8]',
                  ].join(' ')}
                >
                  {morningDone ? 'Written' : 'Pending'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveModule('manifest')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-[10px] border border-[#DADDD8] bg-[#EEF0F2]/60 hover:bg-[#ECEBE4] transition-colors cursor-pointer"
              >
                <span className="text-xs font-medium text-[#1C1C1C]">
                  Evening reflection
                </span>
                <span
                  className={[
                    'text-[10px] font-semibold px-2 py-0.5 rounded-full border',
                    nightDone
                      ? 'bg-[#E4F0E6] text-[#15803D] border-[#C9DFCD]'
                      : 'bg-[#FAFAFF] text-[#575754] border-[#DADDD8]',
                  ].join(' ')}
                >
                  {nightDone ? 'Written' : 'Pending'}
                </span>
              </button>
            </div>
          </section>

          {/* Affirmation Spotlight */}
          <section className="rounded-[16px] border border-[#DADDD8] bg-[#EEF0F2]/60 p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#575754]">
                Affirmation
              </span>
              <button
                type="button"
                onClick={() => setActiveModule('manifest')}
                className="text-[11px] font-medium text-[#1C1C1C] hover:underline cursor-pointer"
              >
                Library →
              </button>
            </div>
            {spotlightAffirmation ? (
              <p className="text-sm font-medium leading-relaxed text-[#1C1C1C]">
                “{spotlightAffirmation.text}”
              </p>
            ) : (
              <p className="text-xs text-[#575754]">
                No affirmations saved yet — add one in Manifest → Affirmations.
              </p>
            )}
          </section>

          {/* Quick Workspace Cards */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setActiveModule('money')}
              className="rounded-[14px] border border-[#DADDD8] bg-[#FAFAFF] p-4 text-left hover:bg-[#EEF0F2]/70 transition-colors surface-specular cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between text-[#575754]">
                <MoneyIcon size={15} />
                <ArrowUpRightIcon size={13} />
              </div>
              <p className="text-[11px] font-medium text-[#575754]">
                Net Ledger
              </p>
              <p className="text-sm font-semibold tabular-nums text-[#1C1C1C] truncate">
                {formatPaise(netBalancePaise)}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveModule('calendar')}
              className="rounded-[14px] border border-[#DADDD8] bg-[#FAFAFF] p-4 text-left hover:bg-[#EEF0F2]/70 transition-colors surface-specular cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between text-[#575754]">
                <CalendarIcon size={15} />
                <ArrowUpRightIcon size={13} />
              </div>
              <p className="text-[11px] font-medium text-[#575754]">
                Upcoming Plans
              </p>
              <p className="text-sm font-semibold tabular-nums text-[#1C1C1C]">
                {upcomingPlansCount}
              </p>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
