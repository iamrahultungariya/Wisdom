import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { domAnimation, LazyMotion, MotionConfig } from 'framer-motion'
import { Toaster } from 'sonner'
import { AppShell } from './components/layout/AppShell'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { CalendarView } from './features/calendar/CalendarView'
import { MoneyView } from './features/money/MoneyView'
import { PostsView } from './features/posts/PostsView'
import { ScheduleView } from './features/schedule/ScheduleView'
import { useAppStore } from './store/useAppStore'

const queryClient = new QueryClient()

function ActiveWorkspace() {
  const activeModule = useAppStore((s) => s.activeModule)

  switch (activeModule) {
    case 'schedule':
      return <ScheduleView />
    case 'calendar':
      return <CalendarView />
    case 'posts':
      return <PostsView />
    case 'money':
      return <MoneyView />
  }
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <LazyMotion features={domAnimation} strict>
          <MotionConfig reducedMotion="user">
            <AppShell>
              <ActiveWorkspace />
            </AppShell>
            <Toaster
              theme="light"
              position="bottom-right"
              toastOptions={{
                className:
                  'bg-[#FAFAFF] text-[#1C1C1C] border border-[#DADDD8] font-sans text-xs shadow-sm',
              }}
            />
          </MotionConfig>
        </LazyMotion>
      </QueryClientProvider>
    </ErrorBoundary>
  )
}

export default App
