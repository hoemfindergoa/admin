import { BookOpenCheck, CalendarDays, Check, ChevronDown, Quote } from 'lucide-react'
import { cn } from '@/lib/utils'

export type ClassUpdate = {
  id: string
  class_id: string
  section_id: string | null
  kind: string
  title: string
  body: string
  due_date: string | null
  created_at: string
}

function shortDate(value: string) {
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export function ClassUpdateRow({ item, audience }: { item: ClassUpdate; audience?: string }) {
  const homework = item.kind === 'HOMEWORK'
  const Icon = homework ? BookOpenCheck : Quote

  return (
    <details className="group border-b border-slate-100 last:border-b-0">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 px-4 py-3.5 transition-colors hover:bg-slate-50 focus-visible:outline-blue-500 focus-visible:-outline-offset-2 @min-[520px]:gap-3 @min-[520px]:px-5 [&::-webkit-details-marker]:hidden">
        <Icon aria-hidden="true" className={cn('hidden size-9 shrink-0 rounded-xl p-2 @min-[420px]:block',
          homework ? 'bg-blue-50 text-[#1556ad]' : 'bg-emerald-50 text-emerald-700')} />
        <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <span className="min-w-0 flex-1 basis-48">
            <span className="block text-sm leading-5 font-semibold wrap-anywhere text-slate-900">{item.title}</span>
            <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              {audience && <>
                <span className={cn('font-medium', homework ? 'text-[#1556ad]' : 'text-emerald-700')}>{homework ? 'Homework' : 'Note'}</span>
                <span className="wrap-anywhere">{audience}</span>
              </>}
              <time dateTime={item.created_at} className="tabular-nums">Shared {shortDate(item.created_at)}</time>
            </span>
          </span>
          {item.due_date ? (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 tabular-nums">
              <CalendarDays aria-hidden="true" className="size-3.5" />
              Due {shortDate(`${item.due_date}T00:00:00`)}
            </span>
          ) : homework && <span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">No due date</span>}
        </span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-slate-500 group-open:rotate-180 motion-safe:transition-transform" />
      </summary>
      <div className="mx-4 mb-4 rounded-xl bg-slate-50 px-4 py-3 @min-[520px]:mr-5 @min-[520px]:ml-[68px]">
        <p className="text-sm leading-6 whitespace-pre-wrap wrap-anywhere text-slate-700">{item.body}</p>
        {!audience && <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <Check aria-hidden="true" className="size-3.5" />Shared with this class
        </p>}
      </div>
    </details>
  )
}
