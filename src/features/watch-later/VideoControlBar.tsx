import { useRef, useState } from 'react'
import {
  MaximizeIcon,
  MinimizeIcon,
  PauseIcon,
  PlayIcon,
  Volume1Icon,
  Volume2Icon,
  VolumeXIcon,
} from '../../components/icons/Icons'
import { formatPlaybackTime } from './playerPrefs'
import type { YouTubePlayerStatus } from './useYouTubePlayer'

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2]

interface VideoControlBarProps {
  status: YouTubePlayerStatus
  currentTime: number
  duration: number
  bufferedFraction: number
  volume: number
  muted: boolean
  playbackRate: number
  isFullscreen: boolean
  isPortrait?: boolean
  onTogglePlay: () => void
  onBeginSeek: () => void
  onPreviewSeek: (seconds: number) => void
  onCommitSeek: (seconds: number) => void
  onSetVolume: (volume: number) => void
  onToggleMute: () => void
  onSetPlaybackRate: (rate: number) => void
  onToggleFullscreen: () => void
}

export function VideoControlBar({
  status,
  currentTime,
  duration,
  bufferedFraction,
  volume,
  muted,
  playbackRate,
  isFullscreen,
  isPortrait = false,
  onTogglePlay,
  onBeginSeek,
  onPreviewSeek,
  onCommitSeek,
  onSetVolume,
  onToggleMute,
  onSetPlaybackRate,
  onToggleFullscreen,
}: VideoControlBarProps) {
  const scrubberRef = useRef<HTMLDivElement>(null)
  const volumeRef = useRef<HTMLDivElement>(null)
  const [hoverPercent, setHoverPercent] = useState<number | null>(null)
  const [draggingSeek, setDraggingSeek] = useState(false)
  const [draggingVolume, setDraggingVolume] = useState(false)
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false)

  const isPlaying = status === 'playing' || status === 'buffering'
  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0
  const bufferedPercent = Math.min(100, Math.max(0, bufferedFraction * 100))
  const effectiveVolume = muted ? 0 : volume

  function getPercentFromClientX(
    el: HTMLDivElement | null,
    clientX: number,
  ): number {
    if (!el) return 0
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0) return 0
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
  }

  function handleScrubPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (duration <= 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setDraggingSeek(true)
    onBeginSeek()
    const pct = getPercentFromClientX(scrubberRef.current, e.clientX)
    onPreviewSeek(pct * duration)
  }

  function handleScrubPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (duration <= 0) return
    const pct = getPercentFromClientX(scrubberRef.current, e.clientX)
    setHoverPercent(pct * 100)
    if (draggingSeek) {
      onPreviewSeek(pct * duration)
    }
  }

  function handleScrubPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingSeek) return
    e.currentTarget.releasePointerCapture(e.pointerId)
    setDraggingSeek(false)
    const pct = getPercentFromClientX(scrubberRef.current, e.clientX)
    onCommitSeek(pct * duration)
  }

  function handleVolumePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    setDraggingVolume(true)
    const pct = getPercentFromClientX(volumeRef.current, e.clientX)
    onSetVolume(pct * 100)
  }

  function handleVolumePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingVolume) return
    const pct = getPercentFromClientX(volumeRef.current, e.clientX)
    onSetVolume(pct * 100)
  }

  function handleVolumePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingVolume) return
    e.currentTarget.releasePointerCapture(e.pointerId)
    setDraggingVolume(false)
  }

  function renderVolumeIcon() {
    if (muted || volume === 0) return <VolumeXIcon size={15} />
    if (volume < 50) return <Volume1Icon size={15} />
    return <Volume2Icon size={15} />
  }

  const hoverTime =
    hoverPercent !== null && duration > 0
      ? formatPlaybackTime((hoverPercent / 100) * duration)
      : null

  return (
    <div
      className="relative bg-[#EEF0F2] border-t border-[#DADDD8] surface-specular select-none"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Scrubber Track */}
      <div
        ref={scrubberRef}
        role="slider"
        tabIndex={0}
        aria-label="Seek video"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(currentTime)}
        onPointerDown={handleScrubPointerDown}
        onPointerMove={handleScrubPointerMove}
        onPointerUp={handleScrubPointerUp}
        onPointerLeave={() => {
          if (!draggingSeek) setHoverPercent(null)
        }}
        onKeyDown={(e) => {
          if (duration <= 0) return
          if (e.key === 'ArrowRight') {
            e.preventDefault()
            onCommitSeek(currentTime + 5)
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault()
            onCommitSeek(currentTime - 5)
          }
        }}
        className="group/scrub relative h-3.5 w-full flex items-center cursor-pointer px-3 pt-1"
      >
        {/* Hover timestamp pill */}
        {hoverTime !== null && hoverPercent !== null && (
          <div
            className="pointer-events-none absolute -top-7 -translate-x-1/2 px-1.5 py-0.5 rounded-[4px] bg-[#1C1C1C] text-[#FAFAFF] text-[10px] font-medium tabular-nums shadow-sm"
            style={{ left: `clamp(24px, ${hoverPercent}%, calc(100% - 24px))` }}
          >
            {hoverTime}
          </div>
        )}

        <div className="relative w-full h-1 group-hover/scrub:h-1.5 transition-all duration-100 rounded-full bg-[#DADDD8] overflow-visible">
          {/* Buffered */}
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-[#575754]/25 transition-[width] duration-150"
            style={{ width: `${bufferedPercent}%` }}
          />
          {/* Played */}
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-[#1C1C1C]"
            style={{ width: `${progressPercent}%` }}
          />
          {/* Thumb */}
          <div
            className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3 w-3 rounded-full bg-[#1C1C1C] ring-2 ring-[#FAFAFF] transition-opacity duration-100 ${
              draggingSeek
                ? 'opacity-100 scale-110'
                : 'opacity-0 group-hover/scrub:opacity-100'
            }`}
            style={{ left: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Controls Row */}
      <div className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-1">
        {/* Left: Play/Pause + Time + Volume */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            className={`h-8 w-8 inline-flex items-center justify-center rounded-[6px] bg-[#1C1C1C] text-[#FAFAFF] hover:bg-[#2F2F2F] transition-colors cursor-pointer shrink-0 ${
              status === 'buffering' ? 'animate-pulse' : ''
            }`}
          >
            {isPlaying ? <PauseIcon size={14} /> : <PlayIcon size={14} filled />}
          </button>

          <span className="text-[11px] sm:text-xs font-medium text-[#575754] tabular-nums whitespace-nowrap">
            <span className="text-[#1C1C1C]">
              {formatPlaybackTime(currentTime)}
            </span>
            <span className="mx-1 text-[#575754]/60">/</span>
            <span>{duration > 0 ? formatPlaybackTime(duration) : '--:--'}</span>
          </span>

          {/* Volume Controller */}
          <div
            className="flex items-center gap-1.5 ml-1"
            onWheel={(e) => {
              e.preventDefault()
              const delta = e.deltaY < 0 ? 5 : -5
              onSetVolume(effectiveVolume + delta)
            }}
          >
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'}
              title={
                muted || volume === 0
                  ? 'Unmute (M)'
                  : `Mute (${effectiveVolume}%) (M)`
              }
              className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#ECEBE4] transition-colors cursor-pointer shrink-0"
            >
              {renderVolumeIcon()}
            </button>

            {!isPortrait && (
              <div
                ref={volumeRef}
                role="slider"
                tabIndex={0}
                aria-label="Volume"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={effectiveVolume}
                onPointerDown={handleVolumePointerDown}
                onPointerMove={handleVolumePointerMove}
                onPointerUp={handleVolumePointerUp}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                    e.preventDefault()
                    onSetVolume(effectiveVolume + 5)
                  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                    e.preventDefault()
                    onSetVolume(effectiveVolume - 5)
                  }
                }}
                className="hidden sm:flex items-center w-16 h-6 cursor-pointer group/vol"
              >
                <div className="relative w-full h-1.5 rounded-full bg-[#DADDD8]">
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-[#1C1C1C]"
                    style={{ width: `${effectiveVolume}%` }}
                  />
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full bg-[#1C1C1C] ring-2 ring-[#FAFAFF] opacity-0 group-hover/vol:opacity-100 transition-opacity"
                    style={{ left: `${effectiveVolume}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Speed + Fullscreen */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => setSpeedMenuOpen((v) => !v)}
              aria-label="Playback speed"
              title="Playback speed"
              className="h-7 px-2 inline-flex items-center justify-center rounded-[6px] text-[11px] font-medium tabular-nums bg-[#FAFAFF] text-[#1C1C1C] border border-[#DADDD8] hover:bg-[#ECEBE4] transition-colors cursor-pointer"
            >
              {playbackRate}x
            </button>

            {speedMenuOpen && (
              <div
                className="absolute bottom-full right-0 mb-1.5 p-1 rounded-[8px] bg-[#FAFAFF] border border-[#DADDD8] shadow-[0_8px_24px_rgba(28,28,28,0.12)] flex flex-col gap-0.5 z-20 min-w-[68px]"
                onMouseLeave={() => setSpeedMenuOpen(false)}
              >
                {SPEED_OPTIONS.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => {
                      onSetPlaybackRate(rate)
                      setSpeedMenuOpen(false)
                    }}
                    className={`px-2 py-1 rounded-[5px] text-[11px] font-medium tabular-nums text-left cursor-pointer transition-colors ${
                      playbackRate === rate
                        ? 'bg-[#1C1C1C] text-[#FAFAFF]'
                        : 'text-[#1C1C1C] hover:bg-[#EEF0F2]'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            title={isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}
            className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#ECEBE4] transition-colors cursor-pointer"
          >
            {isFullscreen ? <MinimizeIcon size={14} /> : <MaximizeIcon size={14} />}
          </button>
        </div>
      </div>
    </div>
  )
}
