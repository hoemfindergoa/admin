import type { ReactNode } from 'react'

export function CrmLoadingFrame({ label, children, className = '' }: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <div role="status" className={`crm-loading-wave ${className}`}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  )
}

export function Placeholder({ className }: { className: string }) {
  return <div className={`max-w-full shrink-0 rounded-md bg-[#E9EEF5] ${className}`} />
}

const surface = 'min-w-0 overflow-hidden rounded-xl border border-[#EAEAEA] bg-white'

function Metrics() {
  return (
    <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
      {[76, 62, 98, 86].map(width => (
        <div key={width} className={`${surface} px-3 py-2.5 sm:px-4`}>
          <div className="flex h-6 items-center justify-between gap-2">
            <div className="h-3 rounded bg-[#E9EEF5]" style={{ width }} />
            <Placeholder className="size-6" />
          </div>
          <div className="mt-1 flex h-7 items-end justify-between gap-2">
            <Placeholder className="h-6 w-12" />
            <Placeholder className="mb-1 hidden h-2.5 w-2/5 sm:block" />
          </div>
        </div>
      ))}
    </div>
  )
}

function RowList({ leads = false }: { leads?: boolean }) {
  return (
    <div className={surface}>
      <div className="flex h-12 items-center justify-between px-4">
        <Placeholder className="h-3.5 w-36" />
        <Placeholder className="h-3 w-14" />
      </div>
      {Array.from({ length: leads ? 8 : 5 }, (_, index) => (
        <div key={index} className="flex h-16 items-center gap-4 border-t border-neutral-100 px-4">
          {leads && <Placeholder className="size-4" />}
          <div className="min-w-0 flex-1 space-y-2">
            <Placeholder className={index % 2 ? 'h-3 w-2/3' : 'h-3 w-3/4'} />
            <Placeholder className="h-2.5 w-2/5" />
          </div>
          {leads && <div className="hidden flex-1 space-y-2 md:block">
            <Placeholder className="h-3 w-3/4" />
            <Placeholder className="h-2.5 w-1/2" />
          </div>}
          <Placeholder className="hidden h-3 w-1/4 sm:block" />
          <Placeholder className="hidden h-5 w-20 md:block" />
          {leads && <Placeholder className="hidden h-7 w-28 lg:block" />}
          <Placeholder className="h-6 w-20" />
        </div>
      ))}
    </div>
  )
}

export function OverviewPlaceholder() {
  return (
    <div className="space-y-3">
      <Metrics />
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(360px,1fr)]">
        <div className="min-w-0 space-y-3">
          <div className={surface}>
            <div className="space-y-2 border-b border-neutral-100 px-5 py-4">
              <Placeholder className="h-3.5 w-32" />
              <Placeholder className="h-2.5 w-44" />
            </div>
            <div className="space-y-2.5 p-4 sm:px-5">
              {[85, 56, 72, 40, 63, 36, 45, 32, 20].map(width => (
                <div key={width} className="flex h-4 items-center gap-4">
                  <Placeholder className="h-2.5 w-20" />
                  <div className="flex-1 rounded-full bg-neutral-100">
                    <div className="h-1.5 rounded-full bg-[#DFE7F1]" style={{ width: `${width}%` }} />
                  </div>
                  <Placeholder className="h-3 w-6" />
                </div>
              ))}
            </div>
          </div>
          <RowList />
        </div>
        <div className={`${surface} self-start`}>
          <div className="flex h-16 items-center justify-between px-5">
            <Placeholder className="h-4 w-32" />
            <Placeholder className="h-3 w-16" />
          </div>
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="space-y-3 border-t border-neutral-100 p-5">
              <div className="flex items-center justify-between">
                <Placeholder className="h-3 w-1/2" />
                <Placeholder className="h-8 w-24" />
              </div>
              <Placeholder className="h-2.5 w-4/5" />
              <Placeholder className="h-2.5 w-1/3" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function LeadsPlaceholder() {
  return (
    <CrmLoadingFrame label="Loading leads">
      <div className="space-y-3">
        <div className="flex h-14 items-center justify-between gap-3">
          <div className="space-y-2">
            <Placeholder className="h-6 w-20" />
            <Placeholder className="h-3 w-28" />
          </div>
          <Placeholder className="ml-auto hidden h-9 w-40 sm:block" />
          <Placeholder className="h-9 w-28" />
        </div>
        <Metrics />
        <div className={`${surface} flex flex-wrap gap-2 p-2`}>
          <Placeholder className="h-9 w-1/2 sm:w-1/3" />
          <Placeholder className="h-9 w-1/3 sm:w-40" />
          <Placeholder className="h-9 w-full xl:w-auto xl:flex-1" />
        </div>
        <RowList leads />
      </div>
    </CrmLoadingFrame>
  )
}

export function LeadDrawerPlaceholder({ hasProperties }: { hasProperties: boolean }) {
  return (
    <CrmLoadingFrame label="Loading lead details">
      <div className="divide-y divide-neutral-100">
        <div className="grid grid-cols-2 gap-3 px-4 py-4 sm:px-6">
          {hasProperties && <Placeholder className="col-span-2 h-14 w-full" />}
          {[0, 1].map(index => (
            <div key={index} className="space-y-2">
              <Placeholder className="h-3.5 w-16" />
              <Placeholder className="h-9 w-full" />
            </div>
          ))}
        </div>
        <div className="space-y-4 p-5">
          <Placeholder className="h-4 w-32" />
          <div className="flex flex-wrap gap-2">
            {[102, 116, 96, 80, 108, 122, 101].map(width => (
              <div key={width} className="h-7 rounded-md bg-[#E9EEF5]" style={{ width }} />
            ))}
          </div>
          <Placeholder className="h-20 w-full" />
          <Placeholder className="ml-auto h-9 w-28" />
        </div>
        <div className="space-y-4 p-5">
          <Placeholder className="h-4 w-36" />
          <Placeholder className="h-9 w-full" />
          <Placeholder className="h-9 w-3/4" />
        </div>
      </div>
    </CrmLoadingFrame>
  )
}
