import type { ReactNode } from 'react'
import type { SchoolSceneName } from '@/components/school-scene'
import type { LucideIcon } from 'lucide-react'
import { SchoolPageHeader } from '@/components/school-dashboard-surface'
import { cn } from '@/lib/utils'

export const operationsPanel = 'min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs'

const tones = {
  blue: 'bg-blue-50 text-[#1556ad]',
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-800',
  violet: 'bg-violet-50 text-violet-700',
  rose: 'bg-rose-50 text-rose-700',
}

type IconProps = { icon: LucideIcon; tone: keyof typeof tones }
type Metric = IconProps & { label: string; value: ReactNode; detail?: string; sample?: boolean }

export function OperationsHeader({ title, children, metrics, scene }: {
  title: string; children: ReactNode; metrics?: Metric[]; scene?: SchoolSceneName
}) {
  return (
    <div className={operationsPanel}>
      <SchoolPageHeader title={title} scene={scene}>{children}</SchoolPageHeader>
      {metrics && <OperationsMetrics metrics={metrics} />}
    </div>
  )
}

export function OperationsMetrics({ metrics }: { metrics: Metric[] }) {
  return (
    <dl className={cn('grid gap-px border-t border-slate-200 bg-slate-100 @min-[256px]:grid-cols-2',
      metrics.length === 4 && '@min-[820px]:grid-cols-4')}>
      {metrics.map(({ icon: Icon, tone, label, value, detail, sample }) => (
        <div key={label} className="min-w-0 bg-white px-3 py-3 @min-[480px]:px-4 @min-[660px]:px-5">
          <dt className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-medium text-slate-600">
            <Icon aria-hidden="true" className={cn('hidden size-6 shrink-0 rounded-lg p-1 @min-[480px]:block', tones[tone])} />
            {label}
            {sample && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">Example</span>}
          </dt>
          <dd className="mt-1 text-base font-semibold tracking-tight wrap-anywhere text-slate-950 tabular-nums @min-[400px]:text-xl @min-[660px]:text-2xl">
            {value}
          </dd>
          {detail && <dd className="mt-1 text-[11px] text-slate-500 @min-[400px]:text-xs">{detail}</dd>}
        </div>
      ))}
    </dl>
  )
}

export function PanelHeading({ icon: Icon, tone, title, trailing }: IconProps & { title: string; trailing?: ReactNode }) {
  return (
    <header className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 @min-[660px]:px-5">
      <h2 className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight text-slate-900">
        <Icon aria-hidden="true" className={cn('size-7 shrink-0 rounded-lg p-1.5', tones[tone])} />
        {title}
      </h2>
      {trailing}
    </header>
  )
}

export function OperationsEmpty({ icon: Icon, title, children }: {
  icon: LucideIcon; title: string; children: ReactNode
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1 px-5 py-10 text-center">
      <Icon aria-hidden="true" className="mb-2 size-12 rounded-2xl bg-blue-50 p-3 text-[#1556ad]" />
      <h3 className="text-[15px] font-semibold tracking-tight text-slate-900">{title}</h3>
      <p className="max-w-xs text-[13px] leading-5 text-slate-500">{children}</p>
    </div>
  )
}
