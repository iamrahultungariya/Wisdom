import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { CheckIcon } from '../../components/icons/Icons'
import { Button } from '../../components/ui/Button'
import {
  getAuthRedirectUrl,
  getSupabaseClient,
  isSupabaseConfigured,
} from '../../lib/supabase'
import type { VerificationState } from './useAuth'

type AuthMode = 'signin' | 'signup' | 'forgot'

interface AuthPageProps {
  verification: VerificationState
  onClearVerification: () => void
  onContinueOffline: () => void
}

const inputClass =
  'w-full h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100'

export function AuthPage({
  verification,
  onClearVerification,
  onContinueOffline,
}: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendingEmail, setPendingEmail] = useState<string | null>(null)
  const [resetSent, setResetSent] = useState(false)

  function switchMode(next: AuthMode) {
    setMode(next)
    setError(null)
    setPendingEmail(null)
    setResetSent(false)
    onClearVerification()
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const trimmedEmail = email.trim()
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter a valid email address.')
      return
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      setError('Supabase is not configured in environment variables.')
      return
    }

    if (mode === 'forgot') {
      setSubmitting(true)
      try {
        const redirectTo = getAuthRedirectUrl('/auth/confirm')
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
          trimmedEmail,
          redirectTo ? { redirectTo } : undefined,
        )
        if (resetErr) {
          setError(resetErr.message)
          return
        }
        setResetSent(true)
        toast.success('Password reset email sent')
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'signin') {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        })
        if (signInErr) {
          setError(signInErr.message)
          return
        }
        toast.success('Signed in — syncing your workspace')
      } else {
        const emailRedirectTo = getAuthRedirectUrl('/auth/confirm')
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: emailRedirectTo ? { emailRedirectTo } : undefined,
        })
        if (signUpErr) {
          setError(signUpErr.message)
          return
        }
        if (data.session) {
          toast.success('Account created & signed in')
        } else {
          setPendingEmail(trimmedEmail)
        }
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResendConfirmation() {
    if (!pendingEmail) return
    const supabase = getSupabaseClient()
    if (!supabase) return

    setSubmitting(true)
    try {
      const emailRedirectTo = getAuthRedirectUrl('/auth/confirm')
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email: pendingEmail,
        options: emailRedirectTo ? { emailRedirectTo } : undefined,
      })
      if (resendErr) {
        toast.error(resendErr.message)
      } else {
        toast.success(`Confirmation email resent to ${pendingEmail}`)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFAFF] text-[#1C1C1C] flex flex-col justify-between px-4 py-8">
      <header className="max-w-md w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#1C1C1C]" />
          <span className="text-sm font-semibold tracking-[-0.02em]">
            Wisdom
          </span>
        </div>
        <span className="text-[11px] font-medium text-[#575754] px-2 py-0.5 rounded-[6px] bg-[#EEF0F2] border border-[#DADDD8]">
          Personal OS · v0.5
        </span>
      </header>

      <main className="max-w-md w-full mx-auto my-auto py-8">
        {!isSupabaseConfigured() && (
          <div
            role="alert"
            className="mb-4 rounded-[12px] border border-[#B45309]/30 bg-[#B45309]/8 p-4 text-xs text-[#1C1C1C]"
          >
            <p className="font-semibold">Supabase environment variables missing</p>
            <p className="mt-1 text-[#575754] leading-[1.5]">
              Add <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in
              Vercel Project Settings → Environment Variables, then redeploy.
            </p>
          </div>
        )}

        {/* Verification status banners */}
        {verification.status === 'verifying' && (
          <div className="mb-4 rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] p-4 text-xs text-[#575754]">
            Verifying your email link...
          </div>
        )}

        {verification.status === 'verified' && (
          <div className="mb-4 rounded-[12px] border border-[#15803D]/30 bg-[#15803D]/8 p-4 flex items-start gap-2.5">
            <span className="mt-0.5 text-[#15803D]">
              <CheckIcon size={15} />
            </span>
            <div className="text-xs text-[#1C1C1C]">
              <p className="font-semibold">Email verified</p>
              <p className="mt-0.5 text-[#575754]">{verification.message}</p>
            </div>
          </div>
        )}

        {verification.status === 'error' && (
          <div
            role="alert"
            className="mb-4 rounded-[12px] border border-[#BE123C]/25 bg-[#BE123C]/8 p-4 text-xs text-[#BE123C]"
          >
            <p className="font-semibold">Verification link issue</p>
            <p className="mt-0.5">{verification.message}</p>
          </div>
        )}

        <div className="rounded-[16px] border border-[#DADDD8] bg-[#FAFAFF] p-6 sm:p-7 surface-specular">
          {pendingEmail ? (
            <div className="space-y-4 text-center py-2">
              <div className="mx-auto h-10 w-10 rounded-[10px] bg-[#EEF0F2] border border-[#DADDD8] flex items-center justify-center text-[#1C1C1C]">
                <CheckIcon size={18} />
              </div>
              <div>
                <h1 className="text-lg font-semibold tracking-[-0.02em]">
                  Check your inbox
                </h1>
                <p className="mt-1.5 text-xs text-[#575754] leading-[1.6]">
                  We sent a confirmation link to{' '}
                  <span className="font-medium text-[#1C1C1C]">
                    {pendingEmail}
                  </span>
                  . Click the link in that email to activate cross-device sync.
                </p>
              </div>
              <div className="pt-2 flex flex-col gap-2">
                <Button
                  variant="primary"
                  size="md"
                  disabled={submitting}
                  onClick={() => void handleResendConfirmation()}
                >
                  {submitting ? 'Sending...' : 'Resend confirmation email'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => switchMode('signin')}
                >
                  Back to Sign In
                </Button>
              </div>
            </div>
          ) : resetSent ? (
            <div className="space-y-4 text-center py-2">
              <h1 className="text-lg font-semibold tracking-[-0.02em]">
                Reset link sent
              </h1>
              <p className="text-xs text-[#575754] leading-[1.6]">
                Check <span className="font-medium text-[#1C1C1C]">{email}</span>{' '}
                for instructions to reset your password.
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => switchMode('signin')}
              >
                Back to Sign In
              </Button>
            </div>
          ) : (
            <>
              <div className="mb-5">
                <h1 className="text-xl font-semibold tracking-[-0.03em] leading-[1.15]">
                  {mode === 'signin'
                    ? 'Sign in to Wisdom'
                    : mode === 'signup'
                      ? 'Create your account'
                      : 'Reset password'}
                </h1>
                <p className="mt-1 text-xs text-[#575754]">
                  {mode === 'signin'
                    ? 'Sync your schedule, plans, creator cards, and ledger across devices.'
                    : mode === 'signup'
                      ? 'Start syncing your Personal OS with instant local cache + cloud backup.'
                      : 'Enter your email and we will send a recovery link.'}
                </p>
              </div>

              {mode !== 'forgot' && (
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="grid grid-cols-2 gap-1 p-1 mb-5 rounded-[8px] bg-[#EEF0F2] border border-[#DADDD8]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signin'}
                    onClick={() => switchMode('signin')}
                    className={[
                      'py-1.5 text-xs font-medium rounded-[6px] transition-colors duration-100 cursor-pointer border',
                      mode === 'signin'
                        ? 'bg-[#FAFAFF] text-[#1C1C1C] border-[#DADDD8] surface-specular'
                        : 'text-[#575754] border-transparent hover:text-[#1C1C1C]',
                    ].join(' ')}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signup'}
                    onClick={() => switchMode('signup')}
                    className={[
                      'py-1.5 text-xs font-medium rounded-[6px] transition-colors duration-100 cursor-pointer border',
                      mode === 'signup'
                        ? 'bg-[#FAFAFF] text-[#1C1C1C] border-[#DADDD8] surface-specular'
                        : 'text-[#575754] border-transparent hover:text-[#1C1C1C]',
                    ].join(' ')}
                  >
                    Create Account
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-[#575754] mb-1.5"
                  >
                    Email address<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    autoFocus
                    required
                    placeholder="you@domain.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-medium text-[#575754]"
                      >
                        Password<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-[11px] font-medium text-[#575754] hover:text-[#1C1C1C] cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={
                          mode === 'signin'
                            ? 'current-password'
                            : 'new-password'
                        }
                        required
                        placeholder="At least 6 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={`${inputClass} pr-14`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[#575754] hover:text-[#1C1C1C] cursor-pointer"
                      >
                        {showPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-xs font-medium text-[#575754] mb-1.5"
                    >
                      Confirm password<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
                    </label>
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                )}

                {error && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-[#BE123C] bg-[#BE123C]/8 border border-[#BE123C]/20 rounded-[6px] px-3 py-2"
                  >
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={submitting}
                  className="w-full"
                >
                  {submitting
                    ? 'Please wait...'
                    : mode === 'signin'
                      ? 'Sign In'
                      : mode === 'signup'
                        ? 'Create Account'
                        : 'Send Reset Link'}
                </Button>

                {mode === 'forgot' && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => switchMode('signin')}
                    className="w-full"
                  >
                    Back to Sign In
                  </Button>
                )}
              </form>
            </>
          )}
        </div>

        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={onContinueOffline}
            className="text-xs text-[#575754] hover:text-[#1C1C1C] underline underline-offset-4 cursor-pointer"
          >
            Continue offline without cloud sync
          </button>
        </div>
      </main>

      <footer className="max-w-md w-full mx-auto text-center text-[11px] text-[#575754]">
        Local-first IndexedDB storage · Real-time Supabase sync
      </footer>
    </div>
  )
}
