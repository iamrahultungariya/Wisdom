import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { domAnimation, LazyMotion, MotionConfig } from 'framer-motion'
import { Toaster } from 'sonner'
import { AppShell } from './components/layout/AppShell'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { AuthPage } from './features/auth/AuthPage'
import { useAuth } from './features/auth/useAuth'
import { CalendarView } from './features/calendar/CalendarView'
import { MoneyView } from './features/money/MoneyView'
import { PostsView } from './features/posts/PostsView'
import { ProfileView } from './features/profile/ProfileView'
import { ScheduleView } from './features/schedule/ScheduleView'
import { YouTubeView } from './features/youtube/YouTubeView'
import { useAppStore } from './store/useAppStore'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

function ActiveWorkspace({
  user,
  configured,
  syncStatus,
  onOpenSignIn,
  onSignOut,
}: {
  user: ReturnType<typeof useAuth>['user']
  configured: boolean
  syncStatus: ReturnType<typeof useAuth>['syncStatus']
  onOpenSignIn: () => void
  onSignOut: () => Promise<void>
}) {
  const activeModule = useAppStore((s) => s.activeModule)

  switch (activeModule) {
    case 'schedule':
      return <ScheduleView />
    case 'calendar':
      return <CalendarView />
    case 'posts':
      return <PostsView />
    case 'youtube':
      return <YouTubeView />
    case 'money':
      return <MoneyView />
    case 'profile':
      return (
        <ProfileView
          user={user}
          configured={configured}
          syncStatus={syncStatus}
          onOpenSignIn={onOpenSignIn}
          onSignOut={onSignOut}
        />
      )
  }
}

export function App() {
  const {
    configured,
    loading,
    user,
    syncStatus,
    localOnlyBypass,
    authRequested,
    verification,
    enableLocalOnlyMode,
    exitLocalOnlyMode,
    signOut,
    clearVerification,
  } = useAuth()

  const showAuthPage =
    authRequested || (configured && !loading && !user && !localOnlyBypass)

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <LazyMotion features={domAnimation} strict>
          <MotionConfig reducedMotion="user">
            {loading ? (
              <div className="min-h-screen bg-[#FAFAFF] flex items-center justify-center">
                <div className="flex items-center gap-2 text-xs text-[#575754]">
                  <span className="h-2 w-2 rounded-full bg-[#1C1C1C] animate-pulse" />
                  <span>Loading Wisdom...</span>
                </div>
              </div>
            ) : showAuthPage ? (
              <AuthPage
                verification={verification}
                onClearVerification={clearVerification}
                onContinueOffline={enableLocalOnlyMode}
              />
            ) : (
              <AppShell
                syncStatus={syncStatus}
                user={user}
                onOpenSignIn={exitLocalOnlyMode}
              >
                <ActiveWorkspace
                  user={user}
                  configured={configured}
                  syncStatus={syncStatus}
                  onOpenSignIn={exitLocalOnlyMode}
                  onSignOut={signOut}
                />
              </AppShell>
            )}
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
