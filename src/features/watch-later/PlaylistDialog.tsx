import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { Select } from '../../components/ui/Select'
import { db } from '../../db/dexie'
import { watchLaterPlaylistSchema } from '../../lib/schemas'
import type { WatchLaterPlaylist } from '../../types/domain'
import { inputClass } from './watchLaterUtils'

interface PlaylistDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialPlaylist: WatchLaterPlaylist | null
  categories: string[]
  onCreateCategory: (name: string) => void
  defaultCategory: string
}

export function PlaylistDialog({
  open,
  onOpenChange,
  initialPlaylist,
  categories,
  onCreateCategory,
  defaultCategory,
}: PlaylistDialogProps) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState(defaultCategory)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(initialPlaylist?.name ?? '')
    setCategory(initialPlaylist?.category ?? defaultCategory)
    setError(null)
  }, [open, initialPlaylist, defaultCategory])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const resolvedCategory = category.trim() || 'General'
    const parsed = watchLaterPlaylistSchema.safeParse({
      name,
      category: resolvedCategory,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid playlist details.')
      return
    }

    setSubmitting(true)
    try {
      const now = Date.now()
      if (initialPlaylist) {
        await db.watchLaterPlaylists.update(initialPlaylist.id, {
          ...parsed.data,
          updatedAt: now,
        })
        toast.success(`Updated playlist "${parsed.data.name}"`)
      } else {
        await db.watchLaterPlaylists.put({
          id: crypto.randomUUID(),
          ...parsed.data,
          createdAt: now,
          updatedAt: now,
        })
        toast.success(`Created playlist "${parsed.data.name}"`)
      }
      onOpenChange(false)
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to save playlist.'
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
      title={initialPlaylist ? 'Edit Playlist' : 'New Watch Later Playlist'}
      description="Group YouTube videos and Instagram Reels into focused playlists."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {error && (
          <div className="p-2.5 rounded-[6px] bg-[#D32F2F]/10 border border-[#D32F2F]/30 text-xs text-[#D32F2F]">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="pl-name"
            className="block text-xs font-medium text-[#575754] mb-1"
          >
            Playlist Name
          </label>
          <input
            id="pl-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. React Deep Dives, B-Roll Ideas"
            className={inputClass}
            required
          />
        </div>

        <div>
          <label
            htmlFor="pl-category"
            className="block text-xs font-medium text-[#575754] mb-1"
          >
            Category
          </label>
          <Select
            id="pl-category"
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
              : initialPlaylist
                ? 'Save Changes'
                : 'Create Playlist'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
