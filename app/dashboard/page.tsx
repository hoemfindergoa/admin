import { getOrganizations } from './actions'
import { BookOpen, GraduationCap, IndianRupee, Users, type LucideIcon } from 'lucide-react'
import { SchoolIllustration } from '@/components/school-form'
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
      admin.from('school_classes').select('id', { count: 'exact', head: true }).in('org_id', visibleOrgIds),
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
    <div className="relative isolate -m-4 min-h-[calc(100dvh-3.5rem)] bg-[#f6f9fe] p-4 sm:-mx-8 sm:-mt-12 sm:-mb-8 sm:p-8">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_0%_0%,#e2efff,transparent_58%),radial-gradient(ellipse_at_100%_96%,#e0f6ef,transparent_54%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[url('/franchise-pattern.svg')] bg-top-left opacity-[0.11]" />
      <div className="@container mx-auto flex w-full max-w-[1480px] flex-col gap-7 pb-8 text-slate-950">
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
            <CampusScene />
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
      </div>
    </div>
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

function CampusScene() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-[520px] @min-[460px]:block">
      <svg viewBox="0 0 520 110" fill="none" className="absolute right-0 bottom-0 hidden w-full @min-[820px]:block">
        <path d="M65 110Q219 51 373 99Q461 69 520 81V110Z" fill="#dbeafe" />
        <path d="M113 110Q241 87 323 102Q416 90 520 98V110Z" fill="#ceefdf" />
        <path d="M22 68C87 64 80 21 126 34C167 45 104 74 112 50C120 28 169 73 222 34" stroke="#94b7e8" strokeWidth="1.6" strokeDasharray="3 6" strokeLinecap="round" />
        <path d="M222 31L257 18L242 48L237 35Z" fill="#91b8f2" />
        <path d="M237 35L257 18L233 33L232 42Z" fill="#326aca" />
        <path d="M188 65H235M199 58H222M451 38H489M461 31H477" stroke="#c8dffb" strokeWidth="4" strokeLinecap="round" />
        <g fill="#92d9b9">
          <rect x="255" y="70" width="20" height="30" rx="10" />
          <rect x="460" y="68" width="24" height="33" rx="12" />
        </g>
        <path d="M265 81V106M265 92L260 87M472 81V106M472 92L477 87" stroke="#39977c" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <SchoolIllustration className="absolute right-4 bottom-0 w-32 @min-[660px]:right-10 @min-[660px]:w-44 @min-[820px]:right-[66px] @min-[820px]:w-[188px]" />
    </div>
  )
}
