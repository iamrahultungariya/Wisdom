import type { User } from '@supabase/supabase-js'
import { useEffect, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { syncWithSupabase, type SyncStatus } from '../../db/sync'
import { APP_VERSION } from '../../lib/version'
import { useAppStore } from '../../store/useAppStore'
import type { AppModule } from '../../types/domain'
import {
  BhaktiIcon,
  BookmarkIcon,
  HomeIcon,
  MoneyIcon,
  MoonIcon,
  RefreshIcon,
  SearchIcon,
  SunIcon,
  UserIcon,
} from '../icons/Icons'
import { CommandPalette } from '../ui/CommandPalette'

interface AppShellProps {
  children: ReactNode
  syncStatus: SyncStatus
  user: User | null
  onOpenSignIn: () => void
}

const NAV_ITEMS: Array<{
  id: Exclude<AppModule, 'profile'>
  label: string
  Icon: typeof HomeIcon
}> = [
  { id: 'home', label: 'Home', Icon: HomeIcon },
  { id: 'money', label: 'Money', Icon: MoneyIcon },
  { id: 'bhakti', label: 'Bhakti', Icon: BhaktiIcon },
  { id: 'watch_later', label: 'Watch Later', Icon: BookmarkIcon },
]

function HeaderActions({
  syncStatus,
  user,
  onOpenSignIn,
}: {
  syncStatus: SyncStatus
  user: User | null
  onOpenSignIn: () => void
}) {
  const profileActive = useAppStore((s) => s.activeModule === 'profile')
  const setActiveModule = useAppStore((s) => s.setActiveModule)
  const theme = useAppStore((s) => s.theme)
  const setTheme = useAppStore((s) => s.setTheme)

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)

  function toggleTheme() {
    setTheme(isDark ? 'light' : 'dark')
  }

  async function handleManualSync() {
    const res = await syncWithSupabase()
    if (res.state === 'synced') {
      toast.success('Synced across devices')
    } else if (res.state === 'error') {
      toast.error(res.message)
    }
  }

  const displayName =
    typeof user?.user_metadata?.full_name === 'string' &&
    user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : user?.email?.split('@')[0] ?? 'Profile'
  const initials = displayName.slice(0, 2).toUpperCase()

  if (!user) {
    return (
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={toggleTheme}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] border bg-[#EEF0F2] text-[#575754] hover:text-[#1C1C1C] border-[#DADDD8] hover:bg-[#ECEBE4] transition-colors cursor-pointer"
        >
          {isDark ? <SunIcon size={14} /> : <MoonIcon size={14} />}
        </button>

        <button
          type="button"
          onClick={onOpenSignIn}
          className="h-8 inline-flex items-center gap-1.5 px-3 text-xs font-medium text-[#FAFAFF] bg-[#1C1C1C] hover:bg-[#1C1C1C]/90 rounded-[6px] transition-colors cursor-pointer"
        >
          Sign In / Sign Up
        </button>

        <button
          type="button"
          onClick={() => setActiveModule('profile')}
          title="Profile & Local Cache"
          aria-label="Profile"
          className={[
            'h-8 w-8 inline-flex items-center justify-center rounded-[6px] border transition-colors cursor-pointer',
            profileActive
              ? 'bg-[#1C1C1C] text-[#FAFAFF] border-[#1C1C1C]'
              : 'bg-[#EEF0F2] text-[#575754] hover:text-[#1C1C1C] border-[#DADDD8] hover:bg-[#ECEBE4]',
          ].join(' ')}
        >
          <UserIcon size={14} />
        </button>
      </div>
    )
  }

  const dotColor =
    syncStatus.state === 'synced'
      ? 'bg-[#15803D]'
      : syncStatus.state === 'syncing'
        ? 'bg-[#1D4ED8] animate-pulse'
        : syncStatus.state === 'offline'
          ? 'bg-[#B45309]'
          : syncStatus.state === 'error'
            ? 'bg-[#BE123C]'
            : 'bg-[#15803D]'

  const label =
    syncStatus.state === 'synced'
      ? 'Synced'
      : syncStatus.state === 'syncing'
        ? 'Syncing'
        : syncStatus.state === 'offline'
          ? 'Offline'
          : syncStatus.state === 'error'
            ? 'Sync error'
            : 'Synced'

  const titleText =
    syncStatus.state === 'synced'
      ? `Synced as ${user.email ?? 'account'} · Last synced ${new Date(syncStatus.lastSyncedAt).toLocaleTimeString()}`
      : syncStatus.state === 'error'
        ? syncStatus.message
        : `Signed in as ${user.email ?? 'account'}`

  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={toggleTheme}
        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] border bg-[#EEF0F2] text-[#575754] hover:text-[#1C1C1C] border-[#DADDD8] hover:bg-[#ECEBE4] transition-colors cursor-pointer"
      >
        {isDark ? <SunIcon size={14} /> : <MoonIcon size={14} />}
      </button>

      <button
        type="button"
        onClick={() => void handleManualSync()}
        title={titleText}
        className="h-8 inline-flex items-center gap-1.5 px-2.5 text-[11px] font-medium text-[#575754] hover:text-[#1C1C1C] bg-[#EEF0F2] hover:bg-[#ECEBE4] border border-[#DADDD8] rounded-[6px] transition-colors cursor-pointer"
      >
        <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
        <span className="hidden xs:inline sm:inline">{label}</span>
        <RefreshIcon
          size={11}
          className={syncStatus.state === 'syncing' ? 'animate-spin' : ''}
        />
      </button>

      <button
        type="button"
        onClick={() => setActiveModule('profile')}
        title={`Profile (${user.email ?? 'account'})`}
        aria-label="Open Profile"
        className={[
          'h-8 inline-flex items-center gap-1.5 pl-1.5 pr-2.5 text-xs font-medium rounded-[6px] border transition-colors cursor-pointer',
          profileActive
            ? 'bg-[#1C1C1C] text-[#FAFAFF] border-[#1C1C1C]'
            : 'bg-[#EEF0F2] text-[#1C1C1C] border-[#DADDD8] hover:bg-[#ECEBE4]',
        ].join(' ')}
      >
        <span
          className={[
            'h-5 w-5 rounded-[4px] text-[10px] font-semibold inline-flex items-center justify-center',
            profileActive
              ? 'bg-[#FAFAFF] text-[#1C1C1C]'
              : 'bg-[#1C1C1C] text-[#FAFAFF]',
          ].join(' ')}
        >
          {initials}
        </span>
        <span className="hidden sm:inline max-w-[96px] truncate">
          {displayName}
        </span>
      </button>
    </div>
  )
}

export function AppShell({
  children,
  syncStatus,
  user,
  onOpenSignIn,
}: AppShellProps) {
  const activeModule = useAppStore((s) => s.activeModule)
  const setActiveModule = useAppStore((s) => s.setActiveModule)
  const [commandOpen, setCommandOpen] = useState(false)

  useEffect(() => {
    function onGlobalKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onGlobalKeyDown)
    return () => window.removeEventListener('keydown', onGlobalKeyDown)
  }, [])

  function handleMobileNavSelect(id: AppModule) {
    setActiveModule(id)
  }

  return (
    <div className="min-h-screen bg-[#FAFAFF] text-[#1C1C1C] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#DADDD8] bg-[#FAFAFF]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 sm:gap-6 min-w-0">
            <button
              type="button"
              onClick={() => setActiveModule('home')}
              className="flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <span className="h-2 w-2 rounded-full bg-[#1C1C1C]" />
              <span className="text-sm font-semibold tracking-[-0.02em] text-[#1C1C1C]">
                Wisdom
              </span>
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-[4px] bg-[#EEF0F2] text-[#575754] border border-[#DADDD8] leading-none">
                {APP_VERSION}
              </span>
            </button>

            <nav
              aria-label="Primary modules"
              className="hidden sm:flex items-center gap-1 p-1 rounded-[8px] bg-[#EEF0F2] border border-[#DADDD8]"
            >
              {NAV_ITEMS.map(({ id, label, Icon }) => {
                const isActive = activeModule === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveModule(id)}
                    className={[
                      'h-8 inline-flex items-center gap-1.5 px-3 text-xs font-medium rounded-[6px] transition-colors duration-100 cursor-pointer border whitespace-nowrap',
                      isActive
                        ? 'bg-[#FAFAFF] text-[#1C1C1C] border-[#DADDD8] surface-specular'
                        : 'text-[#575754] border-transparent hover:text-[#1C1C1C]',
                    ].join(' ')}
                  >
                    <Icon size={14} />
                    <span>{label}</span>
                  </button>
                )
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open command palette"
              title="Search & quick jump (Ctrl+K)"
              className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-[#575754] hover:text-[#1C1C1C] bg-[#EEF0F2] hover:bg-[#ECEBE4] border border-[#DADDD8] rounded-[6px] transition-colors cursor-pointer"
            >
              <SearchIcon size={13} />
              <span className="hidden md:inline">Search</span>
              <kbd className="hidden sm:inline-flex items-center px-1 py-0.5 rounded-[4px] text-[10px] font-medium bg-[#FAFAFF] text-[#575754] border border-[#DADDD8]">
                ⌘K
              </kbd>
            </button>

            <HeaderActions
              syncStatus={syncStatus}
              user={user}
              onOpenSignIn={onOpenSignIn}
            />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 sm:py-8">
        {children}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#DADDD8] bg-[#FAFAFF]/95 backdrop-blur-xs px-2 py-1.5"
      >
        <div className="grid grid-cols-4 gap-1">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeModule === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleMobileNavSelect(id)}
                className={[
                  'flex flex-col items-center justify-center gap-1 py-1.5 rounded-[8px] text-[11px] font-medium transition-colors cursor-pointer',
                  isActive
                    ? 'bg-[#EEF0F2] text-[#1C1C1C]'
                    : 'text-[#575754] hover:text-[#1C1C1C]',
                ].join(' ')}
              >
                <Icon size={17} />
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </nav>

      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
    </div>
  )
}
