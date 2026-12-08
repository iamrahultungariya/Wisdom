import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import {
  loadPlayerPrefs,
  loadVideoPosition,
  savePlayerPrefs,
  saveVideoPosition,
} from './playerPrefs'

export type YouTubePlayerStatus =
  | 'loading'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'buffering'
  | 'ended'

interface UseYouTubePlayerOptions {
  iframeRef: RefObject<HTMLIFrameElement | null>
  videoKey: string
  embedUrl: string | null
  onEnded?: () => void
}

export function useYouTubePlayer({
  iframeRef,
  videoKey,
  embedUrl,
  onEnded,
}: UseYouTubePlayerOptions) {
  const [status, setStatus] = useState<YouTubePlayerStatus>('loading')
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [bufferedFraction, setBufferedFraction] = useState(0)
  const [volume, setVolumeState] = useState(() => loadPlayerPrefs().volume)
  const [muted, setMutedState] = useState(() => loadPlayerPrefs().muted)
  const [playbackRate, setPlaybackRateState] = useState(
    () => loadPlayerPrefs().playbackRate,
  )
  const [embedError, setEmbedError] = useState(false)

  const seekingRef = useRef(false)
  const endedFiredRef = useRef(false)
  const lastSavedSecRef = useRef(0)
  const resumedRef = useRef(false)
  const onEndedRef = useRef(onEnded)
  onEndedRef.current = onEnded

  const postCommand = useCallback(
    (func: string, args: unknown[] = []) => {
      const win = iframeRef.current?.contentWindow
      if (!win) return
      win.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        'https://www.youtube-nocookie.com',
      )
    },
    [iframeRef],
  )

  const subscribeToIframe = useCallback(() => {
    const win = iframeRef.current?.contentWindow
    if (!win) return
    win.postMessage(
      JSON.stringify({ event: 'listening', id: 'wisdom-yt-player' }),
      'https://www.youtube-nocookie.com',
    )
  }, [iframeRef])

  useEffect(() => {
    setStatus('loading')
    setCurrentTime(0)
    setDuration(0)
    setBufferedFraction(0)
    setEmbedError(false)
    endedFiredRef.current = false
    resumedRef.current = false
    lastSavedSecRef.current = 0
  }, [embedUrl, videoKey])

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
          info?:
            | number
            | {
                playerState?: number
                currentTime?: number
                duration?: number
                videoLoadedFraction?: number
                volume?: number
                muted?: boolean
                playbackRate?: number
              }
        }

        if (payload.event === 'onError') {
          setEmbedError(true)
          return
        }

        if (payload.event === 'onReady') {
          const prefs = loadPlayerPrefs()
          postCommand('setVolume', [prefs.volume])
          postCommand(prefs.muted ? 'mute' : 'unMute')
          if (prefs.playbackRate !== 1) {
            postCommand('setPlaybackRate', [prefs.playbackRate])
          }
          if (!resumedRef.current) {
            resumedRef.current = true
            const savedSec = loadVideoPosition(videoKey)
            if (savedSec > 5) {
              postCommand('seekTo', [savedSec, true])
              setCurrentTime(savedSec)
            }
          }
          setStatus((prev) => (prev === 'loading' ? 'ready' : prev))
          return
        }

        const applyPlayerState = (stateCode: number | undefined) => {
          if (stateCode === undefined) return
          if (stateCode === 1) {
            endedFiredRef.current = false
            setStatus('playing')
          } else if (stateCode === 2) {
            setStatus('paused')
          } else if (stateCode === 3) {
            setStatus('buffering')
          } else if (stateCode === 0) {
            setStatus('ended')
            saveVideoPosition(videoKey, 0)
            if (!endedFiredRef.current) {
              endedFiredRef.current = true
              onEndedRef.current?.()
            }
          } else if (stateCode === 5 || stateCode === -1) {
            setStatus('ready')
          }
        }

        if (payload.event === 'onStateChange') {
          const code =
            typeof payload.info === 'number'
              ? payload.info
              : payload.info?.playerState
          applyPlayerState(code)
        }

        if (
          payload.event === 'infoDelivery' &&
          payload.info &&
          typeof payload.info === 'object'
        ) {
          const info = payload.info
          applyPlayerState(info.playerState)

          if (
            typeof info.duration === 'number' &&
            Number.isFinite(info.duration) &&
            info.duration > 0
          ) {
            setDuration(info.duration)
            if (!resumedRef.current) {
              resumedRef.current = true
              const savedSec = loadVideoPosition(videoKey)
              if (savedSec > 5 && savedSec < info.duration - 5) {
                postCommand('seekTo', [savedSec, true])
                setCurrentTime(savedSec)
              }
            }
          }

          if (
            !seekingRef.current &&
            typeof info.currentTime === 'number' &&
            Number.isFinite(info.currentTime)
          ) {
            setCurrentTime(info.currentTime)
            if (Math.abs(info.currentTime - lastSavedSecRef.current) >= 4) {
              lastSavedSecRef.current = info.currentTime
              saveVideoPosition(videoKey, info.currentTime)
            }
          }

          if (
            typeof info.videoLoadedFraction === 'number' &&
            Number.isFinite(info.videoLoadedFraction)
          ) {
            setBufferedFraction(
              Math.min(1, Math.max(0, info.videoLoadedFraction)),
            )
          }
        }
      } catch {
        // Ignore non-JSON postMessages
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [postCommand, videoKey])

  const play = useCallback(() => {
    postCommand('playVideo')
    setStatus('playing')
  }, [postCommand])

  const pause = useCallback(() => {
    postCommand('pauseVideo')
    setStatus('paused')
    saveVideoPosition(videoKey, currentTime)
  }, [postCommand, videoKey, currentTime])

  const togglePlay = useCallback(() => {
    if (status === 'playing' || status === 'buffering') {
      pause()
    } else {
      play()
    }
  }, [status, play, pause])

  const beginSeek = useCallback(() => {
    seekingRef.current = true
  }, [])

  const previewSeek = useCallback((seconds: number) => {
    setCurrentTime(Math.max(0, seconds))
  }, [])

  const commitSeek = useCallback(
    (seconds: number) => {
      const clamped = Math.max(0, duration > 0 ? Math.min(duration, seconds) : seconds)
      seekingRef.current = false
      setCurrentTime(clamped)
      postCommand('seekTo', [clamped, true])
      saveVideoPosition(videoKey, clamped)
    },
    [duration, postCommand, videoKey],
  )

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      const target = Math.max(
        0,
        duration > 0
          ? Math.min(duration, currentTime + deltaSeconds)
          : currentTime + deltaSeconds,
      )
      setCurrentTime(target)
      postCommand('seekTo', [target, true])
      saveVideoPosition(videoKey, target)
    },
    [currentTime, duration, postCommand, videoKey],
  )

  const setVolume = useCallback(
    (nextVolume: number) => {
      const clamped = Math.min(100, Math.max(0, Math.round(nextVolume)))
      const nextMuted = clamped === 0
      setVolumeState(clamped)
      setMutedState(nextMuted)
      postCommand('setVolume', [clamped])
      postCommand(nextMuted ? 'mute' : 'unMute')
      savePlayerPrefs({
        volume: clamped,
        muted: nextMuted,
        playbackRate,
      })
    },
    [playbackRate, postCommand],
  )

  const toggleMute = useCallback(() => {
    const nextMuted = !muted
    const nextVolume = !nextMuted && volume === 0 ? 50 : volume
    setMutedState(nextMuted)
    if (nextVolume !== volume) {
      setVolumeState(nextVolume)
      postCommand('setVolume', [nextVolume])
    }
    postCommand(nextMuted ? 'mute' : 'unMute')
    savePlayerPrefs({
      volume: nextVolume,
      muted: nextMuted,
      playbackRate,
    })
  }, [muted, playbackRate, postCommand, volume])

  const adjustVolume = useCallback(
    (delta: number) => {
      const base = muted ? 0 : volume
      setVolume(base + delta)
    },
    [muted, setVolume, volume],
  )

  const setPlaybackRate = useCallback(
    (rate: number) => {
      setPlaybackRateState(rate)
      postCommand('setPlaybackRate', [rate])
      savePlayerPrefs({
        volume,
        muted,
        playbackRate: rate,
      })
    },
    [muted, postCommand, volume],
  )

  return {
    status,
    currentTime,
    duration,
    bufferedFraction,
    volume,
    muted,
    playbackRate,
    embedError,
    subscribeToIframe,
    togglePlay,
    play,
    pause,
    beginSeek,
    previewSeek,
    commitSeek,
    seekBy,
    setVolume,
    toggleMute,
    adjustVolume,
    setPlaybackRate,
  }
}
