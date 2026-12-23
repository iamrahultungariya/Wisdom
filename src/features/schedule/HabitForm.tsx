import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '../../components/ui/Button'
import { Select } from '../../components/ui/Select'
import { db } from '../../db/dexie'
import { habitSchema } from '../../lib/schemas'
import type { Habit, HabitTimeOfDay } from '../../types/domain'
import {
  HABIT_ILLUSTRATION_OPTIONS,
  HabitIllustration,
  type HabitIllustrationId,
} from './HabitIllustration'
import { inputClass, TIME_OF_DAY_OPTIONS } from './scheduleUtils'

export function HabitForm({
  initialHabit,
  onClose,
}: {
  initialHabit: Habit | null
  onClose: () => void
}) {
  const [title, setTitle] = useState(initialHabit?.title ?? '')
  const [fullTarget, setFullTarget] = useState(initialHabit?.fullTarget ?? '')
  const [liteTarget, setLiteTarget] = useState(initialHabit?.liteTarget ?? '')
  const [timeOfDay, setTimeOfDay] = useState<HabitTimeOfDay>(
    initialHabit?.timeOfDay ?? 'morning',
  )
  const [illustration, setIllustration] = useState<HabitIllustrationId>(
    (initialHabit?.illustration as HabitIllustrationId | undefined) ?? 'auto',
  )
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const parsed = habitSchema.safeParse({
      title,
      fullTarget,
      liteTarget,
      timeOfDay,
      illustration: illustration === 'auto' ? undefined : illustration,
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid habit details.')
      return
    }
    const now = Date.now()
    setSubmitting(true)
    try {
      if (initialHabit) {
        await db.habits.update(initialHabit.id, {
          ...parsed.data,
          illustration: illustration === 'auto' ? undefined : illustration,
          updatedAt: now,
        })
        toast.success(`Updated habit "${parsed.data.title}"`)
      } else {
        await db.habits.put({
          id: crypto.randomUUID(),
          ...parsed.data,
          illustration: illustration === 'auto' ? undefined : illustration,
          archived: false,
          createdAt: now,
          updatedAt: now,
        })
        toast.success(`Added habit "${parsed.data.title}"`)
      }
      onClose()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="habit-title" className="block text-xs font-medium text-[#575754] mb-1.5">
          Habit name<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
        </label>
        <input
          id="habit-title"
          type="text"
          autoFocus
          placeholder="e.g., Plank, Running, Pushups, Reading"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="habit-full" className="block text-xs font-medium text-[#575754] mb-1.5">
            Full Target<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <input
            id="habit-full"
            type="text"
            placeholder="e.g., 3 min plank"
            value={fullTarget}
            onChange={(e) => setFullTarget(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="habit-lite" className="block text-xs font-medium text-[#575754] mb-1.5">
            Lite Target<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <input
            id="habit-lite"
            type="text"
            placeholder="e.g., 45 sec plank"
            value={liteTarget}
            onChange={(e) => setLiteTarget(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="habit-tod" className="block text-xs font-medium text-[#575754] mb-1.5">
            Time of Day
          </label>
          <Select
            id="habit-tod"
            value={timeOfDay}
            onChange={(val) => setTimeOfDay(val as HabitTimeOfDay)}
            searchable={false}
            options={TIME_OF_DAY_OPTIONS}
          />
        </div>
        <div>
          <label htmlFor="habit-svg" className="block text-xs font-medium text-[#575754] mb-1.5">
            Background SVG Art
          </label>
          <Select
            id="habit-svg"
            value={illustration}
            onChange={(val) => setIllustration(val as HabitIllustrationId)}
            searchable={false}
            options={HABIT_ILLUSTRATION_OPTIONS}
          />
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[10px] border border-[#DADDD8] bg-[#EEF0F2]/70 px-3.5 py-3 flex items-center justify-between">
        <div className="relative z-10 flex items-center gap-2">
          <span className="text-xs font-semibold text-[#1C1C1C]">
            {title.trim() || 'Habit preview'}
          </span>
          <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-[4px] border border-[#D97706]/55 bg-[#FEF3C7] text-[10px] font-bold leading-none text-[#B45309] dark:border-[#F59E0B]/50 dark:bg-[#B45309]/25 dark:text-[#FCD34D]">
            H
          </span>
        </div>
        <HabitIllustration
          title={title}
          illustration={illustration}
          className="pointer-events-none h-10 w-20 text-[#1C1C1C] opacity-40"
        />
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-[#BE123C] bg-[#BE123C]/8 border border-[#BE123C]/20 rounded-[6px] px-3 py-2">
          {error}
        </p>
      )}

      <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#DADDD8]">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm" disabled={submitting}>
          {initialHabit ? 'Save Habit' : 'Add Habit'}
        </Button>
      </div>
    </form>
  )
}
