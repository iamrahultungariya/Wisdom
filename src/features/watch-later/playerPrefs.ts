const PREFS_KEY = 'wisdom:player-prefs:v1'
const POSITIONS_KEY = 'wisdom:player-positions:v1'
const MAX_SAVED_POSITIONS = 100

export interface PlayerPrefs {
  volume: number
  muted: boolean
  playbackRate: number
}

const DEFAULT_PREFS: PlayerPrefs = {
  volume: 80,
  muted: false,
  playbackRate: 1,
}

export function loadPlayerPrefs(): PlayerPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS
  try {
    const raw = window.localStorage.getItem(PREFS_KEY)
    if (!raw) return DEFAULT_PREFS
    const parsed = JSON.parse(raw) as Partial<PlayerPrefs>
    const volume =
      typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
        ? Math.min(100, Math.max(0, Math.round(parsed.volume)))
        : DEFAULT_PREFS.volume
    const muted =
      typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_PREFS.muted
    const playbackRate =
      typeof parsed.playbackRate === 'number' &&
      [0.75, 1, 1.25, 1.5, 2].includes(parsed.playbackRate)
        ? parsed.playbackRate
        : DEFAULT_PREFS.playbackRate
    return { volume, muted, playbackRate }
  } catch {
    return DEFAULT_PREFS
  }
}

export function savePlayerPrefs(prefs: PlayerPrefs): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
  } catch {
    // Ignore storage quota errors
  }
}

interface SavedPositionEntry {
  sec: number
  updatedAt: number
}

function readPositionsMap(): Record<string, SavedPositionEntry> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(POSITIONS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, SavedPositionEntry>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function loadVideoPosition(videoKey: string): number {
  if (!videoKey) return 0
  const map = readPositionsMap()
  const entry = map[videoKey]
  if (!entry || typeof entry.sec !== 'number' || !Number.isFinite(entry.sec)) {
    return 0
  }
  return Math.max(0, entry.sec)
}

export function saveVideoPosition(videoKey: string, seconds: number): void {
  if (typeof window === 'undefined' || !videoKey) return
  try {
    const map = readPositionsMap()
    if (seconds <= 3) {
      delete map[videoKey]
    } else {
      map[videoKey] = { sec: Math.floor(seconds), updatedAt: Date.now() }
      const keys = Object.keys(map)
      if (keys.length > MAX_SAVED_POSITIONS) {
        keys
          .sort((a, b) => (map[a]?.updatedAt ?? 0) - (map[b]?.updatedAt ?? 0))
          .slice(0, keys.length - MAX_SAVED_POSITIONS)
          .forEach((k) => {
            delete map[k]
          })
      }
    }
    window.localStorage.setItem(POSITIONS_KEY, JSON.stringify(map))
  } catch {
    // Ignore storage quota errors
  }
}

export function formatPlaybackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const hrs = Math.floor(total / 3600)
  const mins = Math.floor((total % 3600) / 60)
  const secs = total % 60
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${mins}:${String(secs).padStart(2, '0')}`
}
