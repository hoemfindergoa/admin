'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Clock3, ExternalLink } from 'lucide-react'
import { completeActivity } from '@/app/crm/[workspaceId]/activities/actions'
import { toast } from 'sonner'

type ReminderActivity = {
  id: string
  subject: string
  details?: string | null
  due_at?: string | null
  reminder_at?: string | null
  lead_id?: string | null
}

export function CrmRemindersPanel({
  workspaceId,
  activities,
  leadNames,
}: {
  workspaceId: string
  activities: ReminderActivity[]
  leadNames: Record<string, string>
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  function markDone(id: string) {
    setError('')
    setPendingId(id)
    startTransition(async () => {
      try {
        await completeActivity(workspaceId, id)
        toast.success('Reminder marked as done.')
        router.refresh()
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : 'Could not complete this reminder.'
        setError(message)
        toast.error(message)
      } finally {
        setPendingId(null)
      }
    })
  }

  if (activities.length === 0) {
    return (
      <div className="flex min-h-44 flex-col items-center justify-center px-5 py-7 text-center">
        <span className="mb-3 grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
          <Check className="size-5" aria-hidden="true" />
        </span>
        <p className="text-sm font-medium text-[#171717]">You’re all caught up</p>
        <p className="mt-1 max-w-64 text-xs leading-5 text-neutral-500">Reminders you schedule on leads will show up here.</p>
      </div>
    )
  }

  return (
    <div className="@container">
      {error && <p role="alert" className="mx-4 mt-3 rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 sm:mx-5">{error}</p>}
      <div className="divide-y divide-neutral-100">
        {activities.map((item) => {
          const scheduledAt = item.reminder_at ?? item.due_at
          const overdue = !!scheduledAt && new Date(scheduledAt).getTime() < Date.now()
          const saving = pendingId === item.id
          return (
            <article key={item.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-1.5 px-4 py-3 transition-colors hover:bg-[#FAFAFA] sm:px-5">
              <div className="col-span-2 min-w-0 @min-[380px]:col-span-1">
                <h3 className="break-words text-[13px] font-semibold leading-5 tracking-tight">{item.subject}</h3>
                {item.lead_id && leadNames[item.lead_id] && (
                  <p className="mt-0.5 truncate text-xs text-neutral-600" title={leadNames[item.lead_id]}>{leadNames[item.lead_id]}</p>
                )}
              </div>
              <button
                type="button"
                disabled={pending || saving}
                onClick={() => markDone(item.id)}
                className="order-last col-start-2 inline-flex h-8 min-w-[102px] cursor-pointer items-center justify-center gap-1.5 justify-self-end whitespace-nowrap rounded-lg border border-[#EAEAEA] bg-white px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800 disabled:cursor-wait disabled:opacity-60 @min-[380px]:order-none"
              >
                {saving ? (
                  <span className="size-3.5 animate-spin rounded-full border-2 border-emerald-600 border-r-transparent motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <Check className="size-3.5 text-emerald-700" aria-hidden="true" />
                )}
                {saving ? 'Saving…' : 'Mark done'}
              </button>
              {item.details && (
                <p className="col-span-2 line-clamp-2 break-words text-xs leading-[18px] text-neutral-500" title={item.details}>{item.details}</p>
              )}
              {scheduledAt && (
                <time dateTime={scheduledAt} className={`col-span-2 inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium @min-[380px]:col-span-1 @min-[380px]:self-center ${overdue ? 'text-rose-700' : 'text-amber-800'}`}>
                  <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
                  {overdue && <span>Overdue</span>}
                  <span className="font-mono">{new Date(scheduledAt).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
                </time>
              )}
              {item.lead_id && (
                <a href={`/crm/${workspaceId}/leads`} className="inline-flex min-h-7 items-center gap-1.5 justify-self-start rounded text-xs font-medium text-[#245BB5] underline-offset-4 hover:underline @min-[380px]:col-start-2 @min-[380px]:justify-self-end">
                  Open lead <ExternalLink className="size-3" aria-hidden="true" />
                </a>
              )}
            </article>
          )
        })}
      </div>
    </div>
  )
}
