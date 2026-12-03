import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AccountKind, AppModule } from '../types/domain'

interface AppUIState {
  activeModule: AppModule
  selectedDate: string
  accountFilter: AccountKind | 'all'
  setActiveModule: (module: AppModule) => void
  setSelectedDate: (isoDate: string) => void
  setAccountFilter: (filter: AccountKind | 'all') => void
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

      setActiveModule: (module) => set({ activeModule: module }),
      setSelectedDate: (isoDate) => set({ selectedDate: isoDate }),
      setAccountFilter: (filter) => set({ accountFilter: filter }),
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
