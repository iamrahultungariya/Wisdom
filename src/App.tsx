import { domAnimation, LazyMotion, MotionConfig } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Toaster } from 'sonner'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { SunsetFarewellPage } from './features/sunset/SunsetFarewellPage'
import { useAppStore } from './store/useAppStore'

export function App() {
  const theme = useAppStore((s) => s.theme)
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  )

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const isDark = theme === 'dark' || (theme === 'system' && systemDark)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#111113' : '#1C1C1C')
    }
  }, [isDark])

  return (
    <ErrorBoundary>
      <LazyMotion features={domAnimation} strict>
        <MotionConfig reducedMotion="user">
          <SunsetFarewellPage />
          <Toaster
            theme={isDark ? 'dark' : 'light'}
            position="bottom-right"
            toastOptions={{
              className:
                'bg-[#FAFAFF] text-[#1C1C1C] border border-[#DADDD8] font-sans text-xs shadow-sm',
            }}
          />
        </MotionConfig>
      </LazyMotion>
    </ErrorBoundary>
  )
}

export default App
