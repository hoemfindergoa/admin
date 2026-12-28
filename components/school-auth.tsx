import type { FormEventHandler, InputHTMLAttributes, ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Loader2, Lock, Mail } from 'lucide-react'
import { ThemeToggle } from '@/components/theme-toggle'
import { schoolForm } from '@/components/school-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import logo from '@/public/logonew.png'

export const authSpacing = 'space-y-4 [@media(min-height:820px)]:space-y-5'
export const authLink = 'rounded text-[13px] font-medium text-[#1556ad] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600'

export function AuthCard({ title, accent, description, children, backToLogin }: {
  title: string
  accent: string
  description: string
  children: ReactNode
  backToLogin?: boolean
}) {
  return (
    <div className="relative isolate flex min-h-[calc(100dvh-3.5rem)] flex-col overflow-hidden bg-linear-to-b from-white via-[#f5faff] to-[#dfedff] text-slate-950">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[min(46vw,76dvh)] bg-[url('/school-horizon.svg')] bg-size-[100%_100%] bg-bottom bg-no-repeat" />

      <div className="flex items-center justify-between px-5 py-3 sm:px-8 [@media(min-height:820px)]:py-5">
        <Link href="/" className="inline-flex min-h-9 items-center gap-2 rounded-lg text-[13px] font-medium text-slate-600 hover:text-[#1556ad] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600">
          <ArrowLeft aria-hidden="true" className="size-4" /> Back to home
        </Link>
        <ThemeToggle />
      </div>

      <div className="flex flex-1 items-center justify-center px-4 pt-1 pb-14 [@media(min-height:820px)]:pb-16 [@media(min-height:900px)]:pb-24">
        <section aria-labelledby="auth-title" className="w-full max-w-[438px] rounded-3xl border border-slate-200 bg-white px-5 py-6 shadow-[0_18px_56px_-20px_rgba(22,66,128,0.25)] sm:px-9 [@media(min-height:820px)]:py-8">
          <header className="mb-5 text-center [@media(min-height:820px)]:mb-6">
            <Image src={logo} alt="Best Preschool and Daycare" priority sizes="125px"
              className="mx-auto mb-3 h-16 w-[125px] object-contain [@media(min-height:820px)]:mb-4 [@media(min-height:820px)]:h-20" />
            <h1 id="auth-title" className="text-[30px] leading-tight font-bold tracking-[-0.045em] sm:text-[34px]">
              {title} <span className="relative inline-block text-[#1556ad]">{accent}
                <svg aria-hidden="true" viewBox="0 0 96 9" preserveAspectRatio="none" className="absolute top-[94%] -left-[3%] h-2 w-[106%]">
                  <path d="M1 6Q37-4 95 5Q55 3 6 9Z" fill="#F8BE37" />
                </svg>
              </span>
            </h1>
            <p className="mt-3 text-sm leading-5 text-slate-600">
              {description}
            </p>
          </header>

          {children}
          {backToLogin && (
            <div className="mt-5 text-center">
              <Link href="/login" className={cn(authLink, 'inline-flex items-center gap-1.5 py-1')}>
                <ArrowLeft aria-hidden="true" className="size-3.5" /> Back to sign in
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

type AuthFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string
  type: 'email' | 'password'
  label: string
  action?: ReactNode
}

export function AuthField({ label, action, ...props }: AuthFieldProps) {
  const Icon = props.type === 'email' ? Mail : Lock
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <Label htmlFor={props.id} className={schoolForm.label}>{label}</Label>
        {action}
      </div>
      <div className="relative">
        <Icon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-500" />
        <Input {...props} className={cn(schoolForm.control, 'h-11 rounded-xl pl-10 min-[520px]:text-sm')} />
      </div>
    </div>
  )
}

export function AuthError({ message }: { message?: string | null }) {
  if (!message) return null
  return (
    <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[13px] leading-5 wrap-anywhere text-rose-800">
      <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {message}
    </div>
  )
}

export function AuthSubmit({ pending, pendingLabel, children, disabled }: {
  pending: boolean
  pendingLabel: string
  children: ReactNode
  disabled?: boolean
}) {
  return (
    <Button type="submit" disabled={pending || disabled} aria-busy={pending}
      className={cn(schoolForm.primary, 'h-11 w-full rounded-xl text-sm', pending && 'disabled:opacity-100')}>
      {pending && <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />}
      <span aria-live="polite">{pending ? pendingLabel : children}</span>
      {!pending && <ArrowRight aria-hidden="true" className="size-4" />}
    </Button>
  )
}

export function PasswordLinkCard({ email, setEmail, sent, pending, error, onSubmit, retry = false }: {
  email: string
  setEmail: (value: string) => void
  sent: boolean
  pending: boolean
  error: string | null
  onSubmit: FormEventHandler<HTMLFormElement>
  retry?: boolean
}) {
  if (sent) {
    return (
      <AuthCard title="Check your" accent="email" backToLogin
        description="If an account exists for this email, a password link is on its way.">
        <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[13px] leading-5 text-emerald-800">
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Open the link in this browser to set your password.
        </p>
      </AuthCard>
    )
  }

  return (
    <AuthCard title={retry ? 'Request a' : 'Forgot'} accent={retry ? 'new link' : 'password?'} backToLogin
      description={retry ? 'Use your account email to get a new password setup link.' : 'Enter your account email and we’ll send you a link to reset your password.'}>
      <form onSubmit={onSubmit} className={authSpacing}>
        <AuthField id={retry ? 'setup-email' : 'reset-email'} type="email" label="Email address" autoComplete="email"
          placeholder="you@example.com" required value={email} onChange={event => setEmail(event.target.value)} />
        <AuthError message={error} />
        <AuthSubmit pending={pending} pendingLabel="Sending link…">
          {retry ? 'Email me a password link' : 'Send password link'}
        </AuthSubmit>
      </form>
    </AuthCard>
  )
}
