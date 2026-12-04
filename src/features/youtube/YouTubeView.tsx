import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  CopyIcon,
  EditIcon,
  PlusIcon,
  TrashIcon,
  YouTubeIcon,
} from '../../components/icons/Icons'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ConfirmDeleteDialog } from '../../components/ui/ConfirmDeleteDialog'
import { DatePicker } from '../../components/ui/DatePicker'
import { Dialog } from '../../components/ui/Dialog'
import { Select } from '../../components/ui/Select'
import { db } from '../../db/dexie'
import { youtubeScriptSchema } from '../../lib/schemas'
import type {
  SocialAccount,
  YouTubeScript,
  YouTubeScriptStatus,
  YouTubeTimestamp,
} from '../../types/domain'

type YouTubeQueryState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; items: YouTubeScript[] }

const LOADING_STATE: YouTubeQueryState = { status: 'loading' }

const STAGE_TABS: Array<{ id: YouTubeScriptStatus | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'idea', label: 'Idea' },
  { id: 'scripting', label: 'Scripting' },
  { id: 'filming', label: 'Filming' },
  { id: 'editing', label: 'Editing' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'published', label: 'Published' },
]

const STATUS_OPTIONS: Array<{ value: YouTubeScriptStatus; label: string }> = [
  { value: 'idea', label: 'Idea' },
  { value: 'scripting', label: 'Scripting' },
  { value: 'filming', label: 'Filming' },
  { value: 'editing', label: 'Editing' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'published', label: 'Published' },
]

const STATUS_TONE: Record<
  YouTubeScriptStatus,
  'neutral' | 'warning' | 'accent' | 'credit'
> = {
  idea: 'neutral',
  scripting: 'warning',
  filming: 'warning',
  editing: 'accent',
  scheduled: 'accent',
  published: 'credit',
}

const inputClass =
  'w-full h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100'

function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

function estimateSpokenDuration(words: number): string {
  if (words === 0) return '0m 00s'
  const totalSeconds = Math.round((words / 140) * 60)
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${mins}m ${String(secs).padStart(2, '0')}s`
}

function parseTimeToSeconds(time: string): number {
  const parts = time.trim().split(':').map(Number)
  if (parts.some((n) => !Number.isFinite(n))) return 0
  if (parts.length === 2) return parts[0] * 60 + parts[1]
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2]
  return 0
}

function formatSecondsToTimestamp(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(clamped / 3600)
  const mins = Math.floor((clamped % 3600) / 60)
  const secs = clamped % 60
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

async function copyText(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(`Copied ${label}`)
  } catch {
    toast.error(`Failed to copy ${label}`)
  }
}

export function YouTubeView() {
  const [stageFilter, setStageFilter] = useState<YouTubeScriptStatus | 'all'>(
    'all',
  )
  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<YouTubeScript | null>(null)
  const [deletingItem, setDeletingItem] = useState<YouTubeScript | null>(null)
  const [retryTick, setRetryTick] = useState(0)

  const youtubeAccounts = useLiveQuery(
    () => db.socialAccounts.where('platform').equals('youtube').toArray(),
    [],
  )

  const accountById = useMemo(() => {
    const map = new Map<string, SocialAccount>()
    for (const acc of youtubeAccounts ?? []) {
      map.set(acc.id, acc)
    }
    return map
  }, [youtubeAccounts])

  const rawState = useLiveQuery<YouTubeQueryState>(async () => {
    try {
      const items = await db.youtubeScripts
        .orderBy('updatedAt')
        .reverse()
        .toArray()
      return { status: 'ready', items }
    } catch (err) {
      return {
        status: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Failed to load YouTube scripts.',
      }
    }
  }, [retryTick])

  const state = rawState ?? LOADING_STATE

  const retry = useCallback(() => {
    setRetryTick((t) => t + 1)
  }, [])

  const stageCounts = useMemo(() => {
    const counts: Record<YouTubeScriptStatus | 'all', number> = {
      all: 0,
      idea: 0,
      scripting: 0,
      filming: 0,
      editing: 0,
      scheduled: 0,
      published: 0,
    }
    if (state.status !== 'ready') return counts
    counts.all = state.items.length
    for (const item of state.items) {
      counts[item.status] += 1
    }
    return counts
  }, [state])

  const filteredItems = useMemo(() => {
    if (state.status !== 'ready') return []
    if (stageFilter === 'all') return state.items
    return state.items.filter((item) => item.status === stageFilter)
  }, [state, stageFilter])

  async function confirmDelete(item: YouTubeScript) {
    await db.youtubeScripts.delete(item.id)
    toast(`Deleted "${item.title}"`, {
      action: {
        label: 'Undo',
        onClick: () => {
          void db.youtubeScripts.put(item)
        },
      },
    })
  }

  function openNewModal() {
    setEditingItem(null)
    setModalOpen(true)
  }

  function openEditModal(item: YouTubeScript) {
    setEditingItem(item)
    setModalOpen(true)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] leading-[1.1] text-[#1C1C1C]">
            YouTube Scripts
          </h1>
          <p className="mt-1.5 text-sm text-[#575754]">
            Video titles, full scripts, descriptions, schedules, and chapter
            timestamps.
          </p>
        </div>

        <Button variant="primary" size="md" onClick={openNewModal}>
          <PlusIcon size={15} />
          <span>New Script</span>
        </Button>
      </div>

      {/* Stage Filter Strip */}
      <div
        role="tablist"
        aria-label="Filter YouTube scripts by stage"
        className="flex flex-wrap items-center gap-1.5 pb-1 border-b border-[#DADDD8]"
      >
        {STAGE_TABS.map((tab) => {
          const active = stageFilter === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStageFilter(tab.id)}
              className={[
                'px-2.5 py-1.5 rounded-[6px] text-xs font-medium transition-colors duration-100 cursor-pointer flex items-center gap-1.5',
                active
                  ? 'bg-[#1C1C1C] text-[#FAFAFF]'
                  : 'text-[#575754] hover:text-[#1C1C1C] hover:bg-[#EEF0F2]',
              ].join(' ')}
            >
              <span>{tab.label}</span>
              <span
                className={[
                  'text-[11px] tabular-nums',
                  active ? 'text-[#FAFAFF]/75' : 'text-[#575754]/80',
                ].join(' ')}
              >
                {stageCounts[tab.id]}
              </span>
            </button>
          )
        })}
      </div>

      {/* 4-State View */}
      {state.status === 'loading' ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-24 rounded-[10px] border border-[#DADDD8] bg-[#EEF0F2]/60 animate-pulse"
            />
          ))}
        </div>
      ) : state.status === 'error' ? (
        <div className="p-6 rounded-[12px] border border-[#C62828]/30 bg-[#C62828]/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#1C1C1C]">
              Could not load YouTube scripts
            </p>
            <p className="text-xs text-[#575754] mt-1">{state.message}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={retry}>
            Retry
          </Button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="py-16 px-6 rounded-[12px] border border-dashed border-[#DADDD8] bg-[#EEF0F2]/40 text-center">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#DADDD8] bg-[#FAFAFF] text-[#575754] mb-3">
            <YouTubeIcon size={18} />
          </div>
          <p className="text-sm font-medium text-[#1C1C1C]">
            {stageFilter === 'all'
              ? 'No YouTube scripts yet'
              : `No scripts in "${stageFilter}"`}
          </p>
          <p className="text-xs text-[#575754] mt-1 max-w-[38ch] mx-auto">
            Draft your video title, spoken script, description, and chapter
            timestamps in one place. Press{' '}
            <kbd className="px-1.5 py-0.5 text-[10px] rounded border border-[#DADDD8] bg-[#FAFAFF]">
              Ctrl+E
            </kbd>{' '}
            anytime.
          </p>
          <div className="mt-4">
            <Button variant="primary" size="sm" onClick={openNewModal}>
              <PlusIcon size={14} />
              <span>Create First Script</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] divide-y divide-[#DADDD8] overflow-hidden">
          {filteredItems.map((item) => {
            const words = countWords(item.script)
            const runtime = estimateSpokenDuration(words)
            const channel = item.socialAccountId
              ? accountById.get(item.socialAccountId)
              : undefined

            return (
              <article
                key={item.id}
                className="p-4 hover:bg-[#EEF0F2]/45 transition-colors duration-100"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={STATUS_TONE[item.status]}>
                        {item.status}
                      </Badge>
                      {item.scheduledDate && (
                        <span className="text-[11px] text-[#575754] tabular-nums">
                          Scheduled {item.scheduledDate}
                        </span>
                      )}
                      {channel && (
                        <span className="text-[11px] text-[#575754] truncate max-w-[160px]">
                          · @{channel.username}
                        </span>
                      )}
                    </div>

                    <h2
                      onClick={() => openEditModal(item)}
                      className="text-sm font-semibold text-[#1C1C1C] truncate cursor-pointer hover:underline"
                    >
                      {item.title}
                    </h2>

                    {item.script && (
                      <p className="text-xs text-[#575754] line-clamp-2 max-w-[75ch]">
                        {item.script}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-[#575754] tabular-nums">
                      <span>
                        {words} words · ~{runtime}
                      </span>
                      <span>{item.timestamps.length} chapters</span>
                      <span>{item.description.length}/5000 desc</span>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      title="Copy Title"
                      onClick={() => void copyText(item.title, 'title')}
                    >
                      <CopyIcon size={13} />
                      <span className="hidden md:inline">Title</span>
                    </Button>
                    {item.description && (
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Copy Description"
                        onClick={() =>
                          void copyText(item.description, 'description')
                        }
                      >
                        <CopyIcon size={13} />
                        <span className="hidden md:inline">Desc</span>
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label={`Edit ${item.title}`}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#EEF0F2] transition-colors cursor-pointer"
                    >
                      <EditIcon size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingItem(item)}
                      aria-label={`Delete ${item.title}`}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#C62828] hover:bg-[#C62828]/10 transition-colors cursor-pointer"
                    >
                      <TrashIcon size={14} />
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Create / Edit Studio Dialog */}
      <YouTubeScriptDialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        editingItem={editingItem}
        youtubeAccounts={youtubeAccounts ?? []}
      />

      {/* Delete Confirmation */}
      <ConfirmDeleteDialog
        open={Boolean(deletingItem)}
        onOpenChange={(open) => {
          if (!open) setDeletingItem(null)
        }}
        title="Delete YouTube script?"
        itemLabel={deletingItem?.title ?? ''}
        onConfirm={() => {
          if (deletingItem) {
            void confirmDelete(deletingItem)
            setDeletingItem(null)
          }
        }}
      />
    </div>
  )
}

function YouTubeScriptDialog({
  open,
  onOpenChange,
  editingItem,
  youtubeAccounts,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingItem: YouTubeScript | null
  youtubeAccounts: SocialAccount[]
}) {
  const [title, setTitle] = useState('')
  const [status, setStatus] = useState<YouTubeScriptStatus>('idea')
  const [scheduledDate, setScheduledDate] = useState('')
  const [socialAccountId, setSocialAccountId] = useState('')
  const [script, setScript] = useState('')
  const [description, setDescription] = useState('')
  const [timestamps, setTimestamps] = useState<YouTubeTimestamp[]>([])
  const [newChapterTime, setNewChapterTime] = useState('00:00')
  const [newChapterLabel, setNewChapterLabel] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Reset form when dialog opens or editingItem changes
  const resetFromItem = useCallback((item: YouTubeScript | null) => {
    setTitle(item?.title ?? '')
    setStatus(item?.status ?? 'idea')
    setScheduledDate(item?.scheduledDate ?? '')
    setSocialAccountId(item?.socialAccountId ?? '')
    setScript(item?.script ?? '')
    setDescription(item?.description ?? '')
    setTimestamps(item?.timestamps ?? [])
    setNewChapterTime(
      item && item.timestamps.length > 0
        ? formatSecondsToTimestamp(
            parseTimeToSeconds(
              item.timestamps[item.timestamps.length - 1].time,
            ) + 60,
          )
        : '00:00',
    )
    setNewChapterLabel('')
    setError(null)
  }, [])

  // Sync state whenever dialog opens
  const [lastSyncedKey, setLastSyncedKey] = useState<string | null>(null)
  const syncKey = open ? (editingItem?.id ?? 'new') : null
  if (syncKey !== lastSyncedKey) {
    setLastSyncedKey(syncKey)
    if (open) {
      resetFromItem(editingItem)
    }
  }

  const scriptWords = countWords(script)
  const scriptRuntime = estimateSpokenDuration(scriptWords)

  function handleAddChapter() {
    const cleanTime = newChapterTime.trim()
    const cleanLabel = newChapterLabel.trim()
    if (!/^(\d{1,2}:)?[0-5]?\d:[0-5]\d$/.test(cleanTime)) {
      setError('Chapter time must be MM:SS or HH:MM:SS (e.g. 01:30)')
      return
    }
    if (!cleanLabel) {
      setError('Enter a chapter label')
      return
    }
    setError(null)
    const next: YouTubeTimestamp[] = [
      ...timestamps,
      { id: crypto.randomUUID(), time: cleanTime, label: cleanLabel },
    ].sort((a, b) => parseTimeToSeconds(a.time) - parseTimeToSeconds(b.time))
    setTimestamps(next)
    setNewChapterTime(
      formatSecondsToTimestamp(parseTimeToSeconds(cleanTime) + 60),
    )
    setNewChapterLabel('')
  }

  function handleRemoveChapter(id: string) {
    setTimestamps((prev) => prev.filter((c) => c.id !== id))
  }

  function handleInsertChaptersToDescription() {
    if (timestamps.length === 0) return
    const sorted = [...timestamps].sort(
      (a, b) => parseTimeToSeconds(a.time) - parseTimeToSeconds(b.time),
    )
    const block = `Chapters:\n${sorted.map((c) => `${c.time} ${c.label}`).join('\n')}`
    setDescription((prev) => {
      const trimmed = prev.trim()
      if (!trimmed) return block
      return `${trimmed}\n\n${block}`
    })
    toast.success('Chapters inserted into description')
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const parsed = youtubeScriptSchema.safeParse({
      title,
      description,
      script,
      timestamps,
      status,
      scheduledDate: scheduledDate.trim() ? scheduledDate.trim() : undefined,
      socialAccountId: socialAccountId || undefined,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid script details')
      return
    }

    setSubmitting(true)
    try {
      const now = Date.now()
      if (editingItem) {
        await db.youtubeScripts.update(editingItem.id, {
          ...parsed.data,
          updatedAt: now,
        })
        toast.success('YouTube script updated')
      } else {
        await db.youtubeScripts.add({
          id: crypto.randomUUID(),
          ...parsed.data,
          createdAt: now,
          updatedAt: now,
        })
        toast.success('YouTube script saved')
      }
      onOpenChange(false)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save YouTube script',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editingItem ? 'Edit YouTube Script' : 'New YouTube Script'}
      description="Write your title, spoken script, chapter timestamps, and video description."
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        {/* Title */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="yt-title"
              className="text-xs font-medium text-[#1C1C1C]"
            >
              Video Title
            </label>
            <div className="flex items-center gap-2">
              <span
                className={[
                  'text-[11px] tabular-nums',
                  title.length > 100 ? 'text-[#C62828]' : 'text-[#575754]',
                ].join(' ')}
              >
                {title.length}/100
              </span>
              {title && (
                <button
                  type="button"
                  onClick={() => void copyText(title, 'title')}
                  className="text-[11px] text-[#575754] hover:text-[#1C1C1C] cursor-pointer"
                >
                  Copy
                </button>
              )}
            </div>
          </div>
          <input
            id="yt-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. How I Built a Local-First Personal OS"
            className={inputClass}
            required
          />
        </div>

        {/* Status, Scheduled Date, Channel */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#1C1C1C] mb-1">
              Stage
            </label>
            <Select
              value={status}
              onChange={(v) => setStatus(v as YouTubeScriptStatus)}
              options={STATUS_OPTIONS}
              ariaLabel="Script stage"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C1C1C] mb-1">
              Scheduled Date
            </label>
            <DatePicker
              value={scheduledDate}
              onChange={setScheduledDate}
              placeholder="Optional date"
              ariaLabel="Scheduled publish date"
            />
          </div>

          {youtubeAccounts.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[#1C1C1C] mb-1">
                Channel
              </label>
              <Select
                value={socialAccountId}
                onChange={setSocialAccountId}
                options={[
                  { value: '', label: 'Unassigned' },
                  ...youtubeAccounts.map((a) => ({
                    value: a.id,
                    label: a.displayName || `@${a.username}`,
                  })),
                ]}
                ariaLabel="YouTube channel"
              />
            </div>
          )}
        </div>

        {/* Script */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="yt-script"
              className="text-xs font-medium text-[#1C1C1C]"
            >
              Script
            </label>
            <div className="flex items-center gap-2 text-[11px] text-[#575754] tabular-nums">
              <span>
                {scriptWords} words · ~{scriptRuntime}
              </span>
              {script && (
                <button
                  type="button"
                  onClick={() => void copyText(script, 'script')}
                  className="hover:text-[#1C1C1C] cursor-pointer"
                >
                  Copy
                </button>
              )}
            </div>
          </div>
          <textarea
            id="yt-script"
            rows={6}
            value={script}
            onChange={(e) => setScript(e.target.value)}
            placeholder="Hook (0:00-0:30), Intro, Main Sections, Call to Action..."
            className="w-full p-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100 leading-relaxed"
          />
        </div>

        {/* Timestamp Helper */}
        <div className="p-3 rounded-[8px] border border-[#DADDD8] bg-[#EEF0F2]/50 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#1C1C1C]">
              Timestamp Helper ({timestamps.length})
            </span>
            {timestamps.length > 0 && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleInsertChaptersToDescription}
              >
                Insert into Description
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newChapterTime}
              onChange={(e) => setNewChapterTime(e.target.value)}
              placeholder="00:00"
              aria-label="Chapter timestamp"
              className="w-24 h-9 px-2.5 text-xs tabular-nums text-[#1C1C1C] bg-[#FAFAFF] border border-[#DADDD8] rounded-[6px] focus:border-[#1C1C1C] focus:outline-none"
            />
            <input
              type="text"
              value={newChapterLabel}
              onChange={(e) => setNewChapterLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleAddChapter()
                }
              }}
              placeholder="Chapter title (e.g. Intro & Hook)"
              aria-label="Chapter label"
              className="flex-1 h-9 px-2.5 text-xs text-[#1C1C1C] bg-[#FAFAFF] border border-[#DADDD8] rounded-[6px] focus:border-[#1C1C1C] focus:outline-none"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleAddChapter}
            >
              Add
            </Button>
          </div>

          {timestamps.length > 0 && (
            <div className="divide-y divide-[#DADDD8] rounded-[6px] border border-[#DADDD8] bg-[#FAFAFF] overflow-hidden">
              {timestamps.map((ch) => (
                <div
                  key={ch.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-[11px] font-medium text-[#1C1C1C] tabular-nums shrink-0">
                      {ch.time}
                    </span>
                    <span className="text-[#1C1C1C] truncate">{ch.label}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveChapter(ch.id)}
                    aria-label={`Remove ${ch.label}`}
                    className="text-[#575754] hover:text-[#C62828] cursor-pointer px-1"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Description */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="yt-desc"
              className="text-xs font-medium text-[#1C1C1C]"
            >
              Video Description
            </label>
            <div className="flex items-center gap-2 text-[11px] tabular-nums">
              <span
                className={
                  description.length > 5000
                    ? 'text-[#C62828]'
                    : 'text-[#575754]'
                }
              >
                {description.length}/5000
              </span>
              {description && (
                <button
                  type="button"
                  onClick={() => void copyText(description, 'description')}
                  className="text-[#575754] hover:text-[#1C1C1C] cursor-pointer"
                >
                  Copy
                </button>
              )}
            </div>
          </div>
          <textarea
            id="yt-desc"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Summary, links, chapters, tags..."
            className="w-full p-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100 leading-relaxed"
          />
        </div>

        {error && (
          <p role="alert" className="text-xs text-[#C62828]">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#DADDD8]">
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={submitting}
          >
            {submitting
              ? 'Saving...'
              : editingItem
                ? 'Save Changes'
                : 'Save Script'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
