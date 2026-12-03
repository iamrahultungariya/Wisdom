import type { User } from '@supabase/supabase-js'
import type { ReactNode } from 'react'
import { toast } from 'sonner'
import { syncWithSupabase, type SyncStatus } from '../../db/sync'
import { useAppStore } from '../../store/useAppStore'
import type { AppModule } from '../../types/domain'
import {
  CalendarIcon,
  LogOutIcon,
  MoneyIcon,
  PostsIcon,
  RefreshIcon,
  ScheduleIcon,
} from '../icons/Icons'

interface AppShellProps {
  children: ReactNode
  syncStatus: SyncStatus
  user: User | null
  onSignOut: () => Promise<void>
  onOpenSignIn: () => void
}

const NAV_ITEMS: Array<{
  id: AppModule
  label: string
  Icon: typeof ScheduleIcon
}> = [
  { id: 'schedule', label: 'Schedule', Icon: ScheduleIcon },
  { id: 'calendar', label: 'Calendar', Icon: CalendarIcon },
  { id: 'posts', label: 'Posts', Icon: PostsIcon },
  { id: 'money', label: 'Money', Icon: MoneyIcon },
]

function SyncPill({
  syncStatus,
  user,
  onSignOut,
  onOpenSignIn,
}: {
  syncStatus: SyncStatus
  user: User | null
  onSignOut: () => Promise<void>
  onOpenSignIn: () => void
}) {
  async function handleManualSync() {
    const res = await syncWithSupabase()
    if (res.state === 'synced') {
      toast.success('Synced across devices')
    } else if (res.state === 'error') {
      toast.error(res.message)
    }
  }

  if (syncStatus.state === 'local_only') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[#575754] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] shrink-0">
        <span className="h-1.5 w-1.5 rounded-full bg-[#575754]" />
        Local-only
      </span>
    )
  }

  if (!user || syncStatus.state === 'signed_out') {
    return (
      <button
        type="button"
        onClick={onOpenSignIn}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[#1C1C1C] bg-[#EEF0F2] hover:bg-[#ECEBE4] border border-[#DADDD8] rounded-[6px] shrink-0 transition-colors cursor-pointer"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[#B45309]" />
        Sign in to sync
      </button>
    )
  }

  const dotColor =
    syncStatus.state === 'synced'
      ? 'bg-[#15803D]'
      : syncStatus.state === 'syncing'
        ? 'bg-[#1D4ED8] animate-pulse'
        : syncStatus.state === 'offline'
          ? 'bg-[#B45309]'
          : 'bg-[#BE123C]'

  const label =
    syncStatus.state === 'synced'
      ? 'Synced'
      : syncStatus.state === 'syncing'
        ? 'Syncing'
        : syncStatus.state === 'offline'
          ? 'Offline'
          : 'Sync error'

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
        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[#575754] hover:text-[#1C1C1C] bg-[#EEF0F2] hover:bg-[#ECEBE4] border border-[#DADDD8] rounded-[6px] transition-colors cursor-pointer"
      >
        <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
        <span>{label}</span>
        <RefreshIcon
          size={11}
          className={syncStatus.state === 'syncing' ? 'animate-spin' : ''}
        />
      </button>

      <button
        type="button"
        onClick={() => void onSignOut()}
        title={`Sign out (${user.email ?? 'account'})`}
        aria-label="Sign out"
        className="h-7 w-7 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#1C1C1C] bg-[#EEF0F2] hover:bg-[#ECEBE4] border border-[#DADDD8] transition-colors cursor-pointer"
      >
        <LogOutIcon size={12} />
      </button>
    </div>
  )
}

export function AppShell({
  children,
  syncStatus,
  user,
  onSignOut,
  onOpenSignIn,
}: AppShellProps) {
  const activeModule = useAppStore((s) => s.activeModule)
  const setActiveModule = useAppStore((s) => s.setActiveModule)

  return (
    <div className="min-h-screen bg-[#FAFAFF] text-[#1C1C1C] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#DADDD8] bg-[#FAFAFF]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 sm:gap-6 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <span className="h-2 w-2 rounded-full bg-[#1C1C1C]" />
              <span className="text-sm font-semibold tracking-[-0.02em] text-[#1C1C1C]">
                Wisdom
              </span>
            </div>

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

          <SyncPill
            syncStatus={syncStatus}
            user={user}
            onSignOut={onSignOut}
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
