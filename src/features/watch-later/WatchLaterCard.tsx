import { useState } from 'react'
import {
  ArrowUpRightIcon,
  CheckIcon,
  EditIcon,
  InstagramIcon,
  PinterestIcon,
  PlayIcon,
  ScheduleIcon,
  TrashIcon,
  XPlatformIcon,
  YouTubeIcon,
} from '../../components/icons/Icons'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import type { WatchLaterItem, WatchLaterPlaylist } from '../../types/domain'
import { isPortraitMedia } from './watchLaterUtils'

interface WatchLaterCardProps {
  item: WatchLaterItem
  playlist?: WatchLaterPlaylist
  onPlay: () => void
  onToggleWatched: () => void
  onSchedule: () => void
  onEdit: () => void
  onDelete: () => void
}

export function WatchLaterCard({
  item,
  playlist,
  onPlay,
  onToggleWatched,
  onSchedule,
  onEdit,
  onDelete,
}: WatchLaterCardProps) {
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
      <button
        type="button"
        onClick={onPlay}
        aria-label={`Watch ${item.title} in app`}
        className={`relative block w-full text-left overflow-hidden group cursor-pointer ${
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
            ) : item.platform === 'instagram' ? (
              <InstagramIcon size={26} />
            ) : item.platform === 'x' ? (
              <XPlatformIcon size={26} />
            ) : (
              <PinterestIcon size={26} />
            )}
            <span className="text-[11px] font-medium">
              {item.platform === 'youtube'
                ? /\/shorts\//i.test(item.url)
                  ? 'YouTube Short'
                  : 'YouTube Video'
                : item.platform === 'instagram'
                  ? 'Instagram Reel'
                  : item.platform === 'x'
                    ? 'X Post'
                    : 'Pinterest Pin'}
            </span>
          </div>
        )}

        {/* Platform pill */}
        <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#1C1C1C]/85 text-[#FAFAFF] backdrop-blur-xs">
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
            {item.platform === 'youtube'
              ? 'YouTube'
              : item.platform === 'instagram'
                ? 'Reel'
                : item.platform === 'x'
                  ? 'X'
                  : 'Pin'}
          </span>
        </span>

        {/* Duration pill */}
        {item.duration && (
          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-[4px] text-[11px] font-medium tabular-nums bg-[#1C1C1C]/85 text-[#FAFAFF]">
            {item.duration}
          </span>
        )}

        {/* Hover Play overlay */}
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#1C1C1C]/0 group-hover:bg-[#1C1C1C]/25 transition-colors duration-150">
          <span className="h-11 w-11 rounded-full bg-[#1C1C1C]/85 text-[#FAFAFF] flex items-center justify-center shadow-md opacity-90 sm:opacity-0 sm:group-hover:opacity-100 scale-95 group-hover:scale-100 transition-all duration-150">
            <PlayIcon size={18} filled />
          </span>
        </span>

        {item.watched && (
          <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#388E3C] text-[#FAFAFF]">
            <CheckIcon size={11} />
            <span>Watched</span>
          </span>
        )}
      </button>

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
              onClick={onSchedule}
              title="Schedule time-block"
              className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#EEF0F2] transition-colors cursor-pointer"
            >
              <ScheduleIcon size={14} />
            </button>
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
