import type { User } from '@supabase/supabase-js'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  CheckIcon,
  DownloadIcon,
  LogOutIcon,
  MoonIcon,
  RefreshIcon,
  SunIcon,
  UserIcon,
} from '../../components/icons/Icons'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { db } from '../../db/dexie'
import { syncWithSupabase, type SyncStatus } from '../../db/sync'
import {
  getPushStatus,
  sendTestLocalNotification,
  subscribeToPush,
  unsubscribeFromPush,
  type PushSupportState,
} from '../../lib/pushNotifications'
import { usePwaInstall } from '../../lib/pwaInstall'
import { getSupabaseClient } from '../../lib/supabase'
import { APP_VERSION } from '../../lib/version'
import { useAppStore, type ThemeMode } from '../../store/useAppStore'

interface ProfileViewProps {
  user: User | null
  configured: boolean
  syncStatus: SyncStatus
  onOpenSignIn: () => void
  onSignOut: () => Promise<void>
}

const inputClass =
  'w-full h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100'

export function ProfileView({
  user,
  configured,
  syncStatus,
  onOpenSignIn,
  onSignOut,
}: ProfileViewProps) {
  const initialName =
    typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : ''

  const [fullName, setFullName] = useState(initialName)
  const [savingName, setSavingName] = useState(false)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [syncingNow, setSyncingNow] = useState(false)
  const [pushStatus, setPushStatus] = useState<PushSupportState>('default')
  const [pushBusy, setPushBusy] = useState(false)
  const { canInstall, installed, isIos, triggerInstall } = usePwaInstall()
  const theme = useAppStore((s) => s.theme)
  const setTheme = useAppStore((s) => s.setTheme)

  useEffect(() => {
    void getPushStatus().then(setPushStatus)
  }, [])

  const localCounts = useLiveQuery(async () => {
    const [
      visionBoards,
      visionNodes,
      manifestEntries,
      affirmations,
      tx,
      schedule,
      plans,
      posts,
    ] = await Promise.all([
      db.visionBoards.count(),
      db.visionNodes.filter((n) => !n.archivedAt).count(),
      db.manifestEntries.filter((e) => !e.archivedAt).count(),
      db.affirmations.count(),
      db.transactions.count(),
      db.scheduleBlocks.count(),
      db.calendarPlans.count(),
      db.posts.count(),
    ])
    return {
      visionBoards,
      visionNodes,
      manifestEntries,
      affirmations,
      tx,
      schedule,
      plans,
      posts,
    }
  }, [])

  async function handleSaveName(e: FormEvent) {
    e.preventDefault()
    const supabase = getSupabaseClient()
    if (!supabase || !user) return

    setSavingName(true)
    try {
      const { error } = await supabase.auth.updateUser({
        data: { full_name: fullName.trim() },
      })
      if (error) {
        toast.error(error.message)
      } else {
        toast.success('Profile updated')
      }
    } finally {
      setSavingName(false)
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault()
    setPasswordError(null)

    if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.')
      return
    }

    const supabase = getSupabaseClient()
    if (!supabase || !user) return

    setSavingPassword(true)
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      })
      if (error) {
        setPasswordError(error.message)
        return
      }
      setNewPassword('')
      setConfirmPassword('')
      toast.success('Password updated')
    } finally {
      setSavingPassword(false)
    }
  }

  async function handleSync(forceFull = false) {
    setSyncingNow(true)
    try {
      const res = await syncWithSupabase(forceFull)
      if (res.state === 'synced') {
        toast.success(
          forceFull ? 'Full sync completed' : 'Synced across devices',
        )
      } else if (res.state === 'error') {
        toast.error(res.message)
      } else if (res.state === 'offline') {
        toast.error('You are currently offline')
      }
    } finally {
      setSyncingNow(false)
    }
  }

  const displayLabel =
    fullName.trim() || user?.email?.split('@')[0] || 'Local Workspace'
  const initials = displayLabel.slice(0, 2).toUpperCase()

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#DADDD8]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-[-0.03em] leading-[1.1] text-[#1C1C1C]">
              Profile &amp; Sync
            </h1>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#EEF0F2] text-[#1C1C1C] border border-[#DADDD8]">
              Wisdom {APP_VERSION}
            </span>
          </div>
          <p className="mt-1.5 text-sm text-[#575754]">
            Manage your account, appearance, cross-device sync, and local IndexedDB workspace.
          </p>
        </div>
      </div>

      {/* Account Card */}
      <section className="rounded-[14px] border border-[#DADDD8] bg-[#FAFAFF] p-5 sm:p-6 surface-specular space-y-5">
        {user ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="h-12 w-12 rounded-[10px] bg-[#1C1C1C] text-[#FAFAFF] flex items-center justify-center text-sm font-semibold shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-semibold text-[#1C1C1C] truncate">
                      {displayLabel}
                    </h2>
                    {user.email_confirmed_at ? (
                      <Badge tone="credit" dot>
                        Verified
                      </Badge>
                    ) : (
                      <Badge tone="warning" dot>
                        Unverified
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-[#575754] truncate">{user.email}</p>
                </div>
              </div>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => void onSignOut()}
              >
                <LogOutIcon size={13} />
                <span>Sign Out</span>
              </Button>
            </div>

            <form
              onSubmit={handleSaveName}
              className="pt-4 border-t border-[#DADDD8] flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
            >
              <div className="flex-1">
                <label
                  htmlFor="profile-full-name"
                  className="block text-xs font-medium text-[#575754] mb-1.5"
                >
                  Display Name
                </label>
                <input
                  id="profile-full-name"
                  type="text"
                  placeholder="Your name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={savingName}
              >
                {savingName ? 'Saving...' : 'Save Name'}
              </Button>
            </form>
          </>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="h-11 w-11 rounded-[10px] bg-[#EEF0F2] border border-[#DADDD8] text-[#575754] flex items-center justify-center shrink-0">
                <UserIcon size={18} />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#1C1C1C]">
                  Not signed in
                </h2>
                <p className="text-xs text-[#575754] mt-0.5">
                  {configured
                    ? 'Sign in or create an account to sync your data across devices.'
                    : 'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel to enable cloud sync.'}
                </p>
              </div>
            </div>

            <Button variant="primary" size="sm" onClick={onOpenSignIn}>
              Sign In / Sign Up
            </Button>
          </div>
        )}
      </section>

      {/* Appearance Card */}
      <section className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] p-5 sm:p-6 surface-specular flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#1C1C1C]">Appearance</h2>
          <p className="text-xs text-[#575754] mt-0.5">
            Choose Light, Dark, or follow your device system setting.
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Theme mode"
          className="inline-flex items-center gap-1 p-1 rounded-[8px] bg-[#EEF0F2] border border-[#DADDD8] self-start sm:self-auto"
        >
          {(
            [
              { id: 'light', label: 'Light', icon: <SunIcon size={13} /> },
              { id: 'dark', label: 'Dark', icon: <MoonIcon size={13} /> },
              { id: 'system', label: 'System', icon: null },
            ] as Array<{ id: ThemeMode; label: string; icon: React.ReactNode }>
          ).map((opt) => {
            const active = theme === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setTheme(opt.id)}
                className={[
                  'px-3 py-1.5 text-xs font-medium rounded-[6px] inline-flex items-center gap-1.5 transition-colors duration-100 cursor-pointer border',
                  active
                    ? 'bg-[#FAFAFF] text-[#1C1C1C] border-[#DADDD8] surface-specular'
                    : 'text-[#575754] border-transparent hover:text-[#1C1C1C]',
                ].join(' ')}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Cross-Device Sync & Local Cache Card */}
      <section className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] p-5 sm:p-6 surface-specular space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#1C1C1C]">
              Cross-Device Sync &amp; Local Cache
            </h2>
            <p className="text-xs text-[#575754] mt-0.5">
              {syncStatus.state === 'synced'
                ? `Last synced at ${new Date(syncStatus.lastSyncedAt).toLocaleTimeString()}`
                : syncStatus.state === 'syncing'
                  ? 'Syncing changes with Supabase...'
                  : syncStatus.state === 'offline'
                    ? 'Offline — edits are cached locally and will sync when back online.'
                    : syncStatus.state === 'error'
                      ? syncStatus.message
                      : 'Stored locally in IndexedDB.'}
            </p>
          </div>

          {user && (
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="secondary"
                size="sm"
                disabled={syncingNow}
                onClick={() => void handleSync(false)}
              >
                <RefreshIcon
                  size={13}
                  className={syncingNow ? 'animate-spin' : undefined}
                />
                <span>Sync Now</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={syncingNow}
                onClick={() => void handleSync(true)}
              >
                Force Pull
              </Button>
            </div>
          )}
        </div>

        {localCounts && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
            {[
              { label: 'Vision Boards', count: localCounts.visionBoards },
              { label: 'Vision Elements', count: localCounts.visionNodes },
              { label: 'Manifest Entries', count: localCounts.manifestEntries },
              { label: 'Affirmations', count: localCounts.affirmations },
              { label: 'Schedule', count: localCounts.schedule },
              { label: 'Plans', count: localCounts.plans },
              { label: 'Posts', count: localCounts.posts },
              { label: 'Ledger', count: localCounts.tx },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-[9px] border border-[#DADDD8] bg-[#EEF0F2] dark:bg-[#1E1E24] px-3 py-2.5"
              >
                <p className="text-[11px] text-[#575754]">{item.label}</p>
                <p className="text-base font-semibold text-[#1C1C1C] tabular-nums mt-0.5">
                  {item.count}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Install Wisdom App (PWA) */}
      <section className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] p-5 sm:p-6 surface-specular">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[#1C1C1C]">
                Install Wisdom App (PWA)
              </h2>
              <Badge tone={installed ? 'credit' : 'neutral'}>
                {installed ? 'Installed' : canInstall ? 'Ready' : 'Browser'}
              </Badge>
            </div>
            <p className="text-xs text-[#575754] mt-0.5">
              {installed
                ? 'Wisdom is running as an installed app with offline support and background sync.'
                : canInstall
                  ? 'Install Wisdom on your phone or desktop for a native app experience and offline sync.'
                  : isIos
                    ? 'On iPhone/iPad: tap Share in Safari and choose "Add to Home Screen".'
                    : 'Use Chrome/Edge on HTTPS (or localhost) to install, or use your browser menu → "Install app".'}
            </p>
          </div>

          {!installed && (
            <Button
              variant="primary"
              size="sm"
              disabled={!canInstall}
              onClick={async () => {
                const outcome = await triggerInstall()
                if (outcome === 'accepted') {
                  toast.success('Wisdom app installed!')
                } else if (outcome === 'unavailable') {
                  toast.info(
                    'Use your browser menu → "Install Wisdom" or "Add to Home Screen".',
                  )
                }
              }}
            >
              <DownloadIcon size={14} />
              <span>{canInstall ? 'Install App' : 'Install via Browser'}</span>
            </Button>
          )}
        </div>
      </section>

      {/* Reminder Notifications (Web Push) */}
      <section className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] p-5 sm:p-6 surface-specular space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[#1C1C1C]">
                Reminder Notifications
              </h2>
              <Badge
                tone={
                  pushStatus === 'subscribed'
                    ? 'credit'
                    : pushStatus === 'denied' || pushStatus === 'unsupported'
                      ? 'debit'
                      : 'neutral'
                }
              >
                {pushStatus === 'subscribed'
                  ? 'Active'
                  : pushStatus === 'denied'
                    ? 'Blocked'
                    : pushStatus === 'missing_vapid'
                      ? 'VAPID Setup Needed'
                      : pushStatus === 'unsupported'
                        ? 'Unsupported'
                        : 'Off'}
              </Badge>
            </div>
            <p className="text-xs text-[#575754] mt-0.5">
              {pushStatus === 'subscribed'
                ? 'Receive native push notifications on this device when scheduled reminders are due.'
                : pushStatus === 'missing_vapid'
                  ? 'Add VITE_VAPID_PUBLIC_KEY in your environment to enable Web Push.'
                  : pushStatus === 'denied'
                    ? 'Notifications are blocked in browser settings for this site.'
                    : pushStatus === 'unsupported'
                      ? 'Requires HTTPS (or localhost) — or on iOS, add Wisdom to your Home Screen first.'
                      : 'Get notified on Android, Desktop, or iOS Home Screen PWA when tasks start.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {pushStatus === 'subscribed' ? (
              <Button
                variant="secondary"
                size="sm"
                disabled={pushBusy}
                onClick={async () => {
                  setPushBusy(true)
                  try {
                    await unsubscribeFromPush()
                    setPushStatus(await getPushStatus())
                    toast.success('Push notifications disabled on this device')
                  } catch (err) {
                    toast.error(
                      err instanceof Error
                        ? err.message
                        : 'Failed to disable notifications',
                    )
                  } finally {
                    setPushBusy(false)
                  }
                }}
              >
                Disable
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                disabled={
                  pushBusy ||
                  !user ||
                  pushStatus === 'unsupported' ||
                  pushStatus === 'missing_vapid' ||
                  pushStatus === 'denied'
                }
                onClick={async () => {
                  if (!user) return
                  setPushBusy(true)
                  try {
                    await subscribeToPush(user.id)
                    setPushStatus(await getPushStatus())
                    toast.success('Push notifications enabled!')
                  } catch (err) {
                    toast.error(
                      err instanceof Error
                        ? err.message
                        : 'Could not enable notifications',
                    )
                  } finally {
                    setPushBusy(false)
                  }
                }}
              >
                {pushBusy ? 'Enabling...' : 'Enable Notifications'}
              </Button>
            )}

            <Button
              variant="ghost"
              size="sm"
              disabled={pushBusy || pushStatus === 'unsupported'}
              onClick={async () => {
                try {
                  await sendTestLocalNotification()
                } catch (err) {
                  toast.error(
                    err instanceof Error
                      ? err.message
                      : 'Could not send test notification',
                  )
                }
              }}
            >
              Test
            </Button>
          </div>
        </div>
      </section>

      {/* Password Update Card (only when signed in) */}
      {user && (
        <section className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] p-5 sm:p-6 surface-specular space-y-4">
          <div className="flex items-center gap-2">
            <CheckIcon size={15} className="text-[#575754]" />
            <h2 className="text-sm font-semibold text-[#1C1C1C]">
              Change Password
            </h2>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="profile-new-password"
                  className="block text-xs font-medium text-[#575754] mb-1.5"
                >
                  New password
                  <span aria-hidden="true" className="text-[#BE123C] ml-0.5">
                    *
                  </span>
                </label>
                <input
                  id="profile-new-password"
                  type="password"
                  placeholder="At least 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label
                  htmlFor="profile-confirm-password"
                  className="block text-xs font-medium text-[#575754] mb-1.5"
                >
                  Confirm password
                  <span aria-hidden="true" className="text-[#BE123C] ml-0.5">
                    *
                  </span>
                </label>
                <input
                  id="profile-confirm-password"
                  type="password"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            {passwordError && (
              <p
                role="alert"
                className="text-xs font-medium text-[#BE123C] bg-[#BE123C]/8 border border-[#BE123C]/20 rounded-[6px] px-3 py-2"
              >
                {passwordError}
              </p>
            )}

            <div className="flex justify-end">
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                disabled={savingPassword}
              >
                {savingPassword ? 'Updating...' : 'Update Password'}
              </Button>
            </div>
          </form>
        </section>
      )}
    </div>
  )
}
