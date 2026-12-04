import type { User } from '@supabase/supabase-js'
import type { ReactNode } from 'react'
import { toast } from 'sonner'
import { syncWithSupabase, type SyncStatus } from '../../db/sync'
import { useAppStore } from '../../store/useAppStore'
import type { AppModule } from '../../types/domain'
import {
  CalendarIcon,
  MoneyIcon,
  PostsIcon,
  RefreshIcon,
  ScheduleIcon,
  UserIcon,
  YouTubeIcon,
} from '../icons/Icons'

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
}> = [
  { id: 'schedule', label: 'Schedule', Icon: ScheduleIcon },
  { id: 'calendar', label: 'Calendar', Icon: CalendarIcon },
  { id: 'posts', label: 'Posts', Icon: PostsIcon },
  { id: 'youtube', label: 'YouTube', Icon: YouTubeIcon },
  { id: 'money', label: 'Money', Icon: MoneyIcon },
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
  const activeModule = useAppStore((s) => s.activeModule)
  const setActiveModule = useAppStore((s) => s.setActiveModule)

  async function handleManualSync() {
    const res = await syncWithSupabase()
    if (res.state === 'synced') {
      toast.success('Synced across devices')
    } else if (res.state === 'error') {
      toast.error(res.message)
    }
  }

  const profileActive = activeModule === 'profile'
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
          onClick={onOpenSignIn}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#FAFAFF] bg-[#1C1C1C] hover:bg-[#1C1C1C]/90 rounded-[6px] transition-colors cursor-pointer"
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
        onClick={() => void handleManualSync()}
        title={titleText}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[#575754] hover:text-[#1C1C1C] bg-[#EEF0F2] hover:bg-[#ECEBE4] border border-[#DADDD8] rounded-[6px] transition-colors cursor-pointer"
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
          'inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 text-xs font-medium rounded-[6px] border transition-colors cursor-pointer',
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

  return (
    <div className="min-h-screen bg-[#FAFAFF] text-[#1C1C1C] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#DADDD8] bg-[#FAFAFF]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 sm:gap-6 min-w-0">
            <button
              type="button"
              onClick={() => setActiveModule('money')}
              className="flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <span className="h-2 w-2 rounded-full bg-[#1C1C1C]" />
              <span className="text-sm font-semibold tracking-[-0.02em] text-[#1C1C1C]">
                Wisdom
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
                      'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-[6px] transition-colors duration-100 cursor-pointer border',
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

          <HeaderActions
            syncStatus={syncStatus}
            user={user}
            onOpenSignIn={onOpenSignIn}
          />
        </div>

        {/* Mobile navigation strip */}
        <nav
          aria-label="Mobile modules"
          className="sm:hidden border-t border-[#DADDD8] bg-[#EEF0F2] px-3 py-1.5 flex items-center justify-between gap-1 overflow-x-auto"
        >
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeModule === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveModule(id)}
                className={[
                  'flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-[6px] transition-colors duration-100 cursor-pointer whitespace-nowrap border',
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
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>
    </div>
  )
}
