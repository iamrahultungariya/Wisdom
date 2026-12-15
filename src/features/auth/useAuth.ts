import type { EmailOtpType, Session, User } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import {
  attachDexieSyncHooks,
  stopRealtimeSync,
  subscribeSyncStatus,
  syncWithSupabase,
  type SyncStatus,
} from '../../db/sync'
import {
  getSupabaseClient,
  getSupabaseConfig,
  isSupabaseConfigured,
} from '../../lib/supabase'
import { mirrorAuthForSw } from '../../lib/swAuthBridge'

export type VerificationState =
  | { status: 'idle' }
  | { status: 'verifying' }
  | { status: 'verified'; message: string }
  | { status: 'error'; message: string }

const LOCAL_MODE_KEY = 'wisdom-local-only-bypass'

export function useAuth() {
  const configured = isSupabaseConfigured()
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState<boolean>(configured)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    configured ? { state: 'signed_out' } : { state: 'local_only' },
  )
  const [localOnlyBypass, setLocalOnlyBypass] = useState<boolean>(() => {
    if (!configured) return true
    return localStorage.getItem(LOCAL_MODE_KEY) === '1'
  })
  const [authRequested, setAuthRequested] = useState(false)
  const [verification, setVerification] = useState<VerificationState>({
    status: 'idle',
  })

  useEffect(() => {
    attachDexieSyncHooks()
    const unsubscribeSync = subscribeSyncStatus(setSyncStatus)
    return unsubscribeSync
  }, [])

  useEffect(() => {
    const supabase = getSupabaseClient()
    if (!supabase) {
      return
    }

    let mounted = true

    async function initAuth() {
      if (!supabase) return

      // Handle email confirmation / OTP / PKCE callback URLs cleanly
      const url = new URL(window.location.href)
      const tokenHash = url.searchParams.get('token_hash')
      const otpType = url.searchParams.get('type') as EmailOtpType | null
      const code = url.searchParams.get('code')
      const errorDesc =
        url.searchParams.get('error_description') ?? url.searchParams.get('error')

      if (errorDesc) {
        if (mounted) {
          setVerification({ status: 'error', message: errorDesc })
        }
        window.history.replaceState({}, '', '/')
      } else if (tokenHash && otpType) {
        if (mounted) setVerification({ status: 'verifying' })
        const { error } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: otpType,
        })
        if (mounted) {
          if (error) {
            setVerification({ status: 'error', message: error.message })
          } else {
            setVerification({
              status: 'verified',
              message:
                otpType === 'recovery'
                  ? 'Email verified. You can now use your account.'
                  : 'Email verified! Your Wisdom workspace is now synced.',
            })
            localStorage.removeItem(LOCAL_MODE_KEY)
            setLocalOnlyBypass(false)
          }
        }
        window.history.replaceState({}, '', '/')
      } else if (code) {
        if (mounted) setVerification({ status: 'verifying' })
        const { data: existing } = await supabase.auth.getSession()
        if (!existing.session) {
          const { error } = await supabase.auth.exchangeCodeForSession(code)
          if (mounted) {
            if (error) {
              setVerification({ status: 'error', message: error.message })
            } else {
              setVerification({
                status: 'verified',
                message: 'Email verified! Your Wisdom workspace is now synced.',
              })
              localStorage.removeItem(LOCAL_MODE_KEY)
              setLocalOnlyBypass(false)
            }
          }
        } else if (mounted) {
          setVerification({
            status: 'verified',
            message: 'Email verified! Your Wisdom workspace is now synced.',
          })
        }
        window.history.replaceState({}, '', '/')
      }

      const { data } = await supabase.auth.getSession()
      if (!mounted) return
      setSession(data.session)
      setLoading(false)

      if (data.session) {
        const cfg = getSupabaseConfig()
        void mirrorAuthForSw({
          supabaseUrl: cfg.url,
          supabaseAnonKey: cfg.anonKey,
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token,
          expiresAt: data.session.expires_at,
          userId: data.session.user.id,
        })
        void syncWithSupabase()
      } else {
        void mirrorAuthForSw(null)
      }
    }

    void initAuth()

    const { data: authSub } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!mounted) return
        setSession(nextSession)
        if (nextSession) {
          localStorage.removeItem(LOCAL_MODE_KEY)
          setLocalOnlyBypass(false)
          const cfg = getSupabaseConfig()
          void mirrorAuthForSw({
            supabaseUrl: cfg.url,
            supabaseAnonKey: cfg.anonKey,
            accessToken: nextSession.access_token,
            refreshToken: nextSession.refresh_token,
            expiresAt: nextSession.expires_at,
            userId: nextSession.user.id,
          })
          if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
            void syncWithSupabase()
          }
        } else {
          void mirrorAuthForSw(null)
          stopRealtimeSync()
        }
      },
    )

    let lastFocusSync = 0
    const handleOnline = () => {
      void syncWithSupabase()
    }
    const handleOffline = () => {
      // Trigger syncStatus update to offline
      void syncWithSupabase()
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        lastFocusSync = Date.now()
        void syncWithSupabase()
      }
    }
    const handleFocus = () => {
      const now = Date.now()
      if (now - lastFocusSync > 5000) {
        lastFocusSync = now
        void syncWithSupabase()
      }
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      mounted = false
      authSub.subscription.unsubscribe()
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  const enableLocalOnlyMode = useCallback(() => {
    localStorage.setItem(LOCAL_MODE_KEY, '1')
    setLocalOnlyBypass(true)
    setAuthRequested(false)
  }, [])

  const exitLocalOnlyMode = useCallback(() => {
    localStorage.removeItem(LOCAL_MODE_KEY)
    setLocalOnlyBypass(false)
    setAuthRequested(true)
  }, [])

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient()
    stopRealtimeSync()
    if (supabase) {
      await supabase.auth.signOut()
    }
    setSession(null)
  }, [])

  const clearVerification = useCallback(() => {
    setVerification({ status: 'idle' })
  }, [])

  const user: User | null = session?.user ?? null

  return {
    configured,
    loading,
    session,
    user,
    syncStatus,
    localOnlyBypass,
    authRequested,
    verification,
    enableLocalOnlyMode,
    exitLocalOnlyMode,
    signOut,
    clearVerification,
  }
}
