import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  CategoryIconId,
  MoneyCategoryItem,
} from '../features/money/categoryIcons'
import type { AccountKind, AppModule } from '../types/domain'

export type ThemeMode = 'light' | 'dark' | 'system'

interface AppUIState {
  activeModule: AppModule
  selectedDate: string
  accountFilter: AccountKind | 'all'
  pendingWatchLaterPlayId: string | null
  pendingLinkedPlan: { id: string; title: string; date: string } | null
  customMoneyCategories: MoneyCategoryItem[]
  theme: ThemeMode
  setActiveModule: (module: AppModule) => void
  setSelectedDate: (isoDate: string) => void
  setAccountFilter: (filter: AccountKind | 'all') => void
  setPendingWatchLaterPlayId: (id: string | null) => void
  setPendingLinkedPlan: (
    plan: { id: string; title: string; date: string } | null,
  ) => void
  addCustomMoneyCategory: (name: string, icon: CategoryIconId) => MoneyCategoryItem
  deleteCustomMoneyCategory: (id: string) => void
  setTheme: (theme: ThemeMode) => void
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
      activeModule: 'home',
      selectedDate: getTodayIsoDate(),
      accountFilter: 'all',
      pendingWatchLaterPlayId: null,
      pendingLinkedPlan: null,
      customMoneyCategories: [],
      theme: 'light',

      setActiveModule: (module) => set({ activeModule: module }),
      setSelectedDate: (isoDate) => set({ selectedDate: isoDate }),
      setAccountFilter: (filter) => set({ accountFilter: filter }),
      setPendingWatchLaterPlayId: (id) => set({ pendingWatchLaterPlayId: id }),
      setPendingLinkedPlan: (plan) => set({ pendingLinkedPlan: plan }),
      setTheme: (theme) => set({ theme }),
      addCustomMoneyCategory: (name, icon) => {
        const trimmed = name.trim()
        const newCat: MoneyCategoryItem = {
          id: `custom-${crypto.randomUUID()}`,
          name: trimmed,
          icon,
          builtIn: false,
        }
        set((state) => {
          const exists = state.customMoneyCategories.some(
            (c) => c.name.trim().toLowerCase() === trimmed.toLowerCase(),
          )
          if (exists) {
            return {
              customMoneyCategories: state.customMoneyCategories.map((c) =>
                c.name.trim().toLowerCase() === trimmed.toLowerCase()
                  ? { ...c, name: trimmed, icon }
                  : c,
              ),
            }
          }
          return {
            customMoneyCategories: [...state.customMoneyCategories, newCat],
          }
        })
        return newCat
      },
      deleteCustomMoneyCategory: (id) =>
        set((state) => ({
          customMoneyCategories: state.customMoneyCategories.filter(
            (c) => c.id !== id,
          ),
        })),
    }),
    {
      name: 'wisdom-ui-state',
      version: 3,
      migrate: (persistedState: unknown) => {
        const s = (persistedState ?? {}) as Record<string, unknown>
        const removed = new Set([
          'habits',
          'schedule',
          'calendar',
          'manifest',
          'market',
          'posts',
        ])
        if (typeof s.activeModule === 'string' && removed.has(s.activeModule)) {
          s.activeModule = 'home'
        }
        return s
      },
      partialize: (state) => ({
        activeModule: state.activeModule,
        accountFilter: state.accountFilter,
        customMoneyCategories: state.customMoneyCategories,
        theme: state.theme,
      }),
    },
  ),
)
