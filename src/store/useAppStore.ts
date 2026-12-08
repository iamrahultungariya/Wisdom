import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AccountKind, AppModule } from '../types/domain'

interface AppUIState {
  activeModule: AppModule
  selectedDate: string
  accountFilter: AccountKind | 'all'
  pendingWatchLaterPlayId: string | null
  setActiveModule: (module: AppModule) => void
  setSelectedDate: (isoDate: string) => void
  setAccountFilter: (filter: AccountKind | 'all') => void
  setPendingWatchLaterPlayId: (id: string | null) => void
}

function getTodayIsoDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export const useAppStore = create<AppUIState>()(
  persist(
    (set) => ({
      activeModule: 'money',
      selectedDate: getTodayIsoDate(),
      accountFilter: 'all',
      pendingWatchLaterPlayId: null,

      setActiveModule: (module) => set({ activeModule: module }),
      setSelectedDate: (isoDate) => set({ selectedDate: isoDate }),
      setAccountFilter: (filter) => set({ accountFilter: filter }),
      setPendingWatchLaterPlayId: (id) => set({ pendingWatchLaterPlayId: id }),
    }),
    {
      name: 'wisdom-ui-state',
      partialize: (state) => ({
        activeModule: state.activeModule,
        accountFilter: state.accountFilter,
      }),
    },
  ),
)
