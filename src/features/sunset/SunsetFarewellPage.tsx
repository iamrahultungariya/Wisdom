import type { User } from '@supabase/supabase-js'
import { m } from 'framer-motion'
import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  CheckIcon,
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

const STORY_CHAPTERS = [
  {
    number: '01',
    label: 'Shuruaat',
    title: 'Ek chota sa sapna — bina shor-sharabe ka space',
    body: 'Jab humne Wisdom start kiya tha, tab dimag me sirf ek hi baat thi: life ke saare important hisse — daily schedule, habits, money ledger, bhakti, aur watch later — ek shaant aur honest jagah pe mil jayein. Bina ads, bina clutter, bina kisi algorithm ke.',
  },
  {
    number: '02',
    label: 'Sachchai',
    title: 'Kyun band karna pada? Maintenance, low users aur survival',
    body: 'Har product ki zindagi me ek sachcha mod aata hai. Itne saare modules (market, habits, manifest, calendar, money, watch later) ko akele continuously maintain karna, bugs fix karna, aur database/server bills chalana bahut mushkil ho gaya tha. Sacchai ye hai ki active users kam the — aur survival ke liye hard decisions leni padti hain. Apni limited energy aur time ko bikhairne ke bajaye humne choose kiya ki is chapter ko izzat ke saath close karein.',
  },
  {
    number: '03',
    label: 'Dil Se',
    title: 'Jo kuch bhi tha, aapke bharose ki wajah se tha',
    body: 'Chahe aapne is app ko sirf ek din khola ho ya mahinon tak apni daily routine me rakha ho — aapne hamare kaam ko meaning diya. Failures bhi sikha ke jaati hain, aur Wisdom ne humein bahut kuch sikhaya. Is safar ka hissa banne ke liye dil se shukriya.',
  },
] as const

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

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] as const },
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
      {/* Minimal Header */}
      <header className="sticky top-0 z-20 backdrop-blur-md bg-[#FAFAFF]/85 border-b border-[#DADDD8]/70">
        <div className="w-full max-w-3xl mx-auto px-5 h-14 flex items-center justify-between">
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

      {/* Main Storytelling Flow */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-5 py-10 sm:py-14 space-y-14">
        {/* Hero */}
        <section className="space-y-6">
          <m.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0}
            className="space-y-3"
          >
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B45309]">
              <span>Final Chapter</span>
              <span className="h-1 w-1 rounded-full bg-[#B45309]" />
              <span>{APP_VERSION}</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.035em] leading-[1.1] text-[#1C1C1C]">
              Har suraj dhalta hai,
              <br />
              <span className="text-[#575754]">
                taaki koi naya subah laa sake.
              </span>
            </h1>
            <p className="text-sm sm:text-base text-[#575754] max-w-xl leading-relaxed">
              Wisdom ko pyaar se alvida kehne ka waqt aa gaya hai. Aapka data
              abhi delete nahi hua hai — neeche se apni copy save kar lijiye.
            </p>
          </m.div>

          <m.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0.12}
          >
            <SunsetHeroIllustration />
          </m.div>
        </section>

        {/* Story Timeline */}
        <section className="space-y-6">
          <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#575754]">
            Hamari Kahani
          </div>

          <div className="relative pl-6 sm:pl-8 space-y-8 border-l border-[#DADDD8]">
            {STORY_CHAPTERS.map((chapter, idx) => (
              <m.article
                key={chapter.number}
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.25 }}
                custom={idx * 0.08}
                className="relative"
              >
                <span className="absolute -left-[31px] sm:-left-[39px] top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#B45309] bg-[#FAFAFF]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#B45309]" />
                </span>

                <div className="surface-specular rounded-2xl border border-[#DADDD8] bg-[#ECEBE4]/75 p-5 sm:p-6 space-y-2.5">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#B45309]">
                    <span>{chapter.number}</span>
                    <span>·</span>
                    <span>{chapter.label}</span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-semibold tracking-[-0.02em] text-[#1C1C1C]">
                    {chapter.title}
                  </h2>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-[#1C1C1C]/90">
                    {chapter.body}
                  </p>
                </div>
              </m.article>
            ))}
          </div>

          <m.p
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-sm text-[#575754] pl-1"
          >
            Dil se shukriya —{' '}
            <span className="font-semibold text-[#1C1C1C]">
              Rahul &amp; Team Wisdom
            </span>
          </m.p>
        </section>

        {/* Data Export Section */}
        <m.section
          id="export"
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          className="surface-specular rounded-2xl border border-[#DADDD8] bg-[#FAFAFF] p-6 sm:p-8 space-y-5 shadow-[0_8px_28px_rgba(28,28,28,0.05)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#15803D]">
                Data Abhi Delete Nahi Hua Hai
              </div>
              <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#1C1C1C]">
                Apna Data Download Karo
              </h2>
              <p className="text-xs leading-relaxed text-[#575754] max-w-md">
                Privacy ke liye cloud data sirf verified account owner hi
                download kar sakta hai. Apna email address enter kijiye.
              </p>
            </div>
            {user && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#575754] hover:text-[#1C1C1C] px-2.5 py-1.5 rounded-[6px] border border-[#DADDD8] bg-[#EEF0F2] cursor-pointer"
              >
                <LogOutIcon size={12} />
                Sign out
              </button>
            )}
          </div>

          <form onSubmit={(e) => void handleFormSubmit(e)} className="space-y-3.5">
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
                Humne <strong>{email}</strong> pe ek verification link bhej diya
                hai. Us link pe click karke wapas yahan aao, phir seedha apna
                data download kar pao ge.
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
          </form>

          <div className="pt-4 border-t border-[#DADDD8] flex flex-wrap items-center justify-between gap-2 text-xs text-[#575754]">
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
        </m.section>

        {/* Other Apps Section */}
        <section className="space-y-5">
          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#575754]">
              Aage Ka Safar
            </div>
            <h2 className="text-2xl font-semibold tracking-[-0.025em] text-[#1C1C1C]">
              Aap hamare doosre apps use kar sakte ho
            </h2>
            <p className="text-xs sm:text-sm text-[#575754]">
              Wisdom band ho raha hai, par hamara building ka junoon nahi. Ye
              projects abhi active hain aur grow kar rahe hain:
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {OTHER_APPS.map((app, idx) => {
              const Icon = app.Icon
              return (
                <m.div
                  key={app.name}
                  variants={fadeUp}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.2 }}
                  custom={idx * 0.08}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.2 }}
                  className="surface-specular flex flex-col justify-between rounded-2xl border border-[#DADDD8] bg-[#EEF0F2] p-5 space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DADDD8] bg-[#FAFAFF] text-[#1C1C1C]">
                        <Icon />
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FAFAFF] border border-[#DADDD8] text-[#575754]">
                        {app.tag}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-base font-semibold tracking-[-0.015em] text-[#1C1C1C]">
                        {app.name}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#575754]">
                        {app.description}
                      </p>
                    </div>
                  </div>
                </m.div>
              )
            })}
          </div>
        </section>
      </main>

      <footer className="w-full max-w-3xl mx-auto px-5 py-8 border-t border-[#DADDD8]/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#575754]">
        <span>Wisdom · {APP_VERSION} · Sunset Edition</span>
        <span>Thank you for being part of the journey ✦</span>
      </footer>
    </div>
  )
}
