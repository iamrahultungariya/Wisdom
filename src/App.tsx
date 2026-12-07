import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { domAnimation, LazyMotion, MotionConfig } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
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
import { WatchLaterView } from './features/watch-later/WatchLaterView'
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
  sharedWatchLater,
  onConsumeShare,
}: {
  user: ReturnType<typeof useAuth>['user']
  configured: boolean
  syncStatus: ReturnType<typeof useAuth>['syncStatus']
  onOpenSignIn: () => void
  onSignOut: () => Promise<void>
  sharedWatchLater: { url: string; title?: string } | null
  onConsumeShare: () => void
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
    case 'watch_later':
      return (
        <WatchLaterView
          sharedUrl={sharedWatchLater?.url}
          sharedTitle={sharedWatchLater?.title}
          onConsumeShare={onConsumeShare}
        />
      )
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

  const setActiveModule = useAppStore((s) => s.setActiveModule)
  const [sharedWatchLater, setSharedWatchLater] = useState<{
    url: string
    title?: string
  } | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const moduleParam = params.get('module')
    if (moduleParam === 'schedule') {
      setActiveModule('schedule')
      window.history.replaceState({}, '', '/')
      return
    }

    const isShareTarget =
      window.location.pathname === '/share-target' ||
      params.has('share-target') ||
      params.has('share_url') ||
      params.has('share_text') ||
      params.has('share_title')

    if (!isShareTarget) return

    const rawUrl = params.get('share_url') ?? ''
    const rawText = params.get('share_text') ?? ''
    const rawTitle = params.get('share_title')?.trim() || undefined
    const urlMatch =
      rawUrl.match(/https?:\/\/[^\s<>"']+/i)?.[0] ||
      rawText.match(/https?:\/\/[^\s<>"']+/i)?.[0] ||
      rawUrl.trim() ||
      ''

    const derivedTitle =
      rawTitle ||
      (urlMatch && rawText
        ? rawText.replace(urlMatch, '').replace(/\s+/g, ' ').trim() || undefined
        : undefined)

    const targetValue = urlMatch || rawText.trim()
    if (targetValue) {
      setSharedWatchLater({ url: targetValue, title: derivedTitle })
      setActiveModule('watch_later')
    }
    window.history.replaceState({}, '', '/')
  }, [setActiveModule])

  const handleConsumeShare = useCallback(() => {
    setSharedWatchLater(null)
  }, [])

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
                  sharedWatchLater={sharedWatchLater}
                  onConsumeShare={handleConsumeShare}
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
