import { useEffect, useRef, useState } from 'react'
import { ArrowUpRightIcon, YouTubeIcon } from '../../components/icons/Icons'
import { getYouTubeEmbedUrl } from './watchLaterUtils'

interface YouTubeEmbedPlayerProps {
  url: string
  title: string
  isPortrait: boolean
  onEnded?: () => void
}

export function YouTubeEmbedPlayer({
  url,
  title,
  isPortrait,
  onEnded,
}: YouTubeEmbedPlayerProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [embedError, setEmbedError] = useState(false)
  const embedUrl = getYouTubeEmbedUrl(url, true)

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (
        event.origin !== 'https://www.youtube-nocookie.com' &&
        event.origin !== 'https://www.youtube.com'
      ) {
        return
      }
      if (typeof event.data !== 'string') return
      try {
        const payload = JSON.parse(event.data) as {
          event?: string
          info?: { playerState?: number } | number
        }
        if (
          payload.event === 'onStateChange' &&
          (payload.info === 0 ||
            (typeof payload.info === 'object' && payload.info?.playerState === 0))
        ) {
          onEnded?.()
        }
        if (
          payload.event === 'infoDelivery' &&
          typeof payload.info === 'object' &&
          payload.info?.playerState === 0
        ) {
          onEnded?.()
        }
        if (payload.event === 'onError') {
          setEmbedError(true)
        }
      } catch {
        // Ignore non-JSON postMessages
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [onEnded])

  function handleIframeLoad() {
    const win = iframeRef.current?.contentWindow
    if (!win) return
    // Subscribe to YouTube iframe API state updates
    win.postMessage(
      JSON.stringify({ event: 'listening', id: 'wisdom-yt-player' }),
      'https://www.youtube-nocookie.com',
    )
  }

  if (!embedUrl || embedError) {
    return (
      <div
        className={`w-full flex flex-col items-center justify-center gap-3 bg-[#1C1C1C] text-[#FAFAFF] p-6 text-center rounded-[10px] ${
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
      className={`relative w-full overflow-hidden rounded-[10px] bg-[#1C1C1C] ${
        isPortrait
          ? 'aspect-[9/16] max-h-[72dvh] mx-auto max-w-[380px]'
          : 'aspect-video'
      }`}
    >
      <iframe
        ref={iframeRef}
        key={embedUrl}
        src={embedUrl}
        title={title}
        onLoad={handleIframeLoad}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        className="w-full h-full border-0"
      />
    </div>
  )
}
