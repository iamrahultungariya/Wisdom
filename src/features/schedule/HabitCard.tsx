import {
  CheckIcon,
  EditIcon,
  ScheduleIcon,
  TrashIcon,
} from '../../components/icons/Icons'
import { RowActionMenu } from '../../components/ui/RowActionMenu'
import type { Habit, HabitLog, HabitLogLevel } from '../../types/domain'
import { HabitIllustration } from './HabitIllustration'
import { TIME_BUCKETS } from './scheduleUtils'

interface HabitCardProps {
  habit: Habit
  currentLog?: HabitLog
  streak: number
  last7Days: string[]
  selectedDate: string
  logByHabitAndDate: Map<string, HabitLog>
  onSetLog: (habit: Habit, level: HabitLogLevel) => void
  onEdit: (habit: Habit) => void
  onSchedule: (habit: Habit) => void
  onDelete: (habit: Habit) => void
}

export function HabitCard({
  habit,
  currentLog,
  streak,
  last7Days,
  selectedDate,
  logByHabitAndDate,
  onSetLog,
  onEdit,
  onSchedule,
  onDelete,
}: HabitCardProps) {
  const isDone = currentLog?.level === 'full' || currentLog?.level === 'lite'
  const timeLabel =
    TIME_BUCKETS.find((b) => b.id === habit.timeOfDay)?.label ?? habit.timeOfDay

  const accentBorder =
    currentLog?.level === 'full'
      ? 'border-l-[#15803D]'
      : currentLog?.level === 'lite'
        ? 'border-l-[#1D4ED8]'
        : currentLog?.level === 'skip'
          ? 'border-l-[#B45309]'
          : 'border-l-[#D97706]/60'

  return (
    <article
      className={`relative overflow-hidden rounded-[12px] border border-[#DADDD8] border-l-[3px] ${accentBorder} bg-[#FAFAFF] p-4 space-y-3 surface-specular transition-colors`}
    >
      <HabitIllustration
        title={habit.title}
        illustration={habit.illustration}
        className="pointer-events-none select-none absolute -right-2 bottom-9 w-32 h-20 text-[#1C1C1C] opacity-[0.075] dark:text-[#FAFAFF] dark:opacity-[0.11]"
      />

      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            role="checkbox"
            aria-checked={isDone}
            aria-label={`Mark habit "${habit.title}" as ${isDone ? 'incomplete' : 'full complete'}`}
            onClick={() => onSetLog(habit, 'full')}
            className={[
              'mt-0.5 h-5 w-5 rounded-[6px] border-[1.5px] flex items-center justify-center transition-colors duration-100 cursor-pointer shrink-0',
              currentLog?.level === 'full'
                ? 'bg-[#15803D] border-[#15803D] text-[#FAFAFF]'
                : currentLog?.level === 'lite'
                  ? 'bg-[#1D4ED8] border-[#1D4ED8] text-[#FAFAFF]'
                  : currentLog?.level === 'skip'
                    ? 'bg-[#B45309] border-[#B45309] text-[#FAFAFF]'
                    : 'bg-[#FAFAFF] border-[#6E6E68] hover:border-[#1C1C1C]',
            ].join(' ')}
          >
            {isDone && <CheckIcon size={12} />}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p
                className={[
                  'text-sm font-semibold truncate',
                  isDone ? 'text-[#575754] line-through' : 'text-[#1C1C1C]',
                ].join(' ')}
              >
                {habit.title}
              </p>
              <span
                title="Habit"
                aria-label="Habit"
                className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[4px] border border-[#D97706]/55 bg-[#FEF3C7] text-[10px] font-bold leading-none text-[#B45309] dark:border-[#F59E0B]/50 dark:bg-[#B45309]/25 dark:text-[#FCD34D]"
              >
                H
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                  streak > 0
                    ? 'border-[#15803D]/25 bg-[#15803D]/10 text-[#15803D]'
                    : 'border-[#DADDD8] bg-[#EEF0F2] text-[#575754]'
                }`}
              >
                {streak}d
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#575754] truncate">
              <span className="font-medium text-[#1C1C1C]">{habit.fullTarget}</span>
              <span> · Lite: {habit.liteTarget} · {timeLabel}</span>
            </p>
          </div>
        </div>

        <RowActionMenu
          ariaLabel={`Actions for habit ${habit.title}`}
          items={[
            { label: 'Edit Habit', icon: <EditIcon size={14} />, onClick: () => onEdit(habit) },
            { label: 'Add to Timeline', icon: <ScheduleIcon size={14} />, onClick: () => onSchedule(habit) },
            { label: 'Delete', icon: <TrashIcon size={14} />, tone: 'danger', onClick: () => onDelete(habit) },
          ]}
        />
      </div>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DADDD8]/80">
        <div className="flex items-center gap-1">
          {last7Days.map((dayIso) => {
            const l = logByHabitAndDate.get(`${habit.id}:${dayIso}`)
            const dotClass =
              l?.level === 'full'
                ? 'bg-[#15803D]'
                : l?.level === 'lite'
                  ? 'bg-[#1D4ED8]'
                  : l?.level === 'skip'
                    ? 'bg-[#B45309]'
                    : 'bg-[#DADDD8]'
            return (
              <span
                key={dayIso}
                title={`${dayIso}: ${l?.level ?? 'Not logged'}`}
                className={`h-2 w-2 rounded-full ${dotClass} ${
                  dayIso === selectedDate
                    ? 'ring-2 ring-[#1C1C1C] ring-offset-1 ring-offset-[#FAFAFF]'
                    : ''
                }`}
              />
            )
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {([
            { level: 'full', label: 'Full', active: 'border-[#15803D] bg-[#15803D] text-[#FAFAFF]', idle: 'text-[#1C1C1C]' },
            { level: 'lite', label: 'Lite', active: 'border-[#1D4ED8] bg-[#1D4ED8] text-[#FAFAFF]', idle: 'text-[#1C1C1C]' },
            { level: 'skip', label: 'Rest', active: 'border-[#B45309] bg-[#B45309] text-[#FAFAFF]', idle: 'text-[#575754] hover:text-[#1C1C1C]' },
          ] as const).map((btn) => (
            <button
              key={btn.level}
              type="button"
              onClick={() => onSetLog(habit, btn.level)}
              className={`h-7 px-2.5 rounded-[6px] border text-[11px] font-medium transition cursor-pointer ${
                currentLog?.level === btn.level
                  ? btn.active
                  : `border-[#DADDD8] bg-[#EEF0F2] hover:bg-[#ECEBE4] ${btn.idle}`
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>
    </article>
  )
}
