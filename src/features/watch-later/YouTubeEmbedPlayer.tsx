import { m } from 'framer-motion'
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import {
  ArrowUpRightIcon,
  PauseIcon,
  PlayIcon,
  YouTubeIcon,
} from '../../components/icons/Icons'
import { VideoControlBar } from './VideoControlBar'
import { useYouTubePlayer } from './useYouTubePlayer'
import { getYouTubeEmbedUrl } from './watchLaterUtils'

export interface YouTubePlayerHandle {
  togglePlay: () => void
  toggleMute: () => void
  adjustVolume: (delta: number) => void
  seekBy: (deltaSeconds: number) => void
  toggleFullscreen: () => void
}

interface YouTubeEmbedPlayerProps {
  videoId?: string
  url: string
  title: string
  isPortrait: boolean
  onEnded?: () => void
}

export const YouTubeEmbedPlayer = forwardRef<
  YouTubePlayerHandle,
  YouTubeEmbedPlayerProps
>(function YouTubeEmbedPlayer({ videoId, url, title, isPortrait, onEnded }, ref) {
  const containerRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [centerCue, setCenterCue] = useState<'play' | 'pause' | null>(null)
  const cueTimerRef = useRef<number | null>(null)

  const embedUrl = getYouTubeEmbedUrl(url, true)
  const videoKey = videoId || embedUrl || url

  const player = useYouTubePlayer({
    iframeRef,
    videoKey,
    embedUrl,
    onEnded,
  })

  const showCue = useCallback((cue: 'play' | 'pause') => {
    setCenterCue(cue)
    if (cueTimerRef.current !== null) {
      window.clearTimeout(cueTimerRef.current)
    }
    cueTimerRef.current = window.setTimeout(() => {
      setCenterCue(null)
    }, 520)
  }, [])

  useEffect(() => {
    return () => {
      if (cueTimerRef.current !== null) {
        window.clearTimeout(cueTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    function onFsChange() {
      setIsFullscreen(document.fullscreenElement === containerRef.current)
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    if (document.fullscreenElement === el) {
      void document.exitFullscreen()
    } else {
      void el.requestFullscreen?.()
    }
  }, [])

  const handleTogglePlay = useCallback(() => {
    const nextCue =
      player.status === 'playing' || player.status === 'buffering'
        ? 'pause'
        : 'play'
    player.togglePlay()
    showCue(nextCue)
  }, [player, showCue])

  useImperativeHandle(
    ref,
    () => ({
      togglePlay: handleTogglePlay,
      toggleMute: player.toggleMute,
      adjustVolume: player.adjustVolume,
      seekBy: player.seekBy,
      toggleFullscreen,
    }),
    [handleTogglePlay, player.adjustVolume, player.seekBy, player.toggleMute, toggleFullscreen],
  )

  if (!embedUrl || player.embedError) {
    return (
      <div
        className={`w-full flex flex-col items-center justify-center gap-3 bg-[#1C1C1C] text-[#FAFAFF] p-6 text-center rounded-[12px] border border-[#DADDD8] ${
          isPortrait ? 'aspect-[9/16] max-h-[70dvh]' : 'aspect-video'
        }`}
      >
        <YouTubeIcon size={32} />
        <div className="space-y-1 max-w-xs">
          <p className="text-sm font-medium">Playback blocked by YouTube</p>
          <p className="text-xs text-[#FAFAFF]/70">
            This video owner disabled embedded playback on external apps.
          </p>
        </div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] text-xs font-medium bg-[#FAFAFF] text-[#1C1C1C] hover:bg-[#EEF0F2] transition-colors"
        >
          <span>Open on YouTube</span>
          <ArrowUpRightIcon size={13} />
        </a>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-[12px] border border-[#DADDD8] bg-[#1C1C1C] flex flex-col ${
        isFullscreen
          ? 'h-full max-w-none rounded-none border-0'
          : isPortrait
            ? 'max-w-[380px] mx-auto'
            : ''
      }`}
    >
      {/* Video Stage */}
      <div
        className={`relative w-full bg-[#1C1C1C] ${
          isFullscreen
            ? 'flex-1 min-h-0'
            : isPortrait
              ? 'aspect-[9/16] max-h-[64dvh]'
              : 'aspect-video'
        }`}
      >
        <iframe
          ref={iframeRef}
          key={embedUrl}
          src={embedUrl}
          title={title}
          onLoad={player.subscribeToIframe}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="w-full h-full border-0 pointer-events-none"
        />

        {/* Click-capture surface so Wisdom handles Play/Pause & Fullscreen */}
        <div
          role="button"
          tabIndex={-1}
          aria-label={
            player.status === 'playing' ? 'Pause video' : 'Play video'
          }
          onClick={handleTogglePlay}
          onDoubleClick={toggleFullscreen}
          className="absolute inset-0 z-10 cursor-pointer flex items-center justify-center"
        >
          {centerCue && (
            <m.div
              key={centerCue}
              initial={{ opacity: 0.9, scale: 0.9 }}
              animate={{ opacity: 0, scale: 1.15 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="h-12 w-12 rounded-full bg-[#FAFAFF]/90 text-[#1C1C1C] flex items-center justify-center shadow-md pointer-events-none"
            >
              {centerCue === 'play' ? (
                <PlayIcon size={20} filled />
              ) : (
                <PauseIcon size={20} />
              )}
            </m.div>
          )}
        </div>
      </div>

      {/* Custom Wisdom Control Bar */}
      <VideoControlBar
        status={player.status}
        currentTime={player.currentTime}
        duration={player.duration}
        bufferedFraction={player.bufferedFraction}
        volume={player.volume}
        muted={player.muted}
        playbackRate={player.playbackRate}
        isFullscreen={isFullscreen}
        isPortrait={isPortrait}
        onTogglePlay={handleTogglePlay}
        onBeginSeek={player.beginSeek}
        onPreviewSeek={player.previewSeek}
        onCommitSeek={player.commitSeek}
        onSetVolume={player.setVolume}
        onToggleMute={player.toggleMute}
        onSetPlaybackRate={player.setPlaybackRate}
        onToggleFullscreen={toggleFullscreen}
      />
    </div>
  )
})
