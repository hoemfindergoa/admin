import Link from 'next/link'
import { cookies } from 'next/headers'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { redirect } from 'next/navigation'
import { AuthCard, AuthError, AuthField, authLink, authSpacing } from '@/components/school-auth'
import LoginActions from '../navbar/loginform'

export const metadata = { title: 'Sign in | Best Preschool and Daycare' }

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ message?: string; next?: string }> | { message?: string; next?: string }
}) {
  const params = await searchParams
  const next = params.next && (params.next === '/crm' || params.next.startsWith('/crm/')) ? params.next : '/dashboard'
  const signIn = async (formData: FormData) => {
    'use server'

    const email = formData.get('email') as string
    const password = formData.get('password') as string
    const requestedNext = formData.get('next')
    const destination = typeof requestedNext === 'string' && (requestedNext === '/crm' || requestedNext.startsWith('/crm/')) ? requestedNext : '/dashboard'
    const cookieStore = await cookies()
    const supabase = createClient(cookieStore)
    const { data: authData, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      return redirect(`/login?next=${encodeURIComponent(destination)}&message=Could+not+authenticate+user`)
    }

    if (authData?.user?.email) {
      const authUser = authData.user
      const adminClient = createAdminClient()
      const accountRole = (authUser as any).user_metadata?.role
      await Promise.all([
        adminClient.from('school_teachers').update({ user_id: authUser.id, status: 'ACTIVE' }).eq('email', authUser.email),
        adminClient.from('school_parents').update({ user_id: authUser.id, status: 'ACTIVE' }).eq('email', authUser.email),
        adminClient.from('crm_users').update({ user_id: authUser.id, status: 'ACTIVE' }).eq('email', authUser.email),
      ])
      if (accountRole !== 'TEACHER' && accountRole !== 'PARENT' && accountRole !== 'CRM_MEMBER') {
        await adminClient.from('organization_users').update({ user_id: authUser.id, status: 'ACTIVE' }).eq('email', authUser.email)
      }
      if (destination === '/dashboard' && accountRole === 'TEACHER') {
        const { data: teacher } = await adminClient.from('school_teachers').select('org_id').eq('user_id', authUser.id).eq('status', 'ACTIVE').order('created_at').limit(1).maybeSingle()
        if (teacher?.org_id) return redirect(`/teacher/${teacher.org_id}`)
      }
      if (destination === '/dashboard' && accountRole === 'PARENT') return redirect('/parent')
    }

    return redirect(destination)
  }

  return (
    <AuthCard title="Welcome" accent="back"
      description={next === '/dashboard' ? 'Sign in to your school account' : 'Sign in to your CRM workspace'}>
      <form action={signIn} className={authSpacing}>
        <input type="hidden" name="next" value={next} />
        <AuthField id="email" name="email" type="email" label="Email address" autoComplete="username"
          placeholder="you@example.com" required />
        <AuthField id="password" name="password" type="password" label="Password" autoComplete="current-password"
          placeholder="Enter your password" required
          action={<Link href="/forgot-password" className={authLink}>Forgot your password?</Link>} />
        <AuthError message={params.message} />
        <LoginActions next={next} />
      </form>
    </AuthCard>
  )
}
