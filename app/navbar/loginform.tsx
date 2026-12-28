'use client'

import { useEffect, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { createBrowserClient } from '@supabase/ssr'
import { Loader2 } from 'lucide-react'
import { FcGoogle } from 'react-icons/fc'
import { Button } from '@/components/ui/button'
import { AuthError, AuthSubmit } from '@/components/school-auth'
import { schoolForm } from '@/components/school-form'
import { cn } from '@/lib/utils'

export default function LoginActions({ next = '/dashboard' }: { next?: string }) {
  const { pending } = useFormStatus()
  const [openingGoogle, setOpeningGoogle] = useState(false)
  const [googleError, setGoogleError] = useState<string | null>(null)

  useEffect(() => {
    // The browser can restore the pending page when returning from Google.
    const reset = () => setOpeningGoogle(false)
    window.addEventListener('pageshow', reset)
    return () => window.removeEventListener('pageshow', reset)
  }, [])

  async function handleLoginWithGoogle() {
    setGoogleError(null)
    setOpeningGoogle(true)
    try {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
      )
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
          redirectTo: location.origin + '/auth/callback?next=' + encodeURIComponent(next),
        },
      })
      if (error || !data.url) {
        setGoogleError(error?.message || 'Could not open Google sign-in. Please try again.')
        setOpeningGoogle(false)
      }
    } catch {
      setGoogleError('Could not open Google sign-in. Please try again.')
      setOpeningGoogle(false)
    }
  }

  return (
    <>
      <AuthSubmit pending={pending} disabled={openingGoogle} pendingLabel="Signing in…">Sign in</AuthSubmit>
      <div className="flex items-center gap-3 text-xs text-slate-500">
        <span className="h-px flex-1 bg-slate-200" />or<span className="h-px flex-1 bg-slate-200" />
      </div>
      <Button
        variant="outline"
        className={cn(schoolForm.secondary, 'h-11 w-full gap-2.5 rounded-xl text-sm', openingGoogle && 'disabled:opacity-100')}
        onClick={handleLoginWithGoogle}
        type="button"
        disabled={pending || openingGoogle}
        aria-busy={openingGoogle}
      >
        {openingGoogle
          ? <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
          : <FcGoogle aria-hidden="true" className="size-5" />}
        <span aria-live="polite">{openingGoogle ? 'Opening Google…' : 'Continue with Google'}</span>
      </Button>
      {!pending && <AuthError message={googleError} />}
    </>
  )
}
