import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  ArrowUpRightIcon,
  BookmarkIcon,
  CheckIcon,
  EditIcon,
  InstagramIcon,
  PlusIcon,
  RefreshIcon,
  TrashIcon,
  YouTubeIcon,
} from '../../components/icons/Icons'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ConfirmDeleteDialog } from '../../components/ui/ConfirmDeleteDialog'
import { Dialog } from '../../components/ui/Dialog'
import { Select } from '../../components/ui/Select'
import { db } from '../../db/dexie'
import {
  watchLaterItemSchema,
  watchLaterPlaylistSchema,
} from '../../lib/schemas'
import {
  fetchWatchLaterMeta,
  parseWatchLaterUrl,
} from '../../lib/watchLaterMeta'
import type {
  WatchLaterItem,
  WatchLaterPlatform,
  WatchLaterPlaylist,
} from '../../types/domain'

const DEFAULT_CATEGORIES = [
  'General',
  'Learning',
  'Coding',
  'Design',
  'Inspiration',
  'Entertainment',
]

const inputClass =
  'w-full h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100'

const textareaClass =
  'w-full min-h-[84px] p-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100 resize-y leading-[1.5]'

function isPortraitMedia(platform: WatchLaterPlatform, url: string): boolean {
  return platform === 'instagram' || /\/shorts\//i.test(url)
}

interface WatchLaterViewProps {
  sharedUrl?: string | null
  sharedTitle?: string | null
  onConsumeShare?: () => void
}

export function WatchLaterView({
  sharedUrl,
  sharedTitle,
  onConsumeShare,
}: WatchLaterViewProps = {}) {
  const items = useLiveQuery(
    () => db.watchLaterItems.orderBy('createdAt').reverse().toArray(),
    [],
    [],
  )
  const playlists = useLiveQuery(
    () => db.watchLaterPlaylists.orderBy('createdAt').reverse().toArray(),
    [],
    [],
  )

  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>('all')
  const [platformFilter, setPlatformFilter] = useState<
    WatchLaterPlatform | 'all'
  >('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [customCategories, setCustomCategories] = useState<string[]>([])

  const [itemDialogOpen, setItemDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<WatchLaterItem | null>(null)
  const [deletingItem, setDeletingItem] = useState<WatchLaterItem | null>(null)
  const [prefillShare, setPrefillShare] = useState<{
    url: string
    title?: string
  } | null>(null)

  const [playlistDialogOpen, setPlaylistDialogOpen] = useState(false)
  const [editingPlaylist, setEditingPlaylist] =
    useState<WatchLaterPlaylist | null>(null)
  const [deletingPlaylist, setDeletingPlaylist] =
    useState<WatchLaterPlaylist | null>(null)

  useEffect(() => {
    if (sharedUrl) {
      setEditingItem(null)
      setPrefillShare({ url: sharedUrl, title: sharedTitle ?? undefined })
      setItemDialogOpen(true)
      onConsumeShare?.()
    }
  }, [sharedUrl, sharedTitle, onConsumeShare])

  const categories = useMemo(() => {
    const set = new Set<string>([...DEFAULT_CATEGORIES, ...customCategories])
    for (const item of items) {
      if (item.category) set.add(item.category)
    }
    for (const pl of playlists) {
      if (pl.category) set.add(pl.category)
    }
    return Array.from(set)
  }, [items, playlists, customCategories])

  function handleAddCategory(name: string) {
    const trimmed = name.trim()
    if (!trimmed) return
    setCustomCategories((prev) =>
      prev.includes(trimmed) ? prev : [...prev, trimmed],
    )
  }

  const playlistMap = useMemo(() => {
    const map = new Map<string, WatchLaterPlaylist>()
    for (const pl of playlists) {
      map.set(pl.id, pl)
    }
    return map
  }, [playlists])

  const playlistItemCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const item of items) {
      if (item.playlistId) {
        counts[item.playlistId] = (counts[item.playlistId] ?? 0) + 1
      }
    }
    return counts
  }, [items])

  const visiblePlaylists = useMemo(() => {
    if (selectedCategory === 'all') return playlists
    return playlists.filter((pl) => pl.category === selectedCategory)
  }, [playlists, selectedCategory])

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return items.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false
      }
      if (
        selectedPlaylistId !== 'all' &&
        item.playlistId !== selectedPlaylistId
      ) {
        return false
      }
      if (platformFilter !== 'all' && item.platform !== platformFilter) {
        return false
      }
      if (q) {
        const hay =
          `${item.title} ${item.note ?? ''} ${item.category}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [
    items,
    selectedCategory,
    selectedPlaylistId,
    platformFilter,
    searchQuery,
  ])

  const unwatchedCount = useMemo(
    () => items.filter((i) => !i.watched).length,
    [items],
  )

  async function toggleWatched(item: WatchLaterItem) {
    const nextWatched = !item.watched
    await db.watchLaterItems.update(item.id, {
      watched: nextWatched,
      updatedAt: Date.now(),
    })
    toast(nextWatched ? 'Marked as watched' : 'Moved back to Watch Later', {
      description: item.title,
      action: {
        label: 'Undo',
        onClick: () => {
          void db.watchLaterItems.update(item.id, {
            watched: item.watched,
            updatedAt: Date.now(),
          })
        },
      },
    })
  }

  async function confirmDeleteItem(item: WatchLaterItem) {
    await db.watchLaterItems.delete(item.id)
    toast('Removed from Watch Later', {
      description: item.title,
      action: {
        label: 'Undo',
        onClick: () => {
          void db.watchLaterItems.put(item)
        },
      },
    })
    setDeletingItem(null)
  }

  async function confirmDeletePlaylist(pl: WatchLaterPlaylist) {
    const affected = items.filter((i) => i.playlistId === pl.id)
    const now = Date.now()
    await db.transaction(
      'rw',
      [db.watchLaterPlaylists, db.watchLaterItems],
      async () => {
        await db.watchLaterPlaylists.delete(pl.id)
        for (const item of affected) {
          await db.watchLaterItems.update(item.id, {
            playlistId: undefined,
            updatedAt: now,
          })
        }
      },
    )
    if (selectedPlaylistId === pl.id) {
      setSelectedPlaylistId('all')
    }
    toast.success(`Deleted playlist "${pl.name}"`)
    setDeletingPlaylist(null)
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-[#1C1C1C]">
              Watch Later
            </h1>
            <Badge tone="neutral">{unwatchedCount} to watch</Badge>
          </div>
          <p className="mt-0.5 text-xs text-[#575754]">
            Save YouTube videos and Instagram Reels by category &amp; playlist
            with your own notes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setEditingPlaylist(null)
              setPlaylistDialogOpen(true)
            }}
          >
            <PlusIcon size={14} />
            <span>New Playlist</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setEditingItem(null)
              setPrefillShare(null)
              setItemDialogOpen(true)
            }}
          >
            <PlusIcon size={14} />
            <span>Save Video / Reel</span>
          </Button>
        </div>
      </div>

      {/* Merged Search + Category & App Filter Bar */}
      <div className="bg-[#FAFAFF] border border-[#DADDD8] rounded-[10px] p-4 space-y-3">
        <div className="flex flex-row items-center gap-2 sm:gap-3">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title or personal note..."
            className="flex-1 min-w-0 h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100"
          />

          <Select
            ariaLabel="Filter by category"
            value={selectedCategory}
            onChange={(val) => {
              setSelectedCategory(val)
              setSelectedPlaylistId('all')
            }}
            options={[
              { value: 'all', label: 'All Categories' },
              ...categories.map((cat) => ({ value: cat, label: cat })),
            ]}
            searchPlaceholder="Search category..."
            align="right"
            className="w-32 sm:w-44 shrink-0"
          />

          <Select
            ariaLabel="Filter by app"
            value={platformFilter}
            onChange={(val) =>
              setPlatformFilter(val as WatchLaterPlatform | 'all')
            }
            options={[
              { value: 'all', label: 'All Apps' },
              { value: 'youtube', label: 'YouTube' },
              { value: 'instagram', label: 'Instagram' },
            ]}
            searchPlaceholder="Search app..."
            align="right"
            className="w-28 sm:w-36 shrink-0"
          />
        </div>

        {/* Playlists row */}
        {visiblePlaylists.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#DADDD8]">
            <span className="text-[11px] font-medium text-[#575754] mr-1">
              Playlists:
            </span>
            <button
              type="button"
              onClick={() => setSelectedPlaylistId('all')}
              className={`px-2.5 py-1 rounded-[6px] text-xs font-medium transition-colors cursor-pointer ${
                selectedPlaylistId === 'all'
                  ? 'bg-[#1C1C1C] text-[#FAFAFF]'
                  : 'bg-[#EEF0F2] text-[#575754] hover:text-[#1C1C1C]'
              }`}
            >
              All
            </button>
            {visiblePlaylists.map((pl) => {
              const active = selectedPlaylistId === pl.id
              return (
                <div key={pl.id} className="inline-flex items-center group">
                  <button
                    type="button"
                    onClick={() => setSelectedPlaylistId(pl.id)}
                    className={`px-2.5 py-1 rounded-l-[6px] text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1C1C1C] text-[#FAFAFF]'
                        : 'bg-[#EEF0F2] text-[#575754] hover:text-[#1C1C1C]'
                    }`}
                  >
                    {pl.name}{' '}
                    <span className="opacity-70">
                      ({playlistItemCounts[pl.id] ?? 0})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPlaylist(pl)
                      setPlaylistDialogOpen(true)
                    }}
                    title="Edit playlist"
                    className={`px-1.5 py-1 text-xs border-l cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#1C1C1C] text-[#FAFAFF]/80 border-[#FAFAFF]/20 hover:text-[#FAFAFF]'
                        : 'bg-[#EEF0F2] text-[#575754] border-[#DADDD8] hover:text-[#1C1C1C]'
                    }`}
                  >
                    <EditIcon size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingPlaylist(pl)}
                    title="Delete playlist"
                    className={`px-1.5 py-1 rounded-r-[6px] text-xs border-l cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#1C1C1C] text-[#FAFAFF]/80 border-[#FAFAFF]/20 hover:text-[#FF8A80]'
                        : 'bg-[#EEF0F2] text-[#575754] border-[#DADDD8] hover:text-[#D32F2F]'
                    }`}
                  >
                    <TrashIcon size={11} />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Cards Grid */}
      {filteredItems.length === 0 ? (
        <div className="bg-[#FAFAFF] border border-dashed border-[#DADDD8] rounded-[10px] p-10 text-center">
          <div className="mx-auto mb-2.5 h-10 w-10 rounded-full bg-[#EEF0F2] flex items-center justify-center text-[#575754]">
            <BookmarkIcon size={18} />
          </div>
          <p className="text-sm font-medium text-[#1C1C1C]">
            {items.length === 0
              ? 'Your Watch Later list is empty'
              : 'No videos or reels match this filter'}
          </p>
          <p className="mt-1 text-xs text-[#575754]">
            {items.length === 0
              ? 'Paste any YouTube video or Instagram Reel link to save it with a custom title and note.'
              : 'Try clearing the search or switching category/playlist.'}
          </p>
          {items.length === 0 && (
            <Button
              variant="primary"
              size="sm"
              className="mt-4"
              onClick={() => {
                setEditingItem(null)
                setPrefillShare(null)
                setItemDialogOpen(true)
              }}
            >
              <PlusIcon size={14} />
              <span>Save First Video / Reel</span>
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => (
            <WatchLaterCard
              key={item.id}
              item={item}
              playlist={
                item.playlistId ? playlistMap.get(item.playlistId) : undefined
              }
              onToggleWatched={() => void toggleWatched(item)}
              onEdit={() => {
                setEditingItem(item)
                setPrefillShare(null)
                setItemDialogOpen(true)
              }}
              onDelete={() => setDeletingItem(item)}
            />
          ))}
        </div>
      )}

      {/* Save / Edit Video or Reel Dialog */}
      <WatchLaterItemDialog
        open={itemDialogOpen}
        onOpenChange={(nextOpen) => {
          setItemDialogOpen(nextOpen)
          if (!nextOpen) setPrefillShare(null)
        }}
        initialItem={editingItem}
        prefillShare={prefillShare}
        categories={categories}
        onCreateCategory={handleAddCategory}
        playlists={playlists}
        defaultCategory={
          selectedCategory !== 'all' ? selectedCategory : 'General'
        }
        defaultPlaylistId={
          selectedPlaylistId !== 'all' ? selectedPlaylistId : ''
        }
      />

      {/* Create / Edit Playlist Dialog */}
      <PlaylistDialog
        open={playlistDialogOpen}
        onOpenChange={setPlaylistDialogOpen}
        initialPlaylist={editingPlaylist}
        categories={categories}
        onCreateCategory={handleAddCategory}
        defaultCategory={
          selectedCategory !== 'all' ? selectedCategory : 'General'
        }
      />

      {/* Delete Item Confirmation */}
      <ConfirmDeleteDialog
        open={deletingItem !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingItem(null)
        }}
        title="Remove from Watch Later?"
        itemLabel={deletingItem?.title ?? 'saved item'}
        onConfirm={() => {
          if (deletingItem) void confirmDeleteItem(deletingItem)
        }}
      />

      {/* Delete Playlist Confirmation */}
      <ConfirmDeleteDialog
        open={deletingPlaylist !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingPlaylist(null)
        }}
        title="Delete Playlist?"
        itemLabel={deletingPlaylist?.name ?? 'playlist'}
        description={
          deletingPlaylist
            ? `Playlist "${deletingPlaylist.name}" will be deleted. Saved videos inside it will stay in Watch Later.`
            : undefined
        }
        onConfirm={() => {
          if (deletingPlaylist) void confirmDeletePlaylist(deletingPlaylist)
        }}
      />
    </div>
  )
}

function WatchLaterCard({
  item,
  playlist,
  onToggleWatched,
  onEdit,
  onDelete,
}: {
  item: WatchLaterItem
  playlist?: WatchLaterPlaylist
  onToggleWatched: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const [thumbFailed, setThumbFailed] = useState(false)
  const [noteExpanded, setNoteExpanded] = useState(false)
  const isPortrait = isPortraitMedia(item.platform, item.url)

  return (
    <article
      className={`bg-[#FAFAFF] border border-[#DADDD8] rounded-[10px] overflow-hidden flex flex-col transition-opacity ${
        item.watched ? 'opacity-75' : ''
      }`}
    >
      {/* Thumbnail / Poster */}
      <a
        href={item.url}
        target="_blank"
        rel="noopener noreferrer"
        className={`relative block overflow-hidden group ${
          isPortrait ? 'bg-[#1C1C1C]/95 py-2' : 'aspect-video bg-[#EEF0F2]'
        }`}
      >
        {item.thumbnailUrl && !thumbFailed ? (
          <img
            src={item.thumbnailUrl}
            alt={item.title}
            onError={() => setThumbFailed(true)}
            className={
              isPortrait
                ? 'mx-auto aspect-[9/16] max-h-64 w-auto object-cover rounded-[6px] transition-transform duration-200 group-hover:scale-[1.02]'
                : 'h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]'
            }
            loading="lazy"
          />
        ) : (
          <div
            className={`w-full flex flex-col items-center justify-center gap-1.5 ${
              isPortrait
                ? 'aspect-[9/16] max-h-64 text-[#FAFAFF]/70'
                : 'h-full text-[#575754]'
            }`}
          >
            {item.platform === 'youtube' ? (
              <YouTubeIcon size={26} />
            ) : (
              <InstagramIcon size={26} />
            )}
            <span className="text-[11px] font-medium">
              {item.platform === 'youtube'
                ? /\/shorts\//i.test(item.url)
                  ? 'YouTube Short'
                  : 'YouTube Video'
                : 'Instagram Reel'}
            </span>
          </div>
        )}

        {/* Platform pill */}
        <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#1C1C1C]/85 text-[#FAFAFF] backdrop-blur-xs">
          {item.platform === 'youtube' ? (
            <YouTubeIcon size={11} />
          ) : (
            <InstagramIcon size={11} />
          )}
          <span>{item.platform === 'youtube' ? 'YouTube' : 'Reel'}</span>
        </span>

        {/* Duration pill (YouTube only) */}
        {item.platform === 'youtube' && item.duration && (
          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-[4px] text-[11px] font-medium tabular-nums bg-[#1C1C1C]/85 text-[#FAFAFF]">
            {item.duration}
          </span>
        )}

        {item.watched && (
          <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#388E3C] text-[#FAFAFF]">
            <CheckIcon size={11} />
            <span>Watched</span>
          </span>
        )}
      </a>

      {/* Card Body */}
      <div className="p-3.5 flex-1 flex flex-col">
        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          <Badge tone="neutral">{item.category}</Badge>
          {playlist && <Badge tone="accent">{playlist.name}</Badge>}
        </div>

        <h3
          className={`text-sm font-semibold text-[#1C1C1C] leading-[1.35] line-clamp-2 ${
            item.watched ? 'line-through text-[#575754]' : ''
          }`}
        >
          {item.title}
        </h3>

        {item.note && (
          <div className="mt-2">
            <p
              className={`text-xs text-[#575754] leading-[1.5] bg-[#EEF0F2]/70 rounded-[6px] px-2.5 py-1.5 ${
                noteExpanded ? '' : 'line-clamp-2'
              }`}
            >
              {item.note}
            </p>
            {item.note.length > 90 && (
              <button
                type="button"
                onClick={() => setNoteExpanded((v) => !v)}
                className="mt-1 text-[11px] font-medium text-[#575754] hover:text-[#1C1C1C] cursor-pointer"
              >
                {noteExpanded ? 'Show less' : 'Read note'}
              </button>
            )}
          </div>
        )}

        {/* Footer actions */}
        <div className="mt-auto pt-3 mt-3 border-t border-[#DADDD8] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <Button
              variant={item.watched ? 'secondary' : 'primary'}
              size="sm"
              onClick={onToggleWatched}
            >
              <CheckIcon size={13} />
              <span>{item.watched ? 'Watched' : 'Mark Watched'}</span>
            </Button>
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              title="Open link"
              className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#EEF0F2] transition-colors"
            >
              <ArrowUpRightIcon size={14} />
            </a>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onEdit}
              title="Edit title, note or playlist"
              className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#EEF0F2] transition-colors cursor-pointer"
            >
              <EditIcon size={14} />
            </button>
            <button
              type="button"
              onClick={onDelete}
              title="Delete"
              className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#D32F2F] hover:bg-[#D32F2F]/10 transition-colors cursor-pointer"
            >
              <TrashIcon size={14} />
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}

function WatchLaterItemDialog({
  open,
  onOpenChange,
  initialItem,
  prefillShare,
  categories,
  onCreateCategory,
  playlists,
  defaultCategory,
  defaultPlaylistId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialItem: WatchLaterItem | null
  prefillShare: { url: string; title?: string } | null
  categories: string[]
  onCreateCategory: (name: string) => void
  playlists: WatchLaterPlaylist[]
  defaultCategory: string
  defaultPlaylistId: string
}) {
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
      setDuration(meta.platform === 'youtube' ? (meta.duration ?? '') : '')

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
      duration:
        resolvedPlatform === 'youtube' ? duration.trim() || undefined : undefined,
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
            {platform === 'youtube' && duration && (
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

        {platform === 'youtube' && (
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
        )}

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

function PlaylistDialog({
  open,
  onOpenChange,
  initialPlaylist,
  categories,
  onCreateCategory,
  defaultCategory,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialPlaylist: WatchLaterPlaylist | null
  categories: string[]
  onCreateCategory: (name: string) => void
  defaultCategory: string
}) {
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
