import * as RadixDialog from '@radix-ui/react-dialog'
import { m } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  ArrowUpRightIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  InstagramIcon,
  PinterestIcon,
  ScheduleIcon,
  XPlatformIcon,
  YouTubeIcon,
} from '../../components/icons/Icons'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { db } from '../../db/dexie'
import type { WatchLaterItem, WatchLaterPlaylist } from '../../types/domain'
import { InstagramReelPlayer } from './InstagramReelPlayer'
import {
  YouTubeEmbedPlayer,
  type YouTubePlayerHandle,
} from './YouTubeEmbedPlayer'
import {
  getWatchLaterMediaKind,
  isPortraitMedia,
  textareaClass,
} from './watchLaterUtils'

interface WatchLaterPlayerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  queue: WatchLaterItem[]
  currentIndex: number
  onSelectIndex: (index: number) => void
  playlistMap: Map<string, WatchLaterPlaylist>
  onScheduleItem?: (item: WatchLaterItem) => void
}

export function WatchLaterPlayerDialog({
  open,
  onOpenChange,
  queue,
  currentIndex,
  onSelectIndex,
  playlistMap,
  onScheduleItem,
}: WatchLaterPlayerDialogProps) {
  const item = queue[currentIndex] ?? null
  const [noteDraft, setNoteDraft] = useState('')
  const [noteStatus, setNoteStatus] = useState<'idle' | 'saving' | 'saved'>(
    'idle',
  )
  const [autoNext, setAutoNext] = useState(true)
  const saveTimerRef = useRef<number | null>(null)
  const lastSavedItemIdRef = useRef<string | null>(null)
  const ytPlayerRef = useRef<YouTubePlayerHandle>(null)

  const hasPrev = currentIndex > 0
  const hasNext = currentIndex < queue.length - 1

  const persistNote = useCallback(
    async (targetItem: WatchLaterItem, nextNote: string) => {
      const trimmed = nextNote.trim()
      if ((targetItem.note ?? '') === trimmed) {
        setNoteStatus('idle')
        return
      }
      setNoteStatus('saving')
      await db.watchLaterItems.update(targetItem.id, {
        note: trimmed || undefined,
        updatedAt: Date.now(),
      })
      setNoteStatus('saved')
    },
    [],
  )

  useEffect(() => {
    if (!item) return
    if (lastSavedItemIdRef.current !== item.id) {
      lastSavedItemIdRef.current = item.id
      setNoteDraft(item.note ?? '')
      setNoteStatus('idle')
    }
  }, [item])

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
      }
    }
  }, [])

  function handleNoteChange(value: string) {
    setNoteDraft(value)
    if (!item) return
    setNoteStatus('saving')
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current)
    }
    const target = item
    saveTimerRef.current = window.setTimeout(() => {
      void persistNote(target, value)
    }, 500)
  }

  const goPrev = useCallback(() => {
    if (hasPrev) onSelectIndex(currentIndex - 1)
  }, [hasPrev, currentIndex, onSelectIndex])

  const goNext = useCallback(() => {
    if (hasNext) onSelectIndex(currentIndex + 1)
  }, [hasNext, currentIndex, onSelectIndex])

  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'TEXTAREA' || tag === 'INPUT') return

      if (e.key === 'ArrowLeft') {
        if (hasPrev) {
          e.preventDefault()
          goPrev()
        }
        return
      }
      if (e.key === 'ArrowRight') {
        if (hasNext) {
          e.preventDefault()
          goNext()
        }
        return
      }

      if (item?.platform !== 'youtube') return
      const lower = e.key.toLowerCase()

      if ((e.key === ' ' && tag !== 'BUTTON') || lower === 'k') {
        e.preventDefault()
        ytPlayerRef.current?.togglePlay()
      } else if (lower === 'm') {
        e.preventDefault()
        ytPlayerRef.current?.toggleMute()
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        ytPlayerRef.current?.adjustVolume(5)
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        ytPlayerRef.current?.adjustVolume(-5)
      } else if (lower === 'j') {
        e.preventDefault()
        ytPlayerRef.current?.seekBy(-10)
      } else if (lower === 'l') {
        e.preventDefault()
        ytPlayerRef.current?.seekBy(10)
      } else if (lower === 'f') {
        e.preventDefault()
        ytPlayerRef.current?.toggleFullscreen()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, hasPrev, hasNext, goPrev, goNext, item?.platform])

  async function handleToggleWatched(advanceAfter = false) {
    if (!item) return
    const nextWatched = advanceAfter ? true : !item.watched
    await db.watchLaterItems.update(item.id, {
      watched: nextWatched,
      updatedAt: Date.now(),
    })
    if (advanceAfter && hasNext) {
      toast.success('Marked as watched', { description: item.title })
      goNext()
    } else {
      toast(nextWatched ? 'Marked as watched' : 'Moved back to Watch Later', {
        description: item.title,
      })
    }
  }

  function handlePlaybackEnded() {
    if (!item || !autoNext) return
    if (!item.watched) {
      void db.watchLaterItems.update(item.id, {
        watched: true,
        updatedAt: Date.now(),
      })
    }
    if (hasNext) {
      goNext()
    }
  }

  if (!item) return null

  const isPortrait = isPortraitMedia(item.platform, item.url)
  const mediaKind = getWatchLaterMediaKind(item.platform, item.url)
  const playlist = item.playlistId ? playlistMap.get(item.playlistId) : undefined

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      {open && (
        <RadixDialog.Portal>
          <RadixDialog.Overlay asChild>
            <div className="fixed inset-0 z-50 bg-[#1C1C1C]/45 backdrop-blur-[2px]" />
          </RadixDialog.Overlay>

          <RadixDialog.Content asChild>
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 pointer-events-none">
              <m.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.12, ease: 'easeOut' }}
                className={`pointer-events-auto w-full max-h-[94dvh] flex flex-col overflow-hidden bg-[#FAFAFF] border border-[#DADDD8] shadow-[0_16px_40px_rgba(28,28,28,0.18)] rounded-t-[16px] sm:rounded-[16px] ${
                  isPortrait ? 'max-w-4xl' : 'max-w-5xl'
                }`}
              >
                {/* Header */}
                <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#EEF0F2] border-b border-[#DADDD8] shrink-0">
                  <div className="min-w-0 flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#1C1C1C] text-[#FAFAFF] shrink-0">
                      {item.platform === 'youtube' ? (
                        <YouTubeIcon size={11} />
                      ) : item.platform === 'instagram' ? (
                        <InstagramIcon size={11} />
                      ) : item.platform === 'x' ? (
                        <XPlatformIcon size={11} />
                      ) : (
                        <PinterestIcon size={11} />
                      )}
                      <span>
                        {mediaKind === 'short'
                          ? 'Short'
                          : mediaKind === 'reel'
                            ? 'Reel'
                            : mediaKind === 'x_post'
                              ? 'X Post'
                              : mediaKind === 'pinterest_pin'
                                ? 'Pin'
                                : 'Video'}
                      </span>
                    </span>
                    <RadixDialog.Title className="text-sm sm:text-base font-semibold tracking-[-0.015em] text-[#1C1C1C] truncate">
                      {item.title}
                    </RadixDialog.Title>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {queue.length > 1 && (
                      <div className="hidden sm:flex items-center gap-1 text-xs text-[#575754] tabular-nums mr-1">
                        <span>
                          {currentIndex + 1} / {queue.length}
                        </span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setAutoNext((v) => !v)}
                      title="Automatically advance when video finishes"
                      className={`hidden sm:inline-flex items-center px-2.5 py-1 rounded-[6px] text-xs font-medium border transition-colors cursor-pointer ${
                        autoNext
                          ? 'bg-[#1C1C1C] text-[#FAFAFF] border-[#1C1C1C]'
                          : 'bg-[#FAFAFF] text-[#575754] border-[#DADDD8] hover:text-[#1C1C1C]'
                      }`}
                    >
                      Auto-Next {autoNext ? 'On' : 'Off'}
                    </button>

                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open original link"
                      className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#ECEBE4] transition-colors"
                    >
                      <ArrowUpRightIcon size={15} />
                    </a>

                    <RadixDialog.Close asChild>
                      <button
                        type="button"
                        aria-label="Close player"
                        className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#ECEBE4] transition-colors cursor-pointer"
                      >
                        <CloseIcon size={16} />
                      </button>
                    </RadixDialog.Close>
                  </div>
                </div>

                {/* Body: Theater (16:9) or Focus (9:16) */}
                <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
                  <div
                    className={`grid gap-5 items-start ${
                      isPortrait
                        ? 'grid-cols-1 md:grid-cols-[minmax(0,380px)_1fr]'
                        : 'grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px]'
                    }`}
                  >
                    {/* Player Column */}
                    <div className="flex flex-col items-center gap-3">
                      {item.platform === 'youtube' ? (
                        <YouTubeEmbedPlayer
                          ref={ytPlayerRef}
                          key={item.id}
                          videoId={item.id}
                          url={item.url}
                          title={item.title}
                          isPortrait={isPortrait}
                          onEnded={handlePlaybackEnded}
                        />
                      ) : item.platform === 'instagram' ? (
                        <InstagramReelPlayer
                          key={item.id}
                          url={item.url}
                          title={item.title}
                        />
                      ) : (
                        <div className="w-full rounded-[10px] border border-[#DADDD8] bg-[#EEF0F2] overflow-hidden">
                          {item.thumbnailUrl ? (
                            <img
                              src={item.thumbnailUrl}
                              alt={item.title}
                              className={
                                item.platform === 'pinterest'
                                  ? 'w-full max-h-[68vh] object-contain bg-[#1C1C1C]/95'
                                  : 'w-full max-h-[55vh] object-cover'
                              }
                            />
                          ) : (
                            <div className="py-16 flex flex-col items-center justify-center gap-2 text-[#575754]">
                              {item.platform === 'x' ? (
                                <XPlatformIcon size={32} />
                              ) : (
                                <PinterestIcon size={32} />
                              )}
                              <span className="text-xs font-medium">
                                {item.platform === 'x'
                                  ? 'X Post Preview'
                                  : 'Pinterest Pin'}
                              </span>
                            </div>
                          )}
                          <div className="p-4 bg-[#FAFAFF] border-t border-[#DADDD8] flex items-center justify-between gap-3">
                            <p className="text-sm font-medium text-[#1C1C1C] leading-[1.45]">
                              {item.title}
                            </p>
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-xs font-medium bg-[#1C1C1C] text-[#FAFAFF] hover:opacity-90 transition-opacity"
                            >
                              <span>
                                {item.platform === 'x'
                                  ? 'Open on X'
                                  : 'Open on Pinterest'}
                              </span>
                              <ArrowUpRightIcon size={13} />
                            </a>
                          </div>
                        </div>
                      )}

                      {/* Queue Navigation Bar */}
                      {queue.length > 1 && (
                        <div className="w-full flex items-center justify-between gap-2 pt-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={!hasPrev}
                            onClick={goPrev}
                          >
                            <ChevronLeftIcon size={14} />
                            <span>Prev</span>
                          </Button>
                          <span className="text-xs text-[#575754] tabular-nums">
                            {currentIndex + 1} of {queue.length}
                          </span>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={!hasNext}
                            onClick={goNext}
                          >
                            <span>Next</span>
                            <ChevronRightIcon size={14} />
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Side Panel: Metadata + Live Personal Notes + Actions */}
                    <div className="flex flex-col gap-4 bg-[#EEF0F2]/60 border border-[#DADDD8] rounded-[10px] p-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="neutral">{item.category}</Badge>
                        {playlist && (
                          <Badge tone="accent">{playlist.name}</Badge>
                        )}
                        {item.duration && (
                          <Badge tone="neutral">{item.duration}</Badge>
                        )}
                        {item.watched && <Badge tone="credit">Watched</Badge>}
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label
                            htmlFor="player-note-input"
                            className="text-xs font-semibold text-[#1C1C1C]"
                          >
                            Personal Notes
                          </label>
                          <span className="text-[11px] text-[#575754]">
                            {noteStatus === 'saving'
                              ? 'Saving...'
                              : noteStatus === 'saved'
                                ? 'Saved'
                                : 'Auto-saves'}
                          </span>
                        </div>
                        <textarea
                          id="player-note-input"
                          value={noteDraft}
                          onChange={(e) => handleNoteChange(e.target.value)}
                          onBlur={() => void persistNote(item, noteDraft)}
                          placeholder="Jot down key takeaways, timestamps, or why you saved this..."
                          className={`${textareaClass} min-h-[140px] bg-[#FAFAFF]`}
                        />
                      </div>

                      <div className="flex flex-col sm:flex-row lg:flex-col gap-2 pt-2 border-t border-[#DADDD8]">
                        {hasNext ? (
                          <Button
                            variant="primary"
                            size="md"
                            onClick={() => void handleToggleWatched(true)}
                            className="w-full justify-center"
                          >
                            <CheckIcon size={14} />
                            <span>Mark Watched &amp; Next</span>
                          </Button>
                        ) : (
                          <Button
                            variant={item.watched ? 'secondary' : 'primary'}
                            size="md"
                            onClick={() => void handleToggleWatched(false)}
                            className="w-full justify-center"
                          >
                            <CheckIcon size={14} />
                            <span>
                              {item.watched ? 'Watched' : 'Mark Watched'}
                            </span>
                          </Button>
                        )}
                        {onScheduleItem && (
                          <Button
                            variant="secondary"
                            size="md"
                            onClick={() => onScheduleItem(item)}
                            className="w-full justify-center"
                          >
                            <ScheduleIcon size={14} />
                            <span>Schedule Time-Block</span>
                          </Button>
                        )}
                      </div>

                      {queue.length > 1 && (
                        <p className="hidden sm:block text-[11px] text-[#575754] text-center">
                          Tip: Use{' '}
                          <kbd className="px-1 py-0.5 rounded bg-[#FAFAFF] border border-[#DADDD8] font-mono text-[10px]">
                            ←
                          </kbd>{' '}
                          /{' '}
                          <kbd className="px-1 py-0.5 rounded bg-[#FAFAFF] border border-[#DADDD8] font-mono text-[10px]">
                            →
                          </kbd>{' '}
                          to switch videos
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </m.div>
            </div>
          </RadixDialog.Content>
        </RadixDialog.Portal>
      )}
    </RadixDialog.Root>
  )
}
