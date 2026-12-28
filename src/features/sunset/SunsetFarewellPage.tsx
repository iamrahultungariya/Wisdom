import type { User } from '@supabase/supabase-js'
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
import { useAppStore } from '../../store/useAppStore'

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
  const [authChecking, setAuthChecking] = useState(configured)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPasswordField, setShowPasswordField] = useState(false)
  const [busy, setBusy] = useState(false)
  const [magicLinkSent, setMagicLinkSent] = useState(false)
  const [exportDone, setExportDone] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    const supabase = getSupabaseClient()
    if (!supabase) {
      setAuthChecking(false)
      return
    }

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
      const skippedTables: string[] = []
      const supabase = getSupabaseClient()

      if (supabase && targetUser) {
        await Promise.all(
          CLOUD_TABLES.map(async (table) => {
            try {
              const { data, error } = await supabase
                .from(table)
                .select('*')
                .eq('user_id', targetUser.id)
              if (error) {
                skippedTables.push(table)
                return
              }
              if (Array.isArray(data) && data.length > 0) {
                cloudData[table] = data
              }
            } catch {
              skippedTables.push(table)
            }
          }),
        )
      }

      const localData = await readLocalIndexedDbSnapshot()

      const payload: Record<string, unknown> = {
        app: 'Wisdom',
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

    // If user is already signed in with this exact email, export immediately
    if (user && user.email?.toLowerCase() === trimmedEmail) {
      await runExport(user, trimmedEmail)
      return
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      // Offline / non-Supabase fallback: export local IndexedDB data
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

      // Send Magic Link so we securely verify ownership before exporting cloud data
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
      {/* Minimal Top Bar */}
      <header className="w-full max-w-2xl mx-auto px-5 pt-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#1C1C1C]" />
          <span className="text-sm font-semibold tracking-[-0.02em]">
            Wisdom
          </span>
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-[#B45309]/25 bg-[#B45309]/10 text-[#B45309]">
            Sunsetting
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
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-5 py-10 sm:py-14 space-y-8">
        {/* Emotional Farewell Note */}
        <section className="space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309]">
              A Final Note
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] leading-tight text-[#1C1C1C]">
              Thank you, Wisdom ke saath is safar ke liye.
            </h1>
          </div>

          <div className="surface-specular rounded-2xl border border-[#DADDD8] bg-[#ECEBE4] p-6 sm:p-8 space-y-4 text-[15px] leading-relaxed text-[#1C1C1C]">
            <p>
              Dil se shukriya ki aapne <strong>Wisdom</strong> ko apni daily
              life, planning, bhakti, aur choti-choti aadat ka hissa banaya. Jab
              humne ye app start kiya tha, tab sirf ek hi intention tha — ek
              shaant, simple aur clean jagah banana jo bina shor-sharabe ke
              aapke kaam aaye.
            </p>
            <p>
              Ab samay aa gaya hai is chapter ko pyaar se close karne ka. Agle
              kuch time me <strong>Wisdom</strong> completely band (sunset) ho
              jayega. Ye decision easy nahi tha, par har journey ka apna ek
              waqt hota hai.
            </p>
            <p>
              <strong className="text-[#1C1C1C]">
                Aapka data abhi delete nahi hua hai.
              </strong>{' '}
              Agar aapne yahan kuch bhi save kiya tha — Watch Later links,
              notes, ya kuch aur — toh neeche apna email daal ke ek baar apna
              backup zaroor download kar lijiye.
            </p>
            <p className="pt-2 text-sm text-[#575754]">
              Phir milenge kisi naye idea ke saath. Tab tak apna khayal rakhiye,
              aur muskurate rahiye.
              <br />
              <span className="font-semibold text-[#1C1C1C]">
                — Team Wisdom
              </span>
            </p>
          </div>
        </section>

        {/* Data Export Section */}
        <section className="surface-specular rounded-2xl border border-[#DADDD8] bg-[#FAFAFF] p-6 sm:p-7 space-y-5 shadow-[0_6px_24px_rgba(28,28,28,0.04)]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#1C1C1C]">
                Apna Data Download Karo
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#575754]">
                Privacy ke liye cloud data sirf verified account owner hi
                download kar sakta hai. Apna email address daaliye.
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

          {/* Local device data fallback */}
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
        </section>
      </main>

      <footer className="w-full max-w-2xl mx-auto px-5 pb-8 text-center text-[11px] text-[#575754]">
        Wisdom · Made with care · Sunset Edition
      </footer>
    </div>
  )
}
