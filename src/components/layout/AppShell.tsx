import type { ReactNode } from 'react'
import { useAppStore } from '../../store/useAppStore'
import type { AppModule } from '../../types/domain'
import {
  CalendarIcon,
  MoneyIcon,
  PostsIcon,
  ScheduleIcon,
} from '../icons/Icons'

interface AppShellProps {
  children: ReactNode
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

export function AppShell({ children }: AppShellProps) {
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

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[#575754] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] shrink-0">
            <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
            Local-first
          </span>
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
