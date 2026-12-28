'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import { Loader2 } from 'lucide-react'
import { AuthCard, AuthError, AuthField, AuthSubmit, PasswordLinkCard, authSpacing } from '@/components/school-auth'

export default function SetPasswordPage() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [linkSent, setLinkSent] = useState(false)
  const [authReady, setAuthReady] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)
  const [isPending, startTransition] = useTransition()
  const supabase = useMemo(() => createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  ), [])

  useEffect(() => {
    let cancelled = false
    const establishSession = async () => {
      try {
        const url = new URL(window.location.href)
        const tokenHash = url.searchParams.get('token_hash')
        const otpType = url.searchParams.get('type')

        let authError: Error | null = null
        if (tokenHash && otpType && ['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email'].includes(otpType)) {
          const { error: verifyError } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: otpType as 'signup' | 'invite' | 'magiclink' | 'recovery' | 'email_change' | 'email',
          })
          authError = verifyError
        }

        // The browser client handles PKCE codes and URL-fragment sessions during initialization.
        if (tokenHash) {
          url.searchParams.delete('token_hash')
          url.searchParams.delete('type')
          window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
        }

        const { data: { user }, error: userError } = await supabase.auth.getUser()
        if (cancelled) return
        if (authError || userError || !user) {
          setError('This page needs a valid invite or password setup link. Request a fresh password link below.')
          setAuthenticated(false)
        } else {
          setAuthenticated(true)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          console.error('Password setup authentication failed:', cause)
          setError('We could not verify this link. Request a fresh password link below.')
          setAuthenticated(false)
        }
      } finally {
        if (!cancelled) setAuthReady(true)
      }
    }

    void establishSession()
    return () => { cancelled = true }
  }, [supabase])

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('Use a password with at least 8 characters.')
      return
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    startTransition(async () => {
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError || !user) {
        setError('Your sign-in session is missing. Request a fresh password link and open it in this browser.')
        return
      }

      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) {
        setError(updateError.message)
        return
      }
      await fetch('/auth/activate', { method: 'POST' })
      const requestedNext = new URLSearchParams(window.location.search).get('next')
      const parentAppUrl = process.env.NEXT_PUBLIC_PARENT_APP_URL
      const isInternal = !!requestedNext?.startsWith('/') && !requestedNext.startsWith('//')
      const isParentApp = !!parentAppUrl && !!requestedNext && (requestedNext === parentAppUrl || requestedNext.startsWith(`${parentAppUrl}?`) || requestedNext.startsWith(`${parentAppUrl}#`))
      const next = isInternal || isParentApp ? requestedNext as string : '/dashboard'
      if (isParentApp) window.location.assign(next)
      else router.replace(next)
      router.refresh()
    })
  }

  function requestPasswordLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    startTransition(async () => {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/set-password`,
      })
      if (resetError) {
        setError(resetError.message)
        return
      }
      setLinkSent(true)
    })
  }

  if (!authReady) {
    return (
      <AuthCard title="Set your" accent="password" description="We’re checking your invitation or reset link." backToLogin>
        <p role="status" className="flex items-center justify-center gap-2 rounded-xl bg-blue-50 p-3 text-sm font-medium text-[#1556ad]">
          <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" /> Verifying link…
        </p>
      </AuthCard>
    )
  }

  if (!authenticated) {
    return (
      <PasswordLinkCard retry email={email} setEmail={setEmail} sent={linkSent} error={error}
        pending={isPending} onSubmit={requestPasswordLink} />
    )
  }

  return (
    <AuthCard title="Set your" accent="password" backToLogin
      description="Create a password to sign in with your email. You can still use Google to sign in.">
      <form onSubmit={submit} className={authSpacing}>
        <AuthField id="new-password" label="New password" type="password" autoComplete="new-password"
          placeholder="At least 8 characters" minLength={8} required value={password}
          onChange={event => setPassword(event.target.value)} />
        <AuthField id="confirm-password" label="Confirm password" type="password" autoComplete="new-password"
          placeholder="Re-enter your password" minLength={8} required value={confirmPassword}
          onChange={event => setConfirmPassword(event.target.value)} />
        <AuthError message={error} />
        <AuthSubmit pending={isPending} pendingLabel="Saving password…">Save password</AuthSubmit>
      </form>
    </AuthCard>
  )
}
