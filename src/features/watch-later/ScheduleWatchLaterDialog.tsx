import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { ScheduleIcon } from '../../components/icons/Icons'
import { Button } from '../../components/ui/Button'
import { DatePicker } from '../../components/ui/DatePicker'
import { Dialog } from '../../components/ui/Dialog'
import { TimePicker } from '../../components/ui/TimePicker'
import { db } from '../../db/dexie'
import { scheduleEntrySchema } from '../../lib/schemas'
import { useAppStore } from '../../store/useAppStore'
import type { WatchLaterItem } from '../../types/domain'
import { inputClass, textareaClass } from './watchLaterUtils'

interface ScheduleWatchLaterDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: WatchLaterItem | null
}

function getTodayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function getDefaultStartTime(): string {
  const now = new Date()
  const mins = now.getHours() * 60 + now.getMinutes()
  const rounded = Math.ceil((mins + 15) / 15) * 15
  const clamped = rounded >= 24 * 60 ? 23 * 60 + 45 : rounded
  const h = String(Math.floor(clamped / 60)).padStart(2, '0')
  const m = String(clamped % 60).padStart(2, '0')
  return `${h}:${m}`
}

function parseDurationToMinutes(duration?: string): number {
  if (!duration) return 30
  const parts = duration.trim().split(':').map(Number)
  if (parts.some((n) => !Number.isFinite(n))) return 30
  let totalMinutes = 30
  if (parts.length === 2) {
    totalMinutes = parts[0] + Math.ceil(parts[1] / 60)
  } else if (parts.length === 3) {
    totalMinutes = parts[0] * 60 + parts[1] + Math.ceil(parts[2] / 60)
  }
  const rounded = Math.ceil(totalMinutes / 5) * 5
  return Math.min(720, Math.max(10, rounded))
}

const DURATION_PRESETS = [15, 30, 45, 60, 90]

export function ScheduleWatchLaterDialog({
  open,
  onOpenChange,
  item,
}: ScheduleWatchLaterDialogProps) {
  const setSelectedDate = useAppStore((s) => s.setSelectedDate)
  const setActiveModule = useAppStore((s) => s.setActiveModule)

  const [title, setTitle] = useState('')
  const [date, setDate] = useState(getTodayIso)
  const [startTime, setStartTime] = useState(getDefaultStartTime)
  const [durationMinutes, setDurationMinutes] = useState('30')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open || !item) return
    const rawTitle = `Watch: ${item.title}`.slice(0, 120)
    const noteParts = [item.url, item.note?.trim()].filter(Boolean)
    const rawNotes = noteParts.join('\n').slice(0, 300)

    setTitle(rawTitle)
    setDate(getTodayIso())
    setStartTime(getDefaultStartTime())
    setDurationMinutes(String(parseDurationToMinutes(item.duration)))
    setNotes(rawNotes)
    setError(null)
  }, [open, item])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!item || submitting) return

    const parsedDuration = Number(durationMinutes)
    const validation = scheduleEntrySchema.safeParse({
      title,
      date,
      startTime,
      durationMinutes: Number.isFinite(parsedDuration)
        ? parsedDuration
        : undefined,
      notes: notes.trim() ? notes.trim() : undefined,
    })

    if (!validation.success) {
      setError(
        validation.error.issues[0]?.message ?? 'Check your schedule details.',
      )
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      const now = Date.now()
      await db.scheduleBlocks.add({
        id: crypto.randomUUID(),
        title: validation.data.title,
        date: validation.data.date,
        startTime: validation.data.startTime,
        durationMinutes: validation.data.durationMinutes,
        completed: false,
        notes: validation.data.notes,
        linkedWatchLaterId: item.id,
        createdAt: now,
        updatedAt: now,
      })

      const targetDate = validation.data.date
      onOpenChange(false)
      toast.success('Time-block added to Schedule', {
        description: `${validation.data.date} at ${validation.data.startTime}`,
        action: {
          label: 'View Schedule',
          onClick: () => {
            setSelectedDate(targetDate)
            setActiveModule('schedule')
          },
        },
      })
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to create schedule block.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Schedule Time-Block"
      description="Reserve dedicated focus time in your daily schedule for this video."
      maxWidthClass="max-w-md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
        <div>
          <label
            htmlFor="wl-sched-title"
            className="block text-xs font-semibold text-[#1C1C1C] mb-1.5"
          >
            Block Title
          </label>
          <input
            id="wl-sched-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            className={inputClass}
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="wl-sched-date"
              className="block text-xs font-semibold text-[#1C1C1C] mb-1.5"
            >
              Date
            </label>
            <DatePicker
              id="wl-sched-date"
              value={date}
              onChange={setDate}
              ariaLabel="Schedule date"
            />
          </div>

          <div>
            <label
              htmlFor="wl-sched-time"
              className="block text-xs font-semibold text-[#1C1C1C] mb-1.5"
            >
              Start Time
            </label>
            <TimePicker
              id="wl-sched-time"
              value={startTime}
              onChange={setStartTime}
              ariaLabel="Start time"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="wl-sched-duration"
              className="text-xs font-semibold text-[#1C1C1C]"
            >
              Duration (minutes)
            </label>
            {item?.duration && (
              <span className="text-[11px] text-[#575754] tabular-nums">
                Video length: {item.duration}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              id="wl-sched-duration"
              type="number"
              min={5}
              max={720}
              step={5}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              className={`${inputClass} w-24 tabular-nums`}
            />
            <div className="flex flex-wrap gap-1">
              {DURATION_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDurationMinutes(String(preset))}
                  className={`px-2 py-1 rounded-[6px] text-[11px] font-medium tabular-nums border transition-colors cursor-pointer ${
                    Number(durationMinutes) === preset
                      ? 'bg-[#1C1C1C] text-[#FAFAFF] border-[#1C1C1C]'
                      : 'bg-[#EEF0F2] text-[#575754] border-[#DADDD8] hover:text-[#1C1C1C]'
                  }`}
                >
                  {preset}m
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="wl-sched-notes"
            className="block text-xs font-semibold text-[#1C1C1C] mb-1.5"
          >
            Notes &amp; Link
          </label>
          <textarea
            id="wl-sched-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={300}
            className={`${textareaClass} min-h-[76px]`}
          />
        </div>

        {error && (
          <p className="text-xs text-[#BE123C] bg-[#BE123C]/10 border border-[#BE123C]/20 rounded-[6px] px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#DADDD8]">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={submitting}
          >
            <ScheduleIcon size={14} />
            <span>{submitting ? 'Scheduling...' : 'Add to Schedule'}</span>
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
