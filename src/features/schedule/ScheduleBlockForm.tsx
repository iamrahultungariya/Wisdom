import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '../../components/ui/Button'
import { DatePicker } from '../../components/ui/DatePicker'
import { Select } from '../../components/ui/Select'
import { TimePicker } from '../../components/ui/TimePicker'
import { db } from '../../db/dexie'
import { requestNotificationPermissionSoft } from '../../lib/pushNotifications'
import { triggerReminderSweep } from '../../lib/reminderEngine'
import { scheduleEntrySchema } from '../../lib/schemas'
import type { CalendarPlan, ScheduleBlock } from '../../types/domain'
import { inputClass } from './scheduleUtils'

export function ScheduleBlockForm({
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
    initialBlock?.durationMinutes != null ? String(initialBlock.durationMinutes) : '',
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
      if (Number.isFinite(startMs)) reminderAt = startMs - reminderMinutesBefore * 60_000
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
          action: { label: 'Undo', onClick: () => void db.scheduleBlocks.delete(id) },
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
        <label htmlFor="sched-title" className="block text-xs font-medium text-[#575754] mb-1.5">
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
          <label htmlFor="sched-date" className="block text-xs font-medium text-[#575754] mb-1.5">
            Date<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <DatePicker id="sched-date" value={date} onChange={setDate} ariaLabel="Schedule date" />
        </div>
        <div>
          <label htmlFor="sched-time" className="block text-xs font-medium text-[#575754] mb-1.5">
            Start<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <TimePicker id="sched-time" value={startTime} onChange={setStartTime} ariaLabel="Start time" />
        </div>
        <div>
          <label htmlFor="sched-duration" className="block text-xs font-medium text-[#575754] mb-1.5">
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
          <label htmlFor="sched-reminder" className="block text-xs font-medium text-[#575754] mb-1.5">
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
          <label htmlFor="sched-notes" className="block text-xs font-medium text-[#575754] mb-1.5">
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
          <label htmlFor="sched-plan" className="block text-xs font-medium text-[#575754] mb-1.5">
            Link to Plan (optional)
          </label>
          <Select
            id="sched-plan"
            value={linkedPlanId}
            onChange={setLinkedPlanId}
            searchable={false}
            options={[
              { value: '', label: 'No linked plan' },
              ...plans.map((p) => ({ value: p.id, label: p.title })),
            ]}
          />
        </div>
      )}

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
          {initialBlock ? 'Save Changes' : 'Add Block'}
        </Button>
      </div>
    </form>
  )
}
