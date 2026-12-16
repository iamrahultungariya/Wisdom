import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { domAnimation, LazyMotion, MotionConfig } from 'framer-motion'
import { lazy, memo, Suspense, useCallback, useEffect, useState } from 'react'
import { Toaster } from 'sonner'
import { AppShell } from './components/layout/AppShell'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { useAuth } from './features/auth/useAuth'
import { startReminderEngine } from './lib/reminderEngine'
import { useAppStore } from './store/useAppStore'

const AuthPage = lazy(() =>
  import('./features/auth/AuthPage').then((m) => ({ default: m.AuthPage })),
)
const BhaktiView = lazy(() =>
  import('./features/bhakti/BhaktiView').then((m) => ({
    default: m.BhaktiView,
  })),
)
const CalendarView = lazy(() =>
  import('./features/calendar/CalendarView').then((m) => ({
    default: m.CalendarView,
  })),
)
const HabitsView = lazy(() =>
  import('./features/habits/HabitsView').then((m) => ({
    default: m.HabitsView,
  })),
)
const MoneyView = lazy(() =>
  import('./features/money/MoneyView').then((m) => ({ default: m.MoneyView })),
)
const MarketView = lazy(() =>
  import('./features/market/MarketView').then((m) => ({
    default: m.MarketView,
  })),
)
const PostsView = lazy(() =>
  import('./features/posts/PostsView').then((m) => ({ default: m.PostsView })),
)
const ProfileView = lazy(() =>
  import('./features/profile/ProfileView').then((m) => ({
    default: m.ProfileView,
  })),
)
const ScheduleView = lazy(() =>
  import('./features/schedule/ScheduleView').then((m) => ({
    default: m.ScheduleView,
  })),
)
const WatchLaterView = lazy(() =>
  import('./features/watch-later/WatchLaterView').then((m) => ({
    default: m.WatchLaterView,
  })),
)
const YouTubeView = lazy(() =>
  import('./features/youtube/YouTubeView').then((m) => ({
    default: m.YouTubeView,
  })),
)
const HomeView = lazy(() =>
  import('./features/home/HomeView').then((m) => ({
    default: m.HomeView,
  })),
)
const VisionView = lazy(() =>
  import('./features/vision/VisionView').then((m) => ({
    default: m.VisionView,
  })),
)
const ManifestView = lazy(() =>
  import('./features/manifest/ManifestView').then((m) => ({
    default: m.ManifestView,
  })),
)

function ViewFallback() {
  return (
    <div className="min-h-[240px] flex items-center justify-center">
      <div className="flex items-center gap-2 text-xs text-[#575754]">
        <span className="h-2 w-2 rounded-full bg-[#1C1C1C] animate-pulse" />
        <span>Loading view...</span>
      </div>
    </div>
  )
}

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

const ActiveWorkspace = memo(function ActiveWorkspace({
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
    case 'home':
      return <HomeView user={user} />
    case 'vision':
      return <VisionView />
    case 'manifest':
      return <ManifestView />
    case 'schedule':
      return <ScheduleView />
    case 'habits':
      return <HabitsView />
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
    case 'market':
      return <MarketView />
    case 'bhakti':
      return <BhaktiView />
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
})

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

  const handleConsumeShare = useCallback(() => {
    setSharedWatchLater(null)
  }, [])

  useEffect(() => {
    return startReminderEngine()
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
              <Suspense fallback={<ViewFallback />}>
                <AuthPage
                  verification={verification}
                  onClearVerification={clearVerification}
                  onContinueOffline={enableLocalOnlyMode}
                />
              </Suspense>
            ) : (
              <AppShell
                syncStatus={syncStatus}
                user={user}
                onOpenSignIn={exitLocalOnlyMode}
              >
                <Suspense fallback={<ViewFallback />}>
                  <ActiveWorkspace
                    user={user}
                    configured={configured}
                    syncStatus={syncStatus}
                    onOpenSignIn={exitLocalOnlyMode}
                    onSignOut={signOut}
                    sharedWatchLater={sharedWatchLater}
                    onConsumeShare={handleConsumeShare}
                  />
                </Suspense>
              </AppShell>
            )}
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
      </QueryClientProvider>
    </ErrorBoundary>
  )
}

export default App
