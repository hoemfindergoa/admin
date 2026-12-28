import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { BookOpen, CalendarDays, Contact, GraduationCap, LockKeyhole, Mail, MapPin, Pencil, Phone, School, type LucideIcon } from 'lucide-react'
import { SchoolDashboardSurface } from '@/components/school-dashboard-surface'
import { directory } from '@/components/school-directory'
import { OperationsEmpty, OperationsHeader, operationsPanel, PanelHeading } from '@/components/school-operations'
import { franchiseBrandName, FRANCHISE_STATUSES } from '@/utils/franchise-options'
import { schoolDateLabel } from '@/lib/school-date'
import { cn } from '@/lib/utils'
import { EditFranchiseSheet } from '@/components/edit-franchise-sheet'
import { Button } from '@/components/ui/button'

export default async function SettingsPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const supabase = createClient(await cookies())
  
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: org }, { data: member }] = await Promise.all([
    supabase.from('organizations').select('*').eq('id', orgId).single(),
    supabase.from('organization_users').select('role, permissions, status').eq('org_id', orgId).eq('user_id', user.id).maybeSingle(),
  ])

  if (!org) redirect('/dashboard')

  const isOwner = org.owner_id === user.id
  const isAdmin = isOwner || member?.role === 'FRANCHISE_ADMIN'

  if (!isAdmin) {
    return (
      <SchoolDashboardSurface compact franchise>
        <section className={operationsPanel}>
          <OperationsEmpty icon={LockKeyhole} title="Franchise settings">
            You do not have permission to view this page.
          </OperationsEmpty>
        </section>
      </SchoolDashboardSurface>
    )
  }

  const brand = franchiseBrandName(org.franchise_brand)
  const status = FRANCHISE_STATUSES.find(option => option.value === org.status)?.label ?? org.status
  const location = [org.city, org.state].filter(Boolean).join(', ')

  return (
    <SchoolDashboardSurface compact franchise>
      <OperationsHeader scene="settings" title="Franchise settings">School profile, contact details and academic session</OperationsHeader>
      <section className={cn(operationsPanel, 'flex flex-wrap items-center gap-4 p-4 @min-[660px]:p-5')}>
        <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-slate-200 bg-blue-50 @min-[520px]:size-20">
          {org.logo_url ? (
            <img src={org.logo_url} alt={`${org.name} logo`} className="size-full bg-white object-contain p-1.5" />
          ) : (
            <School aria-hidden="true" className="size-8 text-[#1556ad]" strokeWidth={1.6} />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <h2 className="text-lg font-semibold tracking-tight wrap-anywhere text-slate-950 @min-[520px]:text-xl">{org.name}</h2>
          {(brand || status) && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {brand && <span className={directory.tag}>{brand}</span>}
              {status && <span className="rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-700">{status}</span>}
            </div>
          )}
          {location && <p className="text-[13px] wrap-anywhere text-slate-500">{location}</p>}
        </div>
        <EditFranchiseSheet
          org={org}
          trigger={
            <Button className={cn(directory.primary, 'w-full @min-[520px]:w-auto')}>
              <Pencil aria-hidden="true" className="size-4" /> Edit franchise details
            </Button>
          }
        />
      </section>

      <div className="grid min-w-0 grid-cols-1 gap-4 @min-[720px]:grid-cols-2">
        <section className={operationsPanel}>
          <PanelHeading title="School contact" icon={Contact} tone="green" />
          <dl className="divide-y divide-slate-100 px-4 @min-[660px]:px-5">
            <Detail icon={Mail} label="School email" value={org.email} />
            <Detail icon={Phone} label="Mobile number" value={org.phone} />
            <Detail icon={MapPin} label="School address" value={org.address} />
          </dl>
        </section>
        <section className={operationsPanel}>
          <PanelHeading title="Academics" icon={GraduationCap} tone="violet" />
          <dl className="divide-y divide-slate-100 px-4 @min-[660px]:px-5">
            <Detail icon={School} label="Affiliation / board" value={org.affiliation} />
            <Detail icon={BookOpen} label="Course type" value={org.course_type} />
          </dl>
          <dl className="mx-4 grid grid-cols-2 gap-3 border-t border-slate-100 @min-[660px]:mx-5">
            <Detail icon={CalendarDays} label="Session start" value={org.session_start_date && schoolDateLabel(org.session_start_date)} />
            <Detail icon={CalendarDays} label="Session end" value={org.session_end_date && schoolDateLabel(org.session_end_date)} />
          </dl>
        </section>
      </div>
    </SchoolDashboardSurface>
  )
}

function Detail({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value?: string | null }) {
  return (
    <div className="min-w-0 space-y-1.5 py-3.5">
      <dt className="flex items-center gap-2 text-xs text-slate-500">
        <Icon aria-hidden="true" className="size-3.5 shrink-0" />{label}
      </dt>
      <dd className={cn('text-sm font-medium wrap-anywhere whitespace-pre-line tabular-nums', !value ? 'text-slate-500' : Icon === Mail ? 'text-[#1556ad]' : 'text-slate-900')}>
        {value || 'Not set'}
      </dd>
    </div>
  )
}
