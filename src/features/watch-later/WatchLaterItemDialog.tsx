import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { RefreshIcon } from '../../components/icons/Icons'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { Select } from '../../components/ui/Select'
import { db } from '../../db/dexie'
import { watchLaterItemSchema } from '../../lib/schemas'
import {
  fetchWatchLaterMeta,
  parseWatchLaterUrl,
} from '../../lib/watchLaterMeta'
import type {
  WatchLaterItem,
  WatchLaterPlatform,
  WatchLaterPlaylist,
} from '../../types/domain'
import {
  inputClass,
  isPortraitMedia,
  textareaClass,
} from './watchLaterUtils'

interface WatchLaterItemDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialItem: WatchLaterItem | null
  prefillShare: { url: string; title?: string } | null
  categories: string[]
  onCreateCategory: (name: string) => void
  playlists: WatchLaterPlaylist[]
  defaultCategory: string
  defaultPlaylistId: string
}

export function WatchLaterItemDialog({
  open,
  onOpenChange,
  initialItem,
  prefillShare,
  categories,
  onCreateCategory,
  playlists,
  defaultCategory,
  defaultPlaylistId,
}: WatchLaterItemDialogProps) {
  const [url, setUrl] = useState('')
  const [platform, setPlatform] = useState<WatchLaterPlatform>('youtube')
  const [title, setTitle] = useState('')
  const [thumbnailUrl, setThumbnailUrl] = useState('')
  const [duration, setDuration] = useState('')
  const [category, setCategory] = useState(defaultCategory)
  const [playlistId, setPlaylistId] = useState(defaultPlaylistId)
  const [note, setNote] = useState('')
  const [fetching, setFetching] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const nextUrl = initialItem?.url ?? prefillShare?.url ?? ''
    const detected = parseWatchLaterUrl(nextUrl)
    setUrl(nextUrl)
    setPlatform(initialItem?.platform ?? detected?.platform ?? 'youtube')
    setTitle(initialItem?.title ?? prefillShare?.title ?? '')
    setThumbnailUrl(initialItem?.thumbnailUrl ?? '')
    setDuration(initialItem?.duration ?? '')
    setCategory(initialItem?.category ?? defaultCategory)
    setPlaylistId(initialItem?.playlistId ?? defaultPlaylistId)
    setNote(initialItem?.note ?? '')
    setError(null)

    if (!initialItem && prefillShare?.url) {
      void handleFetch(prefillShare.url)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialItem, prefillShare, defaultCategory, defaultPlaylistId])

  async function handleFetch(rawUrl = url) {
    if (!rawUrl.trim()) {
      setError('Paste a YouTube video/Shorts or Instagram Reel URL first.')
      return
    }
    setError(null)
    setFetching(true)
    try {
      const meta = await fetchWatchLaterMeta(rawUrl)
      setUrl(meta.url)
      setPlatform(meta.platform)
      if (meta.title) setTitle(meta.title)
      if (meta.thumbnailUrl) setThumbnailUrl(meta.thumbnailUrl)
      if (meta.duration) {
        setDuration(meta.duration)
      } else if (!initialItem) {
        setDuration('')
      }

      if (meta.partial && !meta.title) {
        toast.info(
          meta.platform === 'instagram'
            ? 'Instagram hid the title — type your own title below.'
            : 'Fetched thumbnail — enter or edit the title below.',
        )
      } else {
        toast.success('Fetched video details')
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not fetch video details.',
      )
    } finally {
      setFetching(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const resolvedCategory = category.trim() || 'General'
    const parsedUrl = parseWatchLaterUrl(url)
    const resolvedPlatform = parsedUrl?.platform ?? platform
    const normalizedUrl =
      parsedUrl?.url ??
      (/^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`)

    const parsed = watchLaterItemSchema.safeParse({
      url: normalizedUrl,
      platform: resolvedPlatform,
      title,
      thumbnailUrl: thumbnailUrl.trim() || undefined,
      duration: duration.trim() || undefined,
      category: resolvedCategory,
      playlistId: playlistId || undefined,
      note: note.trim() || undefined,
      watched: initialItem?.watched ?? false,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid Watch Later item.')
      return
    }

    setSubmitting(true)
    try {
      const now = Date.now()
      if (initialItem) {
        await db.watchLaterItems.update(initialItem.id, {
          ...parsed.data,
          thumbnailUrl: parsed.data.thumbnailUrl || undefined,
          updatedAt: now,
        })
        toast.success('Updated Watch Later item')
      } else {
        await db.watchLaterItems.put({
          id: crypto.randomUUID(),
          ...parsed.data,
          thumbnailUrl: parsed.data.thumbnailUrl || undefined,
          createdAt: now,
          updatedAt: now,
        })
        toast.success('Saved to Watch Later')
      }
      onOpenChange(false)
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to save Watch Later item.'
      setError(msg)
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={initialItem ? 'Edit Watch Later Item' : 'Save Video or Reel'}
      description="Paste a YouTube or Instagram Reel link. You can edit the title anytime and add a personal note."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {error && (
          <div className="p-2.5 rounded-[6px] bg-[#D32F2F]/10 border border-[#D32F2F]/30 text-xs text-[#D32F2F]">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="wl-url"
            className="block text-xs font-medium text-[#575754] mb-1"
          >
            YouTube or Instagram Reel URL
          </label>
          <div className="flex gap-2">
            <input
              id="wl-url"
              type="text"
              value={url}
              onChange={(e) => {
                const next = e.target.value
                setUrl(next)
                const detected = parseWatchLaterUrl(next)
                if (detected) setPlatform(detected.platform)
              }}
              placeholder="https://youtube.com/watch?v=... or https://instagram.com/reel/..."
              className={inputClass}
              required
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() => void handleFetch()}
              disabled={fetching}
            >
              <RefreshIcon
                size={14}
                className={fetching ? 'animate-spin' : ''}
              />
              <span>{fetching ? 'Fetching' : 'Fetch'}</span>
            </Button>
          </div>
        </div>

        {thumbnailUrl && (
          <div
            className={`relative rounded-[8px] overflow-hidden border border-[#DADDD8] ${
              isPortraitMedia(platform, url)
                ? 'aspect-[9/16] w-36 mx-auto bg-[#1C1C1C]'
                : 'aspect-video max-h-40 bg-[#EEF0F2]'
            }`}
          >
            <img
              src={thumbnailUrl}
              alt={title || 'Thumbnail preview'}
              className="h-full w-full object-cover"
            />
            {duration && (
              <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-[4px] text-[11px] font-medium bg-[#1C1C1C]/85 text-[#FAFAFF]">
                {duration}
              </span>
            )}
          </div>
        )}

        <div>
          <label
            htmlFor="wl-title"
            className="block text-xs font-medium text-[#575754] mb-1"
          >
            Title (editable)
          </label>
          <input
            id="wl-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Video or Reel title..."
            className={inputClass}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="wl-category"
              className="block text-xs font-medium text-[#575754] mb-1"
            >
              Category
            </label>
            <Select
              id="wl-category"
              value={category}
              onChange={setCategory}
              options={categories.map((cat) => ({ value: cat, label: cat }))}
              searchPlaceholder="Search category..."
              allowCreate
              createLabel="New Category"
              createPlaceholder="New category name..."
              onCreateOption={onCreateCategory}
            />
          </div>

          <div>
            <label
              htmlFor="wl-playlist"
              className="block text-xs font-medium text-[#575754] mb-1"
            >
              Playlist (opt)
            </label>
            <Select
              id="wl-playlist"
              value={playlistId}
              onChange={setPlaylistId}
              options={[
                { value: '', label: 'No playlist' },
                ...playlists.map((pl) => ({
                  value: pl.id,
                  label: `${pl.name} (${pl.category})`,
                })),
              ]}
              searchPlaceholder="Search playlist..."
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="wl-duration"
            className="block text-xs font-medium text-[#575754] mb-1"
          >
            Duration (opt)
          </label>
          <input
            id="wl-duration"
            type="text"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            placeholder="e.g. 12:45"
            className={inputClass}
          />
        </div>

        <div>
          <label
            htmlFor="wl-note"
            className="block text-xs font-medium text-[#575754] mb-1"
          >
            Personal Note (opt)
          </label>
          <textarea
            id="wl-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Kiske liye save kiya hai, ya is video se kya seekhna hai..."
            className={textareaClass}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting
              ? 'Saving...'
              : initialItem
                ? 'Save Changes'
                : 'Save to Watch Later'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
