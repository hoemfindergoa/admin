import Link from 'next/link'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { ArrowRight, School } from 'lucide-react'
import { createClient } from '@/utils/supabase/server'
import { OperationsHeader, operationsPanel } from '@/components/school-operations'
import { cn } from '@/lib/utils'
import { createAdminClient } from '@/utils/supabase/admin'

export default async function ParentPortalPicker() {
  const supabase = createClient(await cookies())
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: parents, error } = await supabase.from('school_parents').select('id, org_id, name').eq('user_id', user.id).eq('status', 'ACTIVE')
  if (error || !parents?.length) redirect('/login?message=Parent+portal+access+not+found')
  const orgIds = [...new Set(parents.map((parent) => parent.org_id))]
  if (orgIds.length === 1) redirect(`/parent/${orgIds[0]}`)
  const { data: orgs } = await createAdminClient().from('organizations').select('id, name, logo_url').in('id', orgIds)

  return (
    <>
      <OperationsHeader title="Choose a school">
        Open a school linked to your family account.
      </OperationsHeader>
      <nav aria-label="Your schools" className="grid gap-3 @min-[640px]:grid-cols-2">
        {(orgs ?? []).map((org) => (
          <Link key={org.id} href={`/parent/${org.id}`}
            className={cn(operationsPanel, 'group flex items-center gap-3 p-4 transition-colors hover:border-blue-200 hover:bg-blue-50/50 focus-visible:outline-blue-500 sm:gap-4 sm:p-5')}>
            {org.logo_url ? (
              <img src={org.logo_url} alt="" className="size-12 shrink-0 rounded-xl border border-slate-100 bg-[#fff] object-contain p-1" />
            ) : <School aria-hidden="true" className="size-12 shrink-0 rounded-xl bg-blue-50 p-3 text-[#1556ad]" />}
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold tracking-tight text-slate-900">{org.name}</span>
              <span className="mt-1 block text-[13px] text-slate-500">Parent portal</span>
            </span>
            <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-[#1556ad] motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
          </Link>
        ))}
      </nav>
    </>
  )
}
