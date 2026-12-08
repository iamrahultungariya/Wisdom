import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRightIcon,
  InstagramIcon,
  PlayIcon,
  Volume2Icon,
  VolumeXIcon,
} from '../../components/icons/Icons'
import {
  getInstagramProxyUrl,
  resolveInstagramStream,
} from '../../lib/watchLaterMeta'
import { getInstagramEmbedUrl } from './watchLaterUtils'

interface InstagramReelPlayerProps {
  url: string
  title: string
  thumbnailUrl?: string
  onEnded?: () => void
}

type PlayerMode = 'loading' | 'native' | 'embed' | 'fallback'

const SPEED_OPTIONS = [1, 1.25, 1.5, 2] as const

export function InstagramReelPlayer({
  url,
  title,
  thumbnailUrl,
  onEnded,
}: InstagramReelPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [mode, setMode] = useState<PlayerMode>('loading')
  const [rawVideoUrl, setRawVideoUrl] = useState<string | null>(null)
  const [useProxy, setUseProxy] = useState(false)
  const [muted, setMuted] = useState(false)
  const [paused, setPaused] = useState(false)
  const [speedIdx, setSpeedIdx] = useState(0)
  const [loop, setLoop] = useState(true)

  const embedUrl = getInstagramEmbedUrl(url)

  useEffect(() => {
    let cancelled = false

    void resolveInstagramStream(url).then((resolved) => {
      if (cancelled) return
      if (resolved) {
        setRawVideoUrl(resolved)
        setMode('native')
      } else if (embedUrl) {
        setMode('embed')
      } else {
        setMode('fallback')
      }
    })

    return () => {
      cancelled = true
    }
  }, [url, embedUrl])

  useEffect(() => {
    const vid = videoRef.current
    if (!vid) return
    vid.playbackRate = SPEED_OPTIONS[speedIdx]
  }, [speedIdx, mode, useProxy])

  const activeSrc =
    rawVideoUrl && useProxy
      ? (getInstagramProxyUrl(rawVideoUrl) ?? rawVideoUrl)
      : rawVideoUrl

  function handleVideoError() {
    if (rawVideoUrl && !useProxy && getInstagramProxyUrl(rawVideoUrl)) {
      setUseProxy(true)
      return
    }
    if (embedUrl) {
      setMode('embed')
    } else {
      setMode('fallback')
    }
  }

  function togglePlayPause() {
    const vid = videoRef.current
    if (!vid) return
    if (vid.paused) {
      void vid.play()
      setPaused(false)
    } else {
      vid.pause()
      setPaused(true)
    }
  }

  function toggleMute() {
    const vid = videoRef.current
    if (!vid) return
    vid.muted = !muted
    setMuted(!muted)
  }

  function cycleSpeed() {
    setSpeedIdx((prev) => (prev + 1) % SPEED_OPTIONS.length)
  }

  return (
    <div className="relative w-full aspect-[9/16] max-h-[72dvh] max-w-[380px] mx-auto overflow-hidden rounded-[12px] bg-[#1C1C1C] flex items-center justify-center">
      {mode === 'loading' && (
        <div className="relative w-full h-full flex flex-col items-center justify-center gap-3 text-[#FAFAFF]">
          {thumbnailUrl && (
            <img
              src={thumbnailUrl}
              alt={title}
              className="absolute inset-0 w-full h-full object-cover opacity-35 blur-xs"
            />
          )}
          <div className="relative z-10 flex flex-col items-center gap-2">
            <div className="h-9 w-9 rounded-full border-2 border-[#FAFAFF]/30 border-t-[#FAFAFF] animate-spin" />
            <span className="text-xs font-medium text-[#FAFAFF]/90">
              Loading Reel...
            </span>
          </div>
        </div>
      )}

      {mode === 'native' && activeSrc && (
        <>
          <video
            ref={videoRef}
            key={activeSrc}
            src={activeSrc}
            poster={thumbnailUrl}
            autoPlay
            playsInline
            loop={loop}
            muted={muted}
            onClick={togglePlayPause}
            onPlay={() => setPaused(false)}
            onPause={() => setPaused(true)}
            onEnded={() => {
              if (!loop) onEnded?.()
            }}
            onError={handleVideoError}
            className="w-full h-full object-contain cursor-pointer bg-[#1C1C1C]"
          />

          {paused && (
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label="Resume reel"
              className="absolute inset-0 m-auto h-14 w-14 rounded-full bg-[#1C1C1C]/70 text-[#FAFAFF] flex items-center justify-center backdrop-blur-xs cursor-pointer"
            >
              <PlayIcon size={24} filled />
            </button>
          )}

          {/* Top-right native controls */}
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-10">
            <button
              type="button"
              onClick={cycleSpeed}
              title="Playback speed"
              className="px-2 py-1 rounded-full text-[11px] font-medium tabular-nums bg-[#1C1C1C]/75 text-[#FAFAFF] hover:bg-[#1C1C1C] backdrop-blur-xs cursor-pointer"
            >
              {SPEED_OPTIONS[speedIdx]}x
            </button>
            <button
              type="button"
              onClick={() => setLoop((v) => !v)}
              title={loop ? 'Looping on (click for auto-next)' : 'Auto-next on end'}
              className={`px-2 py-1 rounded-full text-[11px] font-medium backdrop-blur-xs cursor-pointer ${
                loop
                  ? 'bg-[#1C1C1C]/75 text-[#FAFAFF]'
                  : 'bg-[#FAFAFF] text-[#1C1C1C]'
              }`}
            >
              {loop ? 'Loop' : 'Auto-Next'}
            </button>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="h-7 w-7 rounded-full bg-[#1C1C1C]/75 text-[#FAFAFF] hover:bg-[#1C1C1C] flex items-center justify-center backdrop-blur-xs cursor-pointer"
            >
              {muted ? <VolumeXIcon size={14} /> : <Volume2Icon size={14} />}
            </button>
          </div>

          {embedUrl && (
            <button
              type="button"
              onClick={() => setMode('embed')}
              className="absolute bottom-2.5 left-2.5 px-2 py-1 rounded-full text-[11px] font-medium bg-[#1C1C1C]/70 text-[#FAFAFF]/85 hover:text-[#FAFAFF] backdrop-blur-xs cursor-pointer z-10"
            >
              Use IG Embed
            </button>
          )}
        </>
      )}

      {mode === 'embed' && embedUrl && (
        <div className="relative w-full h-full bg-[#FAFAFF]">
          <iframe
            key={embedUrl}
            src={embedUrl}
            title={title}
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
            className="w-full h-full border-0"
          />
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#1C1C1C]/80 text-[#FAFAFF] hover:bg-[#1C1C1C] backdrop-blur-xs"
          >
            <span>Open IG</span>
            <ArrowUpRightIcon size={11} />
          </a>
        </div>
      )}

      {mode === 'fallback' && (
        <div className="flex flex-col items-center justify-center gap-3 text-[#FAFAFF] p-6 text-center">
          <InstagramIcon size={32} />
          <div className="space-y-1">
            <p className="text-sm font-medium">Unable to embed this Reel</p>
            <p className="text-xs text-[#FAFAFF]/70">
              Private or restricted Reels can only be viewed on Instagram.
            </p>
          </div>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] text-xs font-medium bg-[#FAFAFF] text-[#1C1C1C] hover:bg-[#EEF0F2] transition-colors"
          >
            <span>Open on Instagram</span>
            <ArrowUpRightIcon size={13} />
          </a>
        </div>
      )}
    </div>
  )
}
