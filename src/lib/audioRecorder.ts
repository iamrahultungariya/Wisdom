export interface AudioRecorderSession {
  stop: () => Promise<{ blob: Blob; durationMs: number; mimeType: string }>
  cancel: () => void
}

export function isAudioRecordingSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  )
}

function pickSupportedMimeType(): string {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ]
  for (const type of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) {
      return type
    }
  }
  return ''
}

export async function startAudioRecording(): Promise<AudioRecorderSession> {
  if (!isAudioRecordingSupported()) {
    throw new Error('Audio recording is not supported in this browser.')
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const mimeType = pickSupportedMimeType()
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType })
    : new MediaRecorder(stream)

  const chunks: BlobPart[] = []
  const startedAt = Date.now()
  let cancelled = false

  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data)
    }
  }

  const stopTracks = () => {
    for (const track of stream.getTracks()) {
      track.stop()
    }
  }

  recorder.start(250)

  return {
    stop: () =>
      new Promise((resolve, reject) => {
        recorder.onstop = () => {
          stopTracks()
          if (cancelled) {
            reject(new Error('Recording cancelled'))
            return
          }
          const finalType = recorder.mimeType || mimeType || 'audio/webm'
          const blob = new Blob(chunks, { type: finalType })
          resolve({
            blob,
            durationMs: Math.max(500, Date.now() - startedAt),
            mimeType: finalType,
          })
        }
        recorder.onerror = () => {
          stopTracks()
          reject(new Error('Audio recording failed'))
        }
        if (recorder.state !== 'inactive') {
          recorder.stop()
        } else {
          stopTracks()
        }
      }),
    cancel: () => {
      cancelled = true
      if (recorder.state !== 'inactive') {
        recorder.stop()
      } else {
        stopTracks()
      }
    },
  }
}
