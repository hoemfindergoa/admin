import type { ReactNode } from 'react'
import type { SchoolSceneName } from '@/components/school-scene'
import { Search, Users } from 'lucide-react'
import { SchoolDashboardSurface, SchoolPageHeader } from '@/components/school-dashboard-surface'
import { schoolForm } from '@/components/school-form'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export const directory = {
  filter: cn(schoolForm.control, 'w-auto max-w-full min-w-0 flex-1 cursor-pointer border px-2.5 text-[13px] @min-[680px]:max-w-48 @min-[680px]:flex-none'),
  primary: cn(schoolForm.primary, 'h-9 gap-1.5 px-3 text-[13px]'),
  secondary: cn(schoolForm.secondary, 'h-9 gap-1.5 px-3 text-[13px]'),
  heading: 'hidden items-center gap-4 border-b border-slate-100 bg-slate-50/80 px-5 py-2.5 text-xs font-medium text-slate-500 @min-[860px]:grid',
  row: 'grid min-w-0 items-center gap-x-4 gap-y-3 border-b border-slate-100 px-4 py-3 text-[13px] text-slate-700 transition-colors last:border-b-0 hover:bg-blue-50/35 @min-[660px]:px-5',
  tag: 'inline-flex max-w-full items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-xs font-medium wrap-anywhere text-[#1556ad]',
  caption: 'mb-1 block text-xs text-slate-500 @min-[860px]:hidden',
}

export function SchoolDirectory({ title, scene, summary, actions, children, filters }: {
  title: string
  scene: SchoolSceneName
  summary: ReactNode
  actions: ReactNode
  filters: ReactNode
  children: ReactNode
}) {
  return (
    <SchoolDashboardSurface compact franchise>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <SchoolPageHeader title={title} scene={scene}>{summary}</SchoolPageHeader>
      </div>
      <section aria-label={title} className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-3 @min-[660px]:px-5 @min-[660px]:py-4">
          <div className="flex min-w-0 flex-1 basis-full flex-wrap items-center gap-2 @min-[1050px]:basis-96">{filters}</div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
        {children}
      </section>
    </SchoolDashboardSurface>
  )
}

export function DirectorySearch({ label, placeholder, value, onChange }: {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="relative min-w-0 basis-full @min-[680px]:min-w-48 @min-[680px]:flex-1">
      <Search aria-hidden="true" className="pointer-events-none absolute top-3 left-3 size-4 text-slate-400" />
      <Input type="search" aria-label={label} title={label} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} className={cn(schoolForm.control, 'pl-9')} />
    </div>
  )
}

const avatarColors = [
  'bg-blue-50 text-[#1556ad]', 'bg-emerald-50 text-emerald-700', 'bg-violet-50 text-violet-700', 'bg-amber-50 text-amber-800',
]
export function PersonAvatar({ name, src, large }: { name: string; src?: string | null; large?: boolean }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => word.charAt(0)).join('').toUpperCase()
  return (
    <span aria-hidden="true" className={cn('grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold', large ? 'size-14 text-lg' : 'size-9 text-xs', avatarColors[(name.charCodeAt(0) || 0) % avatarColors.length])}>
      {src ? <img alt="" src={src} className="size-full object-cover" /> : initials}
    </span>
  )
}

export function DirectoryStatus({ status }: { status: string }) {
  const active = status === 'ACTIVE'
  return (
    <span className={cn('inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium capitalize', active ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800')}>
      <span className={cn('size-1.5 rounded-full', active ? 'bg-emerald-500' : 'bg-amber-500')} />
      {status.toLowerCase().replaceAll('_', ' ')}
    </span>
  )
}

export function DirectoryEmpty({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
      <Users aria-hidden="true" className="mb-3 size-11 rounded-xl bg-blue-50 p-2.5 text-[#1556ad]" />
      <h2 className="text-base font-semibold tracking-tight text-slate-900">{title}</h2>
      <p className="mt-1 max-w-sm text-[13px] leading-5 text-slate-500">{hint}</p>
    </div>
  )
}
