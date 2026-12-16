import type { User } from '@supabase/supabase-js'
import { AnimatePresence, m } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { syncWithSupabase, type SyncStatus } from '../../db/sync'
import { StreakCelebrationOverlay } from '../../features/schedule/StreakCelebrationOverlay'
import { APP_VERSION } from '../../lib/version'
import { useAppStore } from '../../store/useAppStore'
import type { AppModule } from '../../types/domain'
import {
  BhaktiIcon,
  BookmarkIcon,
  CalendarIcon,
  ChevronDownIcon,
  HabitsIcon,
  HomeIcon,
  ManifestIcon,
  MarketIcon,
  MoneyIcon,
  MoonIcon,
  MoreHorizontalIcon,
  PostsIcon,
  RefreshIcon,
  ScheduleIcon,
  SearchIcon,
  SunIcon,
  UserIcon,
  VisionIcon,
  YouTubeIcon,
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
  Icon: typeof ScheduleIcon
  group?: 'Planning & Mind' | 'Creator'
}> = [
  { id: 'home', label: 'Home', Icon: HomeIcon },
  { id: 'schedule', label: 'Schedule', Icon: ScheduleIcon },
  { id: 'habits', label: 'Habits', Icon: HabitsIcon },
  { id: 'money', label: 'Money', Icon: MoneyIcon },
  { id: 'market', label: 'Market', Icon: MarketIcon, group: 'Planning & Mind' },
  { id: 'vision', label: 'Vision', Icon: VisionIcon, group: 'Planning & Mind' },
  { id: 'manifest', label: 'Manifest', Icon: ManifestIcon, group: 'Planning & Mind' },
  { id: 'calendar', label: 'Calendar', Icon: CalendarIcon, group: 'Planning & Mind' },
  { id: 'bhakti', label: 'Bhakti', Icon: BhaktiIcon, group: 'Planning & Mind' },
  { id: 'posts', label: 'Posts', Icon: PostsIcon, group: 'Creator' },
  { id: 'youtube', label: 'YouTube', Icon: YouTubeIcon, group: 'Creator' },
  { id: 'watch_later', label: 'Watch Later', Icon: BookmarkIcon, group: 'Creator' },
]

const DESKTOP_PRIMARY_NAV = NAV_ITEMS.slice(0, 4)
const DESKTOP_MORE_NAV = NAV_ITEMS.slice(4)

const MOBILE_PRIMARY_NAV: Array<{
  id: Exclude<AppModule, 'profile'>
  label: string
  Icon: typeof ScheduleIcon
}> = [
  { id: 'home', label: 'Home', Icon: HomeIcon },
  { id: 'schedule', label: 'Schedule', Icon: ScheduleIcon },
  { id: 'money', label: 'Money', Icon: MoneyIcon },
]

const MOBILE_MORE_NAV: Array<{
  id: AppModule
  label: string
  Icon: typeof ScheduleIcon
}> = [
  { id: 'habits', label: 'Habits', Icon: HabitsIcon },
  { id: 'market', label: 'Market', Icon: MarketIcon },
  { id: 'vision', label: 'Vision', Icon: VisionIcon },
  { id: 'manifest', label: 'Manifest', Icon: ManifestIcon },
  { id: 'calendar', label: 'Calendar', Icon: CalendarIcon },
  { id: 'posts', label: 'Posts', Icon: PostsIcon },
  { id: 'youtube', label: 'YouTube', Icon: YouTubeIcon },
  { id: 'watch_later', label: 'Watch Later', Icon: BookmarkIcon },
  { id: 'bhakti', label: 'Bhakti', Icon: BhaktiIcon },
  { id: 'profile', label: 'Profile', Icon: UserIcon },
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
  const [moreOpen, setMoreOpen] = useState(false)
  const [desktopMoreOpen, setDesktopMoreOpen] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)
  const desktopMoreRef = useRef<HTMLDivElement>(null)
  const closeTimerRef = useRef<number | null>(null)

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

  const isMoreActive = MOBILE_MORE_NAV.some((item) => item.id === activeModule)
  const isDesktopMoreActive = DESKTOP_MORE_NAV.some(
    (item) => item.id === activeModule,
  )

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!desktopMoreOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDesktopMoreOpen(false)
    }
    const onPointerDown = (e: MouseEvent) => {
      if (
        desktopMoreRef.current &&
        !desktopMoreRef.current.contains(e.target as Node)
      ) {
        setDesktopMoreOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousedown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousedown', onPointerDown)
    }
  }, [desktopMoreOpen])

  function openDesktopMore() {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    setDesktopMoreOpen(true)
  }

  function scheduleCloseDesktopMore() {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
    }
    closeTimerRef.current = window.setTimeout(() => {
      setDesktopMoreOpen(false)
      closeTimerRef.current = null
    }, 120)
  }

  function handleDesktopMoreSelect(id: AppModule) {
    setActiveModule(id)
    setDesktopMoreOpen(false)
  }

  useEffect(() => {
    if (!moreOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [moreOpen])

  function handleMobileNavSelect(id: AppModule) {
    setActiveModule(id)
    setMoreOpen(false)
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
              {DESKTOP_PRIMARY_NAV.map(({ id, label, Icon }) => {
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

              <div
                ref={desktopMoreRef}
                className="relative"
                onMouseEnter={openDesktopMore}
                onMouseLeave={scheduleCloseDesktopMore}
              >
                <button
                  type="button"
                  onClick={() => setDesktopMoreOpen((prev) => !prev)}
                  aria-expanded={desktopMoreOpen}
                  aria-haspopup="menu"
                  className={[
                    'h-8 inline-flex items-center gap-1.5 px-3 text-xs font-medium rounded-[6px] transition-colors duration-100 cursor-pointer border whitespace-nowrap',
                    isDesktopMoreActive
                      ? 'bg-[#FAFAFF] text-[#1C1C1C] border-[#DADDD8] surface-specular'
                      : desktopMoreOpen
                        ? 'text-[#1C1C1C] border-transparent'
                        : 'text-[#575754] border-transparent hover:text-[#1C1C1C]',
                  ].join(' ')}
                >
                  <span>More</span>
                  <ChevronDownIcon
                    size={13}
                    className={`transition-transform duration-150 ${
                      desktopMoreOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {desktopMoreOpen && (
                    <m.div
                      initial={{ opacity: 0, y: 4, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 2, scale: 0.97 }}
                      transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute left-0 top-full pt-1.5 z-50 min-w-[168px]"
                    >
                      <div
                        role="menu"
                        aria-label="More modules"
                        className="p-1.5 rounded-[10px] border border-[#DADDD8] bg-[#FAFAFF] shadow-[0_10px_28px_rgba(28,28,28,0.12)] surface-specular space-y-1 min-w-[184px]"
                      >
                        {(['Planning & Mind', 'Creator'] as const).map(
                          (groupName, idx) => (
                            <div key={groupName}>
                              {idx > 0 && (
                                <div className="my-1 border-t border-[#DADDD8]" />
                              )}
                              <div className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#575754]">
                                {groupName}
                              </div>
                              <div className="space-y-0.5">
                                {DESKTOP_MORE_NAV.filter(
                                  (item) => item.group === groupName,
                                ).map(({ id, label, Icon }) => {
                                  const isActive = activeModule === id
                                  return (
                                    <button
                                      key={id}
                                      type="button"
                                      role="menuitem"
                                      onClick={() => handleDesktopMoreSelect(id)}
                                      className={[
                                        'w-full h-8 flex items-center gap-2 px-2.5 text-xs font-medium rounded-[6px] transition-colors duration-100 cursor-pointer',
                                        isActive
                                          ? 'bg-[#1C1C1C] text-[#FAFAFF]'
                                          : 'text-[#1C1C1C] hover:bg-[#EEF0F2]',
                                      ].join(' ')}
                                    >
                                      <Icon size={14} />
                                      <span>{label}</span>
                                    </button>
                                  )
                                })}
                              </div>
                            </div>
                          ),
                        )}
                      </div>
                    </m.div>
                  )}
                </AnimatePresence>
              </div>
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

      {/* Mobile More Popover */}
      <AnimatePresence>
        {moreOpen && (
          <>
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="sm:hidden fixed inset-0 z-30 bg-[#1C1C1C]/15"
              onClick={() => setMoreOpen(false)}
              aria-hidden="true"
            />
            <m.div
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              role="menu"
              aria-label="More navigation"
              className="sm:hidden fixed bottom-[72px] right-3 z-40 w-44 p-1.5 rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] shadow-lg space-y-1"
            >
              {MOBILE_MORE_NAV.map(({ id, label, Icon }) => {
                const isActive = activeModule === id
                return (
                  <button
                    key={id}
                    type="button"
                    role="menuitem"
                    onClick={() => handleMobileNavSelect(id)}
                    className={[
                      'w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-[8px] transition-colors cursor-pointer',
                      isActive
                        ? 'bg-[#1C1C1C] text-[#FAFAFF]'
                        : 'text-[#1C1C1C] hover:bg-[#EEF0F2]',
                    ].join(' ')}
                  >
                    <Icon size={15} />
                    <span>{label}</span>
                  </button>
                )
              })}
            </m.div>
          </>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Navigation Bar (3 items + More) */}
      <nav
        aria-label="Mobile navigation"
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#DADDD8] bg-[#FAFAFF]/95 backdrop-blur-xs px-2 py-1.5"
      >
        <div className="grid grid-cols-4 gap-1">
          {MOBILE_PRIMARY_NAV.map(({ id, label, Icon }) => {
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

          <button
            type="button"
            onClick={() => setMoreOpen((prev) => !prev)}
            aria-expanded={moreOpen}
            aria-haspopup="menu"
            className={[
              'flex flex-col items-center justify-center gap-1 py-1.5 rounded-[8px] text-[11px] font-medium transition-colors cursor-pointer',
              moreOpen || isMoreActive
                ? 'bg-[#EEF0F2] text-[#1C1C1C]'
                : 'text-[#575754] hover:text-[#1C1C1C]',
            ].join(' ')}
          >
            <MoreHorizontalIcon size={17} />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Full-app centered streak celebration */}
      <StreakCelebrationOverlay />
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
    </div>
  )
}
