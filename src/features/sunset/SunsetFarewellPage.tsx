import type { User } from '@supabase/supabase-js'
import { AnimatePresence, m, type PanInfo } from 'framer-motion'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  LogOutIcon,
  MoonIcon,
  SunIcon,
} from '../../components/icons/Icons'
import { Button } from '../../components/ui/Button'
import { db } from '../../db/dexie'
import {
  getAuthRedirectUrl,
  getSupabaseClient,
  isSupabaseConfigured,
} from '../../lib/supabase'
import { APP_VERSION } from '../../lib/version'
import { useAppStore } from '../../store/useAppStore'
import {
  MehandiIcon,
  ScrollCraftIcon,
  SunsetHeroIllustration,
  WriterMdIcon,
} from './SunsetIllustration'

const CLOUD_TABLES = [
  'watch_later_playlists',
  'watch_later_items',
  'social_accounts',
  'posts',
  'transactions',
  'money_categories',
  'habits',
  'habit_logs',
  'schedule_blocks',
  'calendar_plans',
  'manifest_entries',
  'affirmations',
  'vision_boards',
  'vision_nodes',
  'vision_edges',
  'youtube_scripts',
  'push_subscriptions',
] as const

const OTHER_APPS = [
  {
    name: 'WriterMD',
    tag: 'Writing & Docs',
    description:
      'Clean, distraction-free Markdown writing workspace for notes, drafts, blogs, aur crisp documentation — speed aur clarity ke liye banaya gaya.',
    Icon: WriterMdIcon,
  },
  {
    name: 'ScrollCraft',
    tag: 'Creative Web',
    description:
      'Smooth scroll experiences, visual storytelling layouts, aur modern interactive web pages craft karne ke liye hamara creative studio tool.',
    Icon: ScrollCraftIcon,
  },
  {
    name: 'Mehandi by Dimple',
    tag: 'Mehandi Booking',
    description:
      'Bridal, festive aur custom mehandi designs dekhne aur easy slot booking karne ke liye direct booking platform.',
    Icon: MehandiIcon,
  },
] as const

const SLIDE_META = [
  { id: 'intro', label: 'Farewell' },
  { id: 'start', label: '01 · Shuruaat' },
  { id: 'truth', label: '02 · Sachchai' },
  { id: 'thanks', label: '03 · Dil Se' },
  { id: 'apps', label: '04 · Other Apps' },
  { id: 'export', label: '05 · Backup' },
] as const

const TOTAL_SLIDES = SLIDE_META.length
const EXPORT_SLIDE_INDEX = TOTAL_SLIDES - 1

const inputClass =
  'w-full h-11 px-3.5 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[8px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100'

function downloadJsonFile(payload: Record<string, unknown>, emailLabel: string) {
  const dateStamp = new Date().toISOString().slice(0, 10)
  const safeEmail = emailLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const filename = `wisdom-data-export-${safeEmail || 'backup'}-${dateStamp}.json`
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

async function readLocalIndexedDbSnapshot(): Promise<Record<string, unknown[]>> {
  const out: Record<string, unknown[]> = {}
  const tryRead = async (name: string, fn: () => Promise<unknown[]>) => {
    try {
      const rows = await fn()
      if (rows.length > 0) {
        out[name] = rows
      }
    } catch {
      // Table may have been removed in newer Dexie schema versions
    }
  }

  await Promise.all([
    tryRead('watch_later_playlists', () => db.watchLaterPlaylists.toArray()),
    tryRead('watch_later_items', () => db.watchLaterItems.toArray()),
    tryRead('social_accounts', () => db.socialAccounts.toArray()),
    tryRead('posts', () => db.posts.toArray()),
    tryRead('bhakti_notebooks', () => db.bhaktiNotebooks.toArray()),
  ])

  return out
}

const slideVariants = {
  enter: (direction: number) => ({
    x: direction >= 0 ? 48 : -48,
    opacity: 0,
    scale: 0.985,
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
  },
  exit: (direction: number) => ({
    x: direction >= 0 ? -48 : 48,
    opacity: 0,
    scale: 0.985,
  }),
}

export function SunsetFarewellPage() {
  const theme = useAppStore((s) => s.theme)
  const setTheme = useAppStore((s) => s.setTheme)
  const configured = isSupabaseConfigured()

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)

  const [[activeSlide, direction], setSlideState] = useState<[number, number]>([
    0, 0,
  ])

  const goToSlide = useCallback((nextIndex: number) => {
    setSlideState(([current]) => {
      const clamped = Math.max(0, Math.min(TOTAL_SLIDES - 1, nextIndex))
      if (clamped === current) return [current, 0]
      return [clamped, clamped > current ? 1 : -1]
    })
  }, [])

  const goNext = useCallback(() => {
    setSlideState(([current]) => {
      if (current >= TOTAL_SLIDES - 1) return [current, 0]
      return [current + 1, 1]
    })
  }, [])

  const goPrev = useCallback(() => {
    setSlideState(([current]) => {
      if (current <= 0) return [current, 0]
      return [current - 1, -1]
    })
  }, [])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.key === 'ArrowRight') goNext()
      if (e.key === 'ArrowLeft') goPrev()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goNext, goPrev])

  function handleDragEnd(
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) {
    if (info.offset.x < -65 || info.velocity.x < -400) {
      goNext()
    } else if (info.offset.x > 65 || info.velocity.x > 400) {
      goPrev()
    }
  }

  // Export state
  const [user, setUser] = useState<User | null>(null)
  const [authChecking, setAuthChecking] = useState(() => configured)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPasswordField, setShowPasswordField] = useState(false)
  const [busy, setBusy] = useState(false)
  const [magicLinkSent, setMagicLinkSent] = useState(false)
  const [exportDone, setExportDone] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    const supabase = getSupabaseClient()
    if (!supabase) return

    let active = true
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      const sessionUser = data.session?.user ?? null
      setUser(sessionUser)
      if (sessionUser?.email) {
        setEmail(sessionUser.email)
      }
      setAuthChecking(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return
        const sessionUser = session?.user ?? null
        setUser(sessionUser)
        if (sessionUser?.email) {
          setEmail(sessionUser.email)
        }
      },
    )

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  async function runExport(targetUser: User | null, requestedEmail: string) {
    setBusy(true)
    setErrorMsg(null)
    setExportDone(false)

    try {
      const cloudData: Record<string, unknown[]> = {}
      const supabase = getSupabaseClient()

      if (supabase && targetUser) {
        await Promise.all(
          CLOUD_TABLES.map(async (table) => {
            try {
              const { data, error } = await supabase
                .from(table)
                .select('*')
                .eq('user_id', targetUser.id)
              if (error) return
              if (Array.isArray(data) && data.length > 0) {
                cloudData[table] = data
              }
            } catch {
              // ignore missing/dropped tables
            }
          }),
        )
      }

      const localData = await readLocalIndexedDbSnapshot()

      const payload: Record<string, unknown> = {
        app: 'Wisdom',
        version: APP_VERSION,
        exportedAt: new Date().toISOString(),
        email: targetUser?.email ?? (requestedEmail.trim() || 'local-user'),
        source: targetUser ? 'cloud_and_local' : 'local_only',
        cloud: cloudData,
        local: localData,
      }

      const totalCloudRows = Object.values(cloudData).reduce(
        (sum, arr) => sum + arr.length,
        0,
      )
      const totalLocalRows = Object.values(localData).reduce(
        (sum, arr) => sum + arr.length,
        0,
      )

      downloadJsonFile(
        payload,
        targetUser?.email ?? (requestedEmail.trim() || 'local'),
      )
      setExportDone(true)

      if (totalCloudRows + totalLocalRows === 0) {
        toast.success(
          'Export file download ho gayi (is account me abhi koi saved records nahi mile).',
        )
      } else {
        toast.success(
          `Backup download ho gaya! (${totalCloudRows} cloud + ${totalLocalRows} local records)`,
        )
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Data export karne me error aaya. Please dubara try karo.'
      setErrorMsg(msg)
      toast.error(msg)
    } finally {
      setBusy(false)
    }
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault()
    setErrorMsg(null)
    setMagicLinkSent(false)

    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg('Please apna valid email address enter karo.')
      return
    }

    if (user && user.email?.toLowerCase() === trimmedEmail) {
      await runExport(user, trimmedEmail)
      return
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      await runExport(null, trimmedEmail)
      return
    }

    setBusy(true)
    try {
      if (showPasswordField && password.trim()) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        })
        if (error) {
          setErrorMsg(error.message)
          return
        }
        if (data.user) {
          setUser(data.user)
          await runExport(data.user, trimmedEmail)
        }
        return
      }

      const { error } = await supabase.auth.signInWithOtp({
        email: trimmedEmail,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: getAuthRedirectUrl('/'),
        },
      })

      if (error) {
        setErrorMsg(error.message)
        return
      }

      setMagicLinkSent(true)
      toast.success('Verification link bhej diya hai! Email check karo.')
    } finally {
      setBusy(false)
    }
  }

  async function handleSignOut() {
    const supabase = getSupabaseClient()
    if (!supabase) return
    await supabase.auth.signOut()
    setUser(null)
    setExportDone(false)
    setMagicLinkSent(false)
    setPassword('')
  }

  const emailMatchesSession =
    Boolean(user?.email) &&
    user!.email!.toLowerCase() === email.trim().toLowerCase()

  return (
    <div className="min-h-screen bg-[#FAFAFF] text-[#1C1C1C] flex flex-col">
      {/* Urgent Shutdown Notice Strip */}
      <div className="w-full bg-[#BE123C] text-[#FAFAFF] px-4 py-2 text-center text-xs font-medium">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span>
            ⚠️ <strong>Aaj raat saara data delete ho jaayega</strong> ·{' '}
            <strong>31st December</strong> ko pura project hamesha ke liye
            delete ho jaayega.
          </span>
          <button
            type="button"
            onClick={() => goToSlide(EXPORT_SLIDE_INDEX)}
            className="underline underline-offset-2 font-semibold hover:opacity-90 cursor-pointer"
          >
            Download Data Now →
          </button>
        </div>
      </div>

      {/* Minimal Header */}
      <header className="w-full max-w-4xl mx-auto px-5 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <m.span
            className="h-2.5 w-2.5 rounded-full bg-[#B45309]"
            animate={{ scale: [1, 1.25, 1], opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
          />
          <span className="text-sm font-semibold tracking-[-0.02em]">
            Wisdom
          </span>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border border-[#B45309]/30 bg-[#B45309]/10 text-[#B45309] tracking-wide">
            {APP_VERSION}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline text-[11px] font-medium text-[#575754] tabular-nums">
            {activeSlide + 1} / {TOTAL_SLIDES}
          </span>
          <button
            type="button"
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] border border-[#DADDD8] bg-[#EEF0F2] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#ECEBE4] transition-colors cursor-pointer"
          >
            {isDark ? <SunIcon size={14} /> : <MoonIcon size={14} />}
          </button>
        </div>
      </header>

      {/* Full-Width Interactive Story Slider */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-5 pb-8 flex flex-col justify-center gap-5">
        {/* Story Progress Bars */}
        <div
          className="grid gap-1.5"
          style={{
            gridTemplateColumns: `repeat(${TOTAL_SLIDES}, minmax(0, 1fr))`,
          }}
        >
          {SLIDE_META.map((slide, idx) => {
            const isPast = idx < activeSlide
            const isActive = idx === activeSlide
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => goToSlide(idx)}
                aria-label={`Go to slide ${slide.label}`}
                className="group py-1.5 cursor-pointer text-left"
              >
                <div className="h-1.5 w-full rounded-full bg-[#DADDD8] overflow-hidden">
                  <m.div
                    className={
                      isActive || isPast
                        ? 'h-full bg-[#B45309] rounded-full'
                        : 'h-full bg-transparent'
                    }
                    initial={false}
                    animate={{ width: isActive || isPast ? '100%' : '0%' }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
                <span
                  className={[
                    'hidden sm:block mt-1.5 text-[10px] font-medium truncate transition-colors',
                    isActive
                      ? 'text-[#1C1C1C]'
                      : 'text-[#575754]/70 group-hover:text-[#1C1C1C]',
                  ].join(' ')}
                >
                  {slide.label}
                </span>
              </button>
            )
          })}
        </div>

        {/* Slide Stage */}
        <div className="relative overflow-hidden rounded-[20px] border border-[#DADDD8] bg-[#ECEBE4]/65 surface-specular shadow-[0_12px_36px_rgba(28,28,28,0.06)] min-h-[470px] sm:min-h-[520px] flex flex-col">
          <AnimatePresence mode="wait" custom={direction}>
            <m.div
              key={activeSlide}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.18}
              onDragEnd={handleDragEnd}
              className="flex-1 p-6 sm:p-10 flex flex-col justify-between gap-6"
            >
              {/* Slide 0: Hero Farewell */}
              {activeSlide === 0 && (
                <div className="flex-1 flex flex-col justify-between gap-6">
                  <div className="space-y-3">
                    <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B45309]">
                      <span>Final Chapter</span>
                      <span className="h-1 w-1 rounded-full bg-[#B45309]" />
                      <span>{APP_VERSION}</span>
                    </div>
                    <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.035em] leading-[1.08] text-[#1C1C1C]">
                      Har suraj dhalta hai,
                      <br />
                      <span className="text-[#575754]">
                        taaki koi naya subah laa sake.
                      </span>
                    </h1>
                    <p className="text-sm sm:text-base text-[#1C1C1C]/85 max-w-2xl leading-relaxed">
                      <strong>Aaj raat saara data udd jaayega</strong> aur{' '}
                      <strong>31st December</strong> ko Wisdom project hamesha
                      ke liye delete ho jaayega. Swipe ya Next click karke
                      hamari final story padhein aur apna backup save karein.
                    </p>
                  </div>

                  <SunsetHeroIllustration />
                </div>
              )}

              {/* Slide 1: Shuruaat */}
              {activeSlide === 1 && (
                <div className="flex-1 flex flex-col justify-center gap-6 max-w-2xl mx-auto text-left">
                  <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#B45309]/25 bg-[#B45309]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#B45309]">
                    01 · Shuruaat
                  </div>
                  <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] leading-tight text-[#1C1C1C]">
                    Ek chota sa sapna — bina shor-sharabe ka space.
                  </h2>
                  <p className="text-base sm:text-lg leading-relaxed text-[#1C1C1C]/85">
                    Jab humne <strong>Wisdom</strong> start kiya tha, tab dimag
                    me sirf ek hi baat thi: life ke saare important hisse —
                    daily schedule, habits, money ledger, bhakti, aur watch
                    later — ek shaant aur honest jagah pe mil jayein.
                  </p>
                  <p className="text-sm sm:text-base leading-relaxed text-[#575754]">
                    Bina ads, bina clutter, bina kisi algorithm ke. Har screen
                    aur har interaction dil se banaya tha ki aapko apni life
                    organize karne me thoda sukoon mile.
                  </p>
                </div>
              )}

              {/* Slide 2: Sachchai */}
              {activeSlide === 2 && (
                <div className="flex-1 flex flex-col justify-center gap-6 max-w-2xl mx-auto">
                  <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#BE123C]/25 bg-[#BE123C]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#BE123C]">
                    02 · Sachchai
                  </div>
                  <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] leading-tight text-[#1C1C1C]">
                    Maintenance, low users aur survival.
                  </h2>
                  <p className="text-base sm:text-lg leading-relaxed text-[#1C1C1C]/85">
                    Har product ki zindagi me ek sachcha mod aata hai. Itne
                    saare modules ko akele continuously maintain karna, bugs fix
                    karna, aur server/database bills chalana bahut mushkil ho
                    gaya tha.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-3 pt-1">
                    <div className="rounded-xl border border-[#DADDD8] bg-[#FAFAFF] p-4 space-y-1">
                      <div className="text-xs font-semibold text-[#1C1C1C]">
                        Maintenance Issues
                      </div>
                      <p className="text-xs text-[#575754] leading-relaxed">
                        Akele 8+ modules ko update aur bug-free rakhna possible
                        nahi raha.
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#DADDD8] bg-[#FAFAFF] p-4 space-y-1">
                      <div className="text-xs font-semibold text-[#1C1C1C]">
                        Low Active Users
                      </div>
                      <p className="text-xs text-[#575754] leading-relaxed">
                        Jitne logon ke liye socha tha, utna reach nahi mil
                        paaya.
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#DADDD8] bg-[#FAFAFF] p-4 space-y-1">
                      <div className="text-xs font-semibold text-[#1C1C1C]">
                        Survival &amp; Focus
                      </div>
                      <p className="text-xs text-[#575754] leading-relaxed">
                        Energy unhi apps pe lagani hai jo sach me grow kar rahe
                        hain.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Slide 3: Dil Se */}
              {activeSlide === 3 && (
                <div className="flex-1 flex flex-col justify-center gap-6 max-w-2xl mx-auto">
                  <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#B45309]/25 bg-[#B45309]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#B45309]">
                    03 · Dil Se Shukriya
                  </div>
                  <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] leading-tight text-[#1C1C1C]">
                    Jo kuch bhi tha, aapke bharose ki wajah se tha.
                  </h2>
                  <p className="text-base sm:text-lg leading-relaxed text-[#1C1C1C]/85">
                    Chahe aapne is app ko sirf ek din khola ho ya mahinon tak
                    apni daily routine me rakha ho — aapne hamare kaam ko
                    meaning diya. Failures bhi sikha ke jaati hain, aur Wisdom
                    ne humein bahut kuch sikhaya.
                  </p>
                  <div className="rounded-2xl border border-[#BE123C]/25 bg-[#BE123C]/10 p-5 space-y-1.5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#BE123C]">
                      Final Timeline
                    </div>
                    <p className="text-sm text-[#1C1C1C] leading-relaxed">
                      • <strong>Aaj raat:</strong> Saara saved data permanently
                      delete ho jaayega.
                      <br />• <strong>31st December:</strong> Pura Wisdom
                      project hamesha ke liye delete ho jaayega.
                    </p>
                  </div>
                  <p className="text-sm text-[#575754]">
                    Dil se shukriya —{' '}
                    <span className="font-semibold text-[#1C1C1C]">
                      Rahul &amp; Team Wisdom
                    </span>
                  </p>
                </div>
              )}

              {/* Slide 4: Other Apps */}
              {activeSlide === 4 && (
                <div className="flex-1 flex flex-col justify-center gap-6">
                  <div className="space-y-2">
                    <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#1D4ED8]/25 bg-[#1D4ED8]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                      04 · Hamare Doosre Apps
                    </div>
                    <h2 className="text-2xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#1C1C1C]">
                      Wisdom band ho raha hai, building nahi.
                    </h2>
                    <p className="text-sm sm:text-base text-[#575754] max-w-2xl">
                      Ye hamare active projects hain jo abhi live hain aur grow
                      kar rahe hain — inhe zaroor try karein:
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    {OTHER_APPS.map((app) => {
                      const Icon = app.Icon
                      return (
                        <m.div
                          key={app.name}
                          whileHover={{ y: -4 }}
                          transition={{ duration: 0.2 }}
                          className="surface-specular flex flex-col justify-between rounded-2xl border border-[#DADDD8] bg-[#FAFAFF] p-6 space-y-5 shadow-[0_6px_20px_rgba(28,28,28,0.04)]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#DADDD8] bg-[#EEF0F2] text-[#1C1C1C]">
                              <Icon />
                            </span>
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#ECEBE4] border border-[#DADDD8] text-[#575754]">
                              {app.tag}
                            </span>
                          </div>
                          <div className="space-y-2">
                            <h3 className="text-lg font-semibold tracking-[-0.02em] text-[#1C1C1C]">
                              {app.name}
                            </h3>
                            <p className="text-xs sm:text-sm leading-relaxed text-[#575754]">
                              {app.description}
                            </p>
                          </div>
                        </m.div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Slide 5: Export Data */}
              {activeSlide === 5 && (
                <div className="flex-1 flex flex-col justify-center gap-5 max-w-xl w-full mx-auto">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-2 rounded-full border border-[#BE123C]/25 bg-[#BE123C]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#BE123C]">
                        05 · Last Chance Backup
                      </div>
                      <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#1C1C1C]">
                        Apna Data Download Karo
                      </h2>
                      <p className="text-xs sm:text-sm text-[#575754] leading-relaxed">
                        <strong>Aaj raat data udd jaayega.</strong> Apna email
                        daalke abhi apni copy save kar lijiye.
                      </p>
                    </div>
                    {user && (
                      <button
                        type="button"
                        onClick={() => void handleSignOut()}
                        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#575754] hover:text-[#1C1C1C] px-2.5 py-1.5 rounded-[6px] border border-[#DADDD8] bg-[#FAFAFF] cursor-pointer"
                      >
                        <LogOutIcon size={12} />
                        Sign out
                      </button>
                    )}
                  </div>

                  <form
                    onSubmit={(e) => void handleFormSubmit(e)}
                    className="rounded-2xl border border-[#DADDD8] bg-[#FAFAFF] p-5 sm:p-6 space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="export-email"
                        className="block text-xs font-medium text-[#1C1C1C] mb-1.5"
                      >
                        Email address
                      </label>
                      <input
                        id="export-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value)
                          setMagicLinkSent(false)
                          setErrorMsg(null)
                        }}
                        placeholder="aapka@email.com"
                        className={inputClass}
                      />
                    </div>

                    {configured && !emailMatchesSession && showPasswordField && (
                      <div>
                        <label
                          htmlFor="export-password"
                          className="block text-xs font-medium text-[#1C1C1C] mb-1.5"
                        >
                          Password
                        </label>
                        <input
                          id="export-password"
                          type="password"
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Account password"
                          className={inputClass}
                        />
                      </div>
                    )}

                    {errorMsg && (
                      <div className="rounded-[8px] border border-[#BE123C]/25 bg-[#BE123C]/10 px-3.5 py-2.5 text-xs text-[#BE123C]">
                        {errorMsg}
                      </div>
                    )}

                    {magicLinkSent && (
                      <div className="rounded-[8px] border border-[#15803D]/25 bg-[#15803D]/10 px-3.5 py-2.5 text-xs text-[#15803D]">
                        Humne <strong>{email}</strong> pe ek verification link
                        bhej diya hai. Us link pe click karke wapas yahan aao,
                        phir seedha apna data download kar pao ge.
                      </div>
                    )}

                    {exportDone && (
                      <div className="flex items-center gap-2 rounded-[8px] border border-[#15803D]/25 bg-[#15803D]/10 px-3.5 py-2.5 text-xs text-[#15803D]">
                        <CheckIcon size={14} className="shrink-0" />
                        <span>Aapki JSON backup file download ho chuki hai.</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        disabled={busy || authChecking}
                        className="flex-1 sm:flex-none justify-center"
                      >
                        <DownloadIcon size={14} />
                        <span>
                          {busy
                            ? 'Preparing...'
                            : !configured || emailMatchesSession
                              ? 'Download My Data (.json)'
                              : showPasswordField
                                ? 'Verify & Download'
                                : 'Send Verification Link'}
                        </span>
                      </Button>

                      {configured && !emailMatchesSession && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowPasswordField((v) => !v)
                            setErrorMsg(null)
                            setMagicLinkSent(false)
                          }}
                          className="text-xs font-medium text-[#575754] hover:text-[#1C1C1C] underline underline-offset-4 px-2 py-2 cursor-pointer"
                        >
                          {showPasswordField
                            ? 'Use email link instead'
                            : 'Use password instead'}
                        </button>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#DADDD8] flex flex-wrap items-center justify-between gap-2 text-xs text-[#575754]">
                      <span>Sirf is browser ka saved data chahiye?</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void runExport(null, email)}
                        className="font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        Download Local Browser Data →
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </m.div>
          </AnimatePresence>

          {/* Slider Controls Bar */}
          <div className="px-6 sm:px-10 py-4 border-t border-[#DADDD8] bg-[#FAFAFF]/80 flex items-center justify-between gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={goPrev}
              disabled={activeSlide === 0}
              className="disabled:opacity-40"
            >
              <ChevronLeftIcon size={14} />
              <span>Previous</span>
            </Button>

            <span className="text-[11px] font-medium text-[#575754]">
              {SLIDE_META[activeSlide]?.label}
              <span className="hidden sm:inline"> · Swipe or use ← → keys</span>
            </span>

            {activeSlide < TOTAL_SLIDES - 1 ? (
              <Button variant="primary" size="sm" onClick={goNext}>
                <span>Next</span>
                <ChevronRightIcon size={14} />
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => goToSlide(0)}
              >
                <span>Start Over</span>
              </Button>
            )}
          </div>
        </div>
      </main>

      <footer className="w-full max-w-4xl mx-auto px-5 pb-6 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#575754]">
        <span>Wisdom · {APP_VERSION} · Sunset Edition</span>
        <span>31st Dec ko hamesha ke liye alvida ✦</span>
      </footer>
    </div>
  )
}
