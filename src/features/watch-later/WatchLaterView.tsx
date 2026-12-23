import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  BookmarkIcon,
  PlayIcon,
  PlusIcon,
} from '../../components/icons/Icons'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ConfirmDeleteDialog } from '../../components/ui/ConfirmDeleteDialog'
import { db } from '../../db/dexie'
import { useAppStore } from '../../store/useAppStore'
import type {
  WatchLaterItem,
  WatchLaterPlatform,
  WatchLaterPlaylist,
} from '../../types/domain'
import { WatchLaterCard } from './WatchLaterCard'
import { WatchLaterFilters } from './WatchLaterFilters'
import {
  DEFAULT_CATEGORIES,
  isPortraitMedia,
  type WatchLaterFormatFilter,
} from './watchLaterUtils'

const PlaylistDialog = lazy(() =>
  import('./PlaylistDialog').then((m) => ({ default: m.PlaylistDialog })),
)
const WatchLaterItemDialog = lazy(() =>
  import('./WatchLaterItemDialog').then((m) => ({
    default: m.WatchLaterItemDialog,
  })),
)
const WatchLaterPlayerDialog = lazy(() =>
  import('./WatchLaterPlayerDialog').then((m) => ({
    default: m.WatchLaterPlayerDialog,
  })),
)
const ScheduleWatchLaterDialog = lazy(() =>
  import('./ScheduleWatchLaterDialog').then((m) => ({
    default: m.ScheduleWatchLaterDialog,
  })),
)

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
  const [formatFilter, setFormatFilter] =
    useState<WatchLaterFormatFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [customCategories, setCustomCategories] = useState<string[]>([])

  const [playerQueueIds, setPlayerQueueIds] = useState<string[]>([])
  const [playerIndex, setPlayerIndex] = useState(0)
  const [playerOpen, setPlayerOpen] = useState(false)

  const [itemDialogOpen, setItemDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<WatchLaterItem | null>(null)
  const [deletingItem, setDeletingItem] = useState<WatchLaterItem | null>(null)
  const [schedulingItem, setSchedulingItem] = useState<WatchLaterItem | null>(null)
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

  const pendingPlayId = useAppStore((s) => s.pendingWatchLaterPlayId)
  const setPendingPlayId = useAppStore((s) => s.setPendingWatchLaterPlayId)

  useEffect(() => {
    if (!pendingPlayId || items.length === 0) return
    const idx = items.findIndex((it) => it.id === pendingPlayId)
    if (idx >= 0) {
      setPlayerQueueIds(items.map((it) => it.id))
      setPlayerIndex(idx)
      setPlayerOpen(true)
    }
    setPendingPlayId(null)
  }, [pendingPlayId, items, setPendingPlayId])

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
      if (formatFilter !== 'all') {
        const isPost = item.platform === 'x' || item.platform === 'pinterest'
        if (formatFilter === 'posts' && !isPost) return false
        const portrait = isPortraitMedia(item.platform, item.url)
        if (formatFilter === 'shortform' && (isPost || !portrait)) return false
        if (formatFilter === 'videos' && (isPost || portrait)) return false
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
    formatFilter,
    searchQuery,
  ])

  const filteredUnwatched = useMemo(
    () => filteredItems.filter((item) => !item.watched),
    [filteredItems],
  )

  const itemById = useMemo(() => {
    const map = new Map<string, WatchLaterItem>()
    for (const item of items) map.set(item.id, item)
    return map
  }, [items])

  const playerQueue = useMemo(
    () =>
      playerQueueIds
        .map((id) => itemById.get(id))
        .filter((item): item is WatchLaterItem => Boolean(item)),
    [playerQueueIds, itemById],
  )

  function openPlayerForItems(queueItems: WatchLaterItem[], startIndex = 0) {
    if (queueItems.length === 0) return
    setPlayerQueueIds(queueItems.map((i) => i.id))
    setPlayerIndex(Math.max(0, Math.min(startIndex, queueItems.length - 1)))
    setPlayerOpen(true)
  }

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

        <div className="flex flex-wrap items-center gap-2">
          {filteredUnwatched.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => openPlayerForItems(filteredUnwatched, 0)}
            >
              <PlayIcon size={13} filled />
              <span>Play Unwatched ({filteredUnwatched.length})</span>
            </Button>
          )}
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

      {/* Merged Search + Category, App, Format & Playlist Dropdown Filter Bar */}
      <WatchLaterFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedCategory={selectedCategory}
        onCategoryChange={(val) => {
          setSelectedCategory(val)
          setSelectedPlaylistId('all')
        }}
        categories={categories}
        platformFilter={platformFilter}
        onPlatformChange={setPlatformFilter}
        formatFilter={formatFilter}
        onFormatChange={setFormatFilter}
        visiblePlaylists={visiblePlaylists}
        selectedPlaylistId={selectedPlaylistId}
        onPlaylistChange={setSelectedPlaylistId}
        playlistItemCounts={playlistItemCounts}
        selectedPlaylist={
          selectedPlaylistId !== 'all'
            ? playlistMap.get(selectedPlaylistId)
            : undefined
        }
        onEditPlaylist={(pl) => {
          setEditingPlaylist(pl)
          setPlaylistDialogOpen(true)
        }}
        onDeletePlaylist={setDeletingPlaylist}
      />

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
          {filteredItems.map((item, idx) => (
            <WatchLaterCard
              key={item.id}
              item={item}
              playlist={
                item.playlistId ? playlistMap.get(item.playlistId) : undefined
              }
              onPlay={() => openPlayerForItems(filteredItems, idx)}
              onToggleWatched={() => void toggleWatched(item)}
              onSchedule={() => setSchedulingItem(item)}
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

      {/* In-App Video / Shorts / Reels Player */}
      {playerOpen && (
        <Suspense fallback={null}>
          <WatchLaterPlayerDialog
            open={playerOpen}
            onOpenChange={setPlayerOpen}
            queue={playerQueue}
            currentIndex={playerIndex}
            onSelectIndex={setPlayerIndex}
            playlistMap={playlistMap}
            onScheduleItem={(target) => setSchedulingItem(target)}
          />
        </Suspense>
      )}

      {/* Save / Edit Video or Reel Dialog */}
      {itemDialogOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {/* Create / Edit Playlist Dialog */}
      {playlistDialogOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {/* Schedule Watch Later Time-Block Dialog */}
      {schedulingItem && (
        <Suspense fallback={null}>
          <ScheduleWatchLaterDialog
            open={schedulingItem !== null}
            onOpenChange={(nextOpen) => {
              if (!nextOpen) setSchedulingItem(null)
            }}
            item={schedulingItem}
          />
        </Suspense>
      )}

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
