import { getOrganizations } from './actions'
import { BookOpen, GraduationCap, IndianRupee, Users, type LucideIcon } from 'lucide-react'
import { SchoolDashboardSurface } from '@/components/school-dashboard-surface'
import { SchoolScene } from '@/components/school-scene'
import { cn } from '@/lib/utils'
import { FranchiseList } from '@/components/franchise-list'
import { createClient } from '@/utils/supabase/server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createAdminClient } from '@/utils/supabase/admin'
import { getCrmAccess } from '@/utils/crm-access'

export default async function DashboardRootPage() {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)
  const { data: { user } } = await supabase.auth.getUser()

  // The RLS-visible organization list also includes staff memberships, so
  // derive super-admin status from the real owner_id instead of visibility.
  const visibleOrganizations = await getOrganizations()
  const ownedOrgs = visibleOrganizations.filter((org: any) => org.owner_id === user?.id)
  const ownedOrgIds = new Set(ownedOrgs.map((o: any) => o.id))

  // Orgs this user is a staff member of
  const { data: staffRows } = await supabase
    .from('organization_users')
    .select('org_id, role, permissions, status, organizations(id, name, course_type, affiliation, email, phone, session_start_date, session_end_date, logo_url)')
    .eq('user_id', user?.id ?? '')
    .eq('status', 'ACTIVE')

  const staffOrgs = (staffRows ?? [])
    .map((r: any) => r.organizations)
    .filter(Boolean)
    .filter((o: any) => !ownedOrgIds.has(o.id)) // don't duplicate

  const allOrgs = [...ownedOrgs, ...staffOrgs]
  const visibleOrgIds = allOrgs.map((org: any) => org.id)
  const financialOrgIds = [...new Set([
    ...ownedOrgIds,
    ...(staffRows ?? []).filter((row: any) => row.status === 'ACTIVE' && (row.role === 'FRANCHISE_ADMIN' || (Array.isArray(row.permissions) && row.permissions.includes('fees')))).map((row: any) => row.org_id),
  ])]

  let dashboardTotals: { students: number | null; teachers: number | null; classes: number | null; revenue: number | null; financial: boolean } | null = null
  if (visibleOrgIds.length) {
    const admin = createAdminClient()
    const [{ count: students, error: studentsError }, { data: teachers, error: teachersError }, { count: classes, error: classesError }] = await Promise.all([
      admin.from('students').select('id', { count: 'exact', head: true }).in('org_id', visibleOrgIds),
      admin.from('school_teachers').select('status').in('org_id', visibleOrgIds),
      admin.from('school_classes').select('id', { count: 'exact', head: true }).in('org_id', visibleOrgIds).not('name', 'ilike', 'Preschool'),
    ])
    let revenue: number | null = null
    const canSeeFinance = financialOrgIds.length > 0
    if (canSeeFinance) {
      const { data: payments, error } = await admin.from('school_fee_payments').select('amount').in('org_id', financialOrgIds)
      if (!error) revenue = (payments ?? []).reduce((sum, item) => sum + Number(item.amount), 0)
    }
    dashboardTotals = {
      students: studentsError ? null : students ?? 0,
      teachers: teachersError ? null : (teachers ?? []).filter((teacher) => teacher.status === 'ACTIVE').length,
      classes: classesError ? null : classes ?? 0,
      revenue,
      financial: canSeeFinance,
    }
  }
  const money = (amount: number | null) => amount == null ? '—' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount)

  let showCrmLink = false
  if (allOrgs.length === 0 && user) {
    const crmAccess = await getCrmAccess(user.id)
    showCrmLink = crmAccess.canCreateCrmWorkspace || crmAccess.canAccessCrm
    if (crmAccess.isCrmMember) redirect('/crm')
    const { data: teacherProfiles } = await supabase.from('school_teachers').select('org_id').eq('user_id', user.id).eq('status', 'ACTIVE').order('created_at').limit(1)
    if (teacherProfiles?.[0]) redirect(`/teacher/${teacherProfiles[0].org_id}`)
  }

  return (
    <SchoolDashboardSurface>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs" aria-labelledby="franchise-overview">
        <div className="relative isolate overflow-hidden bg-linear-to-r from-white via-[#f7faff] to-[#e8f3ff] px-5 py-6 @min-[660px]:px-7 @min-[660px]:py-7">
          <h1 id="franchise-overview" className="text-[24px] leading-8 font-semibold tracking-[-0.04em] @min-[660px]:text-[28px]">
            Franchise overview
          </h1>
          <p className="mt-1.5 text-[13px] leading-5 text-slate-600">
            {allOrgs.length
              ? `Network totals across ${allOrgs.length} ${allOrgs.length === 1 ? 'school' : 'schools'}.`
              : 'Manage your school branches here.'}
          </p>
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-[47%] items-end justify-end overflow-hidden mask-l-from-80% @min-[520px]:flex">
            <SchoolScene name="neighbourhood" />
          </div>
        </div>
        {dashboardTotals && (
          <>
            <dl className={cn(
              'grid gap-px border-t border-slate-200/80 bg-slate-100',
              dashboardTotals.financial ? 'grid-cols-2 @min-[820px]:grid-cols-4' : '@min-[560px]:grid-cols-3'
            )}>
              <NetworkMetric label="Students" value={dashboardTotals.students} icon={GraduationCap} tone="bg-blue-50 text-[#1556ad]" />
              <NetworkMetric label="Active teachers" value={dashboardTotals.teachers} icon={Users} tone="bg-emerald-50 text-emerald-700" />
              <NetworkMetric label="Classes" value={dashboardTotals.classes} icon={BookOpen} tone="bg-amber-50 text-amber-700" />
              {dashboardTotals.financial && (
                <NetworkMetric label="Collected revenue" value={money(dashboardTotals.revenue)} icon={IndianRupee} tone="bg-rose-50 text-rose-600" />
              )}
            </dl>
            {dashboardTotals.financial && dashboardTotals.revenue == null && (
              <p className="border-t border-amber-100 bg-amber-50 px-5 py-3 text-xs leading-5 text-amber-800">
                Apply the financial ledger section in schema_school_management.sql to enable recorded payment totals.
              </p>
            )}
          </>
        )}
      </section>
      <FranchiseList allOrgs={allOrgs} ownedOrgIds={Array.from(ownedOrgIds)} showCrmLink={showCrmLink} />
    </SchoolDashboardSurface>
  )
}

function NetworkMetric({ label, value, icon: Icon, tone }: {
  label: string
  value: string | number | null
  icon: LucideIcon
  tone: string
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 bg-white p-3 @min-[430px]:px-5 @min-[430px]:py-4 @min-[950px]:relative @min-[950px]:py-5 @min-[950px]:pl-20">
      <dt className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600 @min-[660px]:text-[13px]">
        <span className={cn('grid size-7 shrink-0 place-items-center rounded-[9px] @min-[950px]:absolute @min-[950px]:top-1/2 @min-[950px]:left-6 @min-[950px]:size-10 @min-[950px]:-translate-y-1/2 @min-[950px]:rounded-xl', tone)}>
          <Icon aria-hidden="true" className="size-4 @min-[950px]:size-5" />
        </span>
        {label}
      </dt>
      <dd className="text-[20px] leading-7 font-semibold tracking-[-0.035em] wrap-anywhere tabular-nums @min-[540px]:text-[25px]">{value ?? '—'}</dd>
    </div>
  )
}
