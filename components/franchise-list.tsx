'use client'

import { useState } from 'react'
import { ArrowRight, BarChart3, Building2, CalendarDays, GraduationCap, Mail, MapPin, Phone, Plus, School, Search, Tag } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { schoolForm } from '@/components/school-form'
import { CreateFranchiseSheet } from '@/components/create-franchise-sheet'
import { franchiseBrandName, FRANCHISE_MODELS, FRANCHISE_STATUSES, LITTLE_DREAMERS_BRAND } from '@/utils/franchise-options'
import { statusColors } from '@/components/franchise-setup-fields'
import { cn } from '@/lib/utils'
import { EditFranchiseSheet, type Franchise } from '@/components/edit-franchise-sheet'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export function FranchiseList({ allOrgs, ownedOrgIds, showCrmLink = false }: { allOrgs: Franchise[], ownedOrgIds: string[], showCrmLink?: boolean }) {
  const [search, setSearch] = useState('')
  const [brandFilter, setBrandFilter] = useState<string>('ALL')

  const filteredOrgs = allOrgs.filter(org => {
    const matchesSearch =
      org.name?.toLowerCase().includes(search.toLowerCase()) ||
      org.course_type?.toLowerCase().includes(search.toLowerCase()) ||
      org.model?.toLowerCase().includes(search.toLowerCase()) ||
      org.city?.toLowerCase().includes(search.toLowerCase()) ||
      org.state?.toLowerCase().includes(search.toLowerCase()) ||
      org.authorization_code?.toLowerCase().includes(search.toLowerCase()) ||
      org.email?.toLowerCase().includes(search.toLowerCase()) ||
      org.phone?.toLowerCase().includes(search.toLowerCase())

    const matchesBrand = brandFilter === 'ALL' || franchiseBrandName(org.franchise_brand) === brandFilter

    return matchesSearch && matchesBrand
  })

  const uniqueBrands = Array.from(new Set(allOrgs.map(org => franchiseBrandName(org.franchise_brand)).filter(Boolean)))

  if (allOrgs.length === 0) {
    return (
      <section className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-16 text-center">
        <span className="mb-4 grid size-12 place-items-center rounded-xl bg-blue-50 text-[#1556ad]">
          <Building2 aria-hidden="true" className="size-6" />
        </span>
        <h2 className="text-xl font-semibold tracking-tight">No franchises yet</h2>
        <p className="mt-2 max-w-sm text-[13px] leading-5 text-slate-600">
          Add your first school to see it here. The Sales CRM is available separately.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {showCrmLink && (
            <Button asChild variant="outline" className={cn(schoolForm.secondary, 'gap-2')}>
              <Link href="/crm"><BarChart3 aria-hidden="true" className="size-4" />Open Sales CRM</Link>
            </Button>
          )}
          <CreateFranchiseSheet
            trigger={
              <Button className={cn(schoolForm.primary, 'px-3')}>
                <Plus aria-hidden="true" className="size-4" />
                Create your first franchise
              </Button>
            }
          />
        </div>
      </section>
    )
  }

  return (
    <section aria-labelledby="franchise-list-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 id="franchise-list-title" className="text-xl font-semibold tracking-[-0.035em]">Your franchises</h2>
          <span role="status" className="rounded-[7px] border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-600 tabular-nums">
            {filteredOrgs.length}{filteredOrgs.length !== allOrgs.length && ` of ${allOrgs.length}`}
          </span>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2.5 @min-[940px]:w-auto">
          <div className="relative w-full @min-[680px]:min-w-48 @min-[680px]:flex-1 @min-[940px]:w-[272px] @min-[940px]:flex-none">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="Search franchises by name, course, model, city, state, code, email or phone"
              placeholder="Search franchises…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={cn(schoolForm.control, 'pl-9')}
            />
          </div>
          {uniqueBrands.length > 0 && (
            <div className="w-full min-w-0 @min-[470px]:w-auto @min-[470px]:flex-1 @min-[680px]:w-[276px] @min-[680px]:flex-none">
              <Select value={brandFilter} onValueChange={setBrandFilter}>
                <SelectTrigger aria-label="Filter by brand" className={cn(schoolForm.control, 'gap-2')}>
                  <Tag aria-hidden="true" className="size-4 text-slate-400" />
                  <span className="min-w-0 flex-1 truncate"><SelectValue placeholder="Filter by brand" /></span>
                </SelectTrigger>
                <SelectContent className={schoolForm.menu}>
                  <SelectItem value="ALL">All brands</SelectItem>
                  {uniqueBrands.map(brand => <SelectItem key={brand} value={brand}>{brand}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          {ownedOrgIds.length > 0 && <CreateFranchiseSheet />}
        </div>
      </div>

      {filteredOrgs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
          <Search aria-hidden="true" className="mx-auto mb-3 size-6 text-slate-400" />
          <p className="text-[15px] font-medium wrap-anywhere text-slate-800">
            No franchises found{search && ` for “${search}”`}{brandFilter !== 'ALL' && ` under ${brandFilter}`}
          </p>
          <Button variant="outline" onClick={() => { setSearch(''); setBrandFilter('ALL') }} className={cn(schoolForm.secondary, 'mt-4')}>
            Clear filters
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 @min-[680px]:grid-cols-2 @min-[1060px]:grid-cols-3">
          {filteredOrgs.map(org => (
            <FranchiseCard key={org.id} org={org} canEdit={ownedOrgIds.includes(org.id)} />
          ))}
        </div>
      )}
    </section>
  )
}

const sessionDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

function displayDate(value?: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : sessionDate.format(date)
}

function brandStyle(brand: string) {
  if (brand === LITTLE_DREAMERS_BRAND) return 'border-violet-100 bg-violet-50 text-violet-800 normal-case'
  switch (brand.toLowerCase().replace(/[\s.-]/g, '')) {
    case 'motherhood': return 'border-pink-100 bg-pink-50 text-pink-800'
    case 'cambridge': return 'border-emerald-100 bg-emerald-50 text-emerald-800'
    default: return 'border-blue-100 bg-blue-50 text-[#1556ad]'
  }
}

function FranchiseCard({ org, canEdit }: { org: Franchise; canEdit: boolean }) {
  const location = [org.city, org.state].filter(Boolean).join(', ')
  const model = org.model || org.course_type || 'School'
  const status = FRANCHISE_STATUSES.find(option => option.value === org.status)
  const brand = franchiseBrandName(org.franchise_brand)

  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-[box-shadow,border-color] hover:border-slate-300 hover:shadow-sm focus-within:border-blue-300 @min-[420px]:p-5">
      <div className="flex items-start gap-3">
        <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
          {org.logo_url ? (
            <img src={org.logo_url} alt="" className="size-full bg-white object-contain p-1" />
          ) : (
            <School aria-hidden="true" className="size-6 text-[#1556ad]" strokeWidth={1.65} />
          )}
        </div>
        <div className="min-w-0 flex-1 self-center">
          <h3 className="text-[16px] leading-[22px] font-semibold tracking-[-0.025em] wrap-anywhere text-slate-950">{org.name}</h3>
          {(brand || org.status) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium leading-4">
              {brand && (
                <span className={cn('max-w-full rounded-[6px] border px-1.5 py-0.5 wrap-anywhere capitalize', brandStyle(brand))}>
                  {brand}
                </span>
              )}
              {org.status && (
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', status ? statusColors[status.value] : 'bg-slate-400')} />
                  {status?.label ?? org.status.replaceAll('_', ' ')}
                </span>
              )}
            </div>
          )}
        </div>
        {canEdit && <EditFranchiseSheet org={org} />}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-slate-100 pb-3.5 text-xs leading-5 font-medium text-slate-600">
        <span className="flex min-w-0 items-center gap-1.5 wrap-anywhere">
          <GraduationCap aria-hidden="true" className="size-4 shrink-0 text-slate-400" />
          {FRANCHISE_MODELS.some(option => option === model) ? <span className="capitalize">{model.toLowerCase()}</span> : model}
        </span>
        {location && (
          <span className="flex min-w-0 items-center gap-1.5 wrap-anywhere">
            <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-slate-400" />{location}
          </span>
        )}
      </div>

      <dl className="my-4 flex-1 space-y-2.5 text-[13px] leading-5 text-slate-700 tabular-nums">
        <div className="flex items-center gap-2.5">
          <dt><Mail aria-hidden="true" className="size-4 text-slate-400" /><span className="sr-only">School email</span></dt>
          <dd title={org.email || undefined} className={cn('min-w-0 truncate', org.email && 'text-[#1556ad]')}>{org.email || '—'}</dd>
        </div>
        <div className="flex items-center gap-2.5">
          <dt><Phone aria-hidden="true" className="size-4 text-slate-400" /><span className="sr-only">School mobile</span></dt>
          <dd className="min-w-0 truncate" title={org.phone || undefined}>{org.phone || '—'}</dd>
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <dt className="flex items-center gap-2.5 text-slate-500"><CalendarDays aria-hidden="true" className="size-4 text-slate-400" />Session</dt>
          <dd className="flex flex-wrap items-center gap-x-2">
            <span><span className="sr-only">Start </span>{displayDate(org.session_start_date)}</span>
            <ArrowRight aria-hidden="true" className="size-3.5 text-slate-400" />
            <span><span className="sr-only">End </span>{displayDate(org.session_end_date)}</span>
          </dd>
        </div>
      </dl>

      <Link
        href={`/dashboard/${org.id}`}
        aria-label={`Open dashboard for ${org.name}`}
        className="group flex min-h-10 items-center justify-center gap-2 rounded-[9px] border border-blue-100 bg-blue-50/70 px-3 text-[13px] font-semibold text-[#1556ad] transition-colors hover:border-[#1556ad] hover:bg-[#1556ad] hover:text-white focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        Open dashboard
        <ArrowRight aria-hidden="true" className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
      </Link>
    </article>
  )
}
