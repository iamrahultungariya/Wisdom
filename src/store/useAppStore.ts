import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemeMode = 'light' | 'dark' | 'system'

interface AppUIState {
  theme: ThemeMode
  setTheme: (theme: ThemeMode) => void
}

export const useAppStore = create<AppUIState>()(
  persist(
    (set) => ({
      theme: 'light',
      setTheme: (theme) => set({ theme }),
    }),
    {
      name: 'wisdom-ui-state',
      version: 5,
      partialize: (state) => ({
        theme: state.theme,
      }),
    },
  ),
)
