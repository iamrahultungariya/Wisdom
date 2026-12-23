export type HabitIllustrationId =
  | 'auto'
  | 'plank'
  | 'running'
  | 'walking'
  | 'pushups'
  | 'workout'
  | 'stretch'
  | 'reading'
  | 'meditation'
  | 'water'
  | 'focus'
  | 'sleep'
  | 'default'

export const HABIT_ILLUSTRATION_OPTIONS: ReadonlyArray<{
  value: HabitIllustrationId
  label: string
}> = [
  { value: 'auto', label: 'Auto (match name)' },
  { value: 'plank', label: 'Plank' },
  { value: 'running', label: 'Running' },
  { value: 'walking', label: 'Walking' },
  { value: 'pushups', label: 'Pushups' },
  { value: 'workout', label: 'Workout' },
  { value: 'stretch', label: 'Stretch / Yoga' },
  { value: 'reading', label: 'Reading' },
  { value: 'meditation', label: 'Meditation' },
  { value: 'water', label: 'Hydration' },
  { value: 'focus', label: 'Deep Focus' },
  { value: 'sleep', label: 'Sleep / Rest' },
  { value: 'default', label: 'Minimal Spark' },
]

export function resolveHabitIllustration(
  title: string,
  explicit?: string,
): Exclude<HabitIllustrationId, 'auto'> {
  if (explicit && explicit !== 'auto') {
    return explicit as Exclude<HabitIllustrationId, 'auto'>
  }
  const t = title.toLowerCase()
  if (/\bplank/.test(t)) return 'plank'
  if (/\b(push\s*-?\s*up|pushup|dips?)\b/.test(t)) return 'pushups'
  if (/\b(run|running|jog|sprint|cardio|marathon)/.test(t)) return 'running'
  if (/\b(walk|walking|steps|stroll|hike)/.test(t)) return 'walking'
  if (/\b(workout|gym|lift|weight|strength|exercise|train|squat|pullup)/.test(t))
    return 'workout'
  if (/\b(stretch|yoga|mobility|flex|surya|namaskar)/.test(t)) return 'stretch'
  if (/\b(read|reading|book|pages|journal|write|writing|study)/.test(t))
    return 'reading'
  if (/\b(meditat|breath|mindful|calm|pranayam|bhakti|jap|prayer)/.test(t))
    return 'meditation'
  if (/\b(water|hydrat|drink)/.test(t)) return 'water'
  if (/\b(sleep|nap|bed|rest|screen\s*off)/.test(t)) return 'sleep'
  if (/\b(focus|deep|code|coding|work|learn|practice)/.test(t)) return 'focus'
  return 'default'
}

export function HabitIllustration({
  title,
  illustration,
  className = '',
}: {
  title: string
  illustration?: string
  className?: string
}) {
  const kind = resolveHabitIllustration(title, illustration)

  return (
    <svg
      viewBox="0 0 120 72"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {kind === 'plank' && (
        <>
          <line x1="12" y1="56" x2="108" y2="56" strokeWidth="1.6" strokeDasharray="3 4" opacity="0.55" />
          <circle cx="90" cy="33" r="6" />
          <path d="M84 37 L54 41 L28 48" />
          <path d="M28 48 L22 55" />
          <path d="M80 38 L78 52 L92 52" />
          <path d="M86 38 L86 52" opacity="0.55" />
        </>
      )}

      {kind === 'pushups' && (
        <>
          <line x1="12" y1="56" x2="108" y2="56" strokeWidth="1.6" strokeDasharray="3 4" opacity="0.55" />
          <circle cx="92" cy="28" r="6" />
          <path d="M86 31 L56 38 L24 49" />
          <path d="M24 49 L19 55" />
          <path d="M82 33 L88 45 L88 55" />
          <path d="M74 35 L78 46 L76 55" opacity="0.55" />
          <path d="M56 26 L56 18 M52 22 L56 18 L60 22" strokeWidth="1.8" opacity="0.6" />
        </>
      )}

      {kind === 'running' && (
        <>
          <line x1="12" y1="60" x2="108" y2="60" strokeWidth="1.6" strokeDasharray="3 4" opacity="0.55" />
          <circle cx="72" cy="16" r="6" />
          <path d="M68 23 L58 38" />
          <path d="M65 27 L80 25 L88 19" />
          <path d="M65 27 L52 30 L46 37" />
          <path d="M58 38 L72 45 L70 58" />
          <path d="M58 38 L44 46 L34 44" />
          <path d="M22 30 L34 30 M18 38 L30 38" strokeWidth="1.8" opacity="0.5" />
        </>
      )}

      {kind === 'walking' && (
        <>
          <line x1="12" y1="60" x2="108" y2="60" strokeWidth="1.6" strokeDasharray="3 4" opacity="0.55" />
          <circle cx="62" cy="15" r="6" />
          <path d="M61 22 L58 39" />
          <path d="M60 26 L72 34 L76 38" />
          <path d="M60 26 L49 34 L46 40" />
          <path d="M58 39 L67 49 L70 59" />
          <path d="M58 39 L49 49 L44 58" />
        </>
      )}

      {kind === 'workout' && (
        <>
          <line x1="36" y1="36" x2="84" y2="36" strokeWidth="3" />
          <rect x="26" y="21" width="10" height="30" rx="3" />
          <rect x="18" y="26" width="8" height="20" rx="2" />
          <rect x="84" y="21" width="10" height="30" rx="3" />
          <rect x="94" y="26" width="8" height="20" rx="2" />
        </>
      )}

      {kind === 'stretch' && (
        <>
          <line x1="16" y1="59" x2="104" y2="59" strokeWidth="1.6" strokeDasharray="3 4" opacity="0.55" />
          <circle cx="60" cy="20" r="6" />
          <path d="M60 27 L60 44" />
          <path d="M60 31 L42 18 L35 12" />
          <path d="M60 31 L78 18 L85 12" />
          <path d="M60 44 L48 56" />
          <path d="M60 44 L72 56" />
        </>
      )}

      {kind === 'reading' && (
        <>
          <path d="M22 22 C36 18, 50 20, 60 28 C70 20, 84 18, 98 22 L98 54 C84 50, 70 52, 60 60 C50 52, 36 50, 22 54 Z" />
          <line x1="60" y1="28" x2="60" y2="60" strokeWidth="2" />
          <path d="M32 33 C40 31, 47 32, 52 35" strokeWidth="1.8" opacity="0.6" />
          <path d="M32 41 C40 39, 47 40, 52 43" strokeWidth="1.8" opacity="0.6" />
          <path d="M88 33 C80 31, 73 32, 68 35" strokeWidth="1.8" opacity="0.6" />
          <path d="M88 41 C80 39, 73 40, 68 43" strokeWidth="1.8" opacity="0.6" />
        </>
      )}

      {kind === 'meditation' && (
        <>
          <line x1="20" y1="58" x2="100" y2="58" strokeWidth="1.6" strokeDasharray="3 4" opacity="0.55" />
          <circle cx="60" cy="18" r="6" />
          <path d="M60 25 L60 43" />
          <path d="M60 30 L44 39 L38 49" />
          <path d="M60 30 L76 39 L82 49" />
          <path d="M40 53 C48 45, 72 45, 80 53 C72 56, 48 56, 40 53 Z" />
          <circle cx="60" cy="18" r="12" strokeWidth="1.4" opacity="0.35" />
        </>
      )}

      {kind === 'water' && (
        <>
          <path d="M60 12 C60 12 38 35 38 48 C38 59 48 64 60 64 C72 64 82 59 82 48 C82 35 60 12 60 12 Z" />
          <path d="M50 47 C50 53 54 57 59 57" strokeWidth="2" opacity="0.55" />
        </>
      )}

      {kind === 'focus' && (
        <>
          <circle cx="60" cy="36" r="22" strokeWidth="2" opacity="0.6" />
          <circle cx="60" cy="36" r="12" strokeWidth="2.2" />
          <circle cx="60" cy="36" r="3.5" fill="currentColor" stroke="none" />
          <line x1="60" y1="8" x2="60" y2="16" strokeWidth="2" />
          <line x1="60" y1="56" x2="60" y2="64" strokeWidth="2" />
          <line x1="32" y1="36" x2="40" y2="36" strokeWidth="2" />
          <line x1="80" y1="36" x2="88" y2="36" strokeWidth="2" />
        </>
      )}

      {kind === 'sleep' && (
        <>
          <path d="M68 16 A22 22 0 1 0 86 48 A17 17 0 1 1 68 16 Z" />
          <path d="M84 18 L86 23 L91 25 L86 27 L84 32 L82 27 L77 25 L82 23 Z" strokeWidth="1.6" />
          <circle cx="94" cy="38" r="1.8" fill="currentColor" stroke="none" />
        </>
      )}

      {kind === 'default' && (
        <>
          <path d="M60 14 L65 30 L81 35 L65 40 L60 56 L55 40 L39 35 L55 30 Z" />
          <circle cx="84" cy="20" r="3" opacity="0.55" />
          <circle cx="36" cy="50" r="2.5" opacity="0.45" />
        </>
      )}
    </svg>
  )
}
