import Link from 'next/link'
import {
  AlertCircle, ArrowRight, ArrowUpRight, CheckCircle2, Contact, Megaphone,
  MessageSquareText, ShieldCheck, Target, Users,
} from 'lucide-react'
import { CrmRemindersPanel } from '@/components/crm-reminders-panel'
import { CrmMetricContent, LeadSource, compactStatusLabel, statusDotColors, statusLabel } from '@/components/crm-lead-display'

const terminalLeadStatuses = new Set(['WON', 'CONVERTED', 'LOST', 'DELETED'])
const successfulLeadStatuses = new Set(['WON', 'CONVERTED'])
const statusOrder = ['NEW', 'CONTACTED', 'RNR', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'CONVERTED', 'LOST']
const panel = 'min-w-0 overflow-hidden rounded-xl border border-[#EAEAEA] bg-white'
const recentColumns = '@min-[620px]:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_110px_100px]'

function PanelHeader({ title, description, link }: {
  title: string
  description?: string
  link?: { href: string; label: string }
}) {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-[#EAEAEA] px-4 py-3 sm:px-5">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
        {description && <p className="mt-0.5 text-xs leading-5 text-neutral-500">{description}</p>}
      </div>
      {link && (
        <Link
          href={link.href}
          aria-label={`${link.label} — ${title}`}
          className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-md text-xs font-medium text-[#245BB5] underline-offset-4 hover:underline"
        >
          {link.label}<ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      )}
    </header>
  )
}

function shortDate(value?: string | null) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export function CrmHome({ data }: { data: any }) {
  const { leads, activities, campaigns, members, notes } = data
  const isManager = data.access.isSuperAdmin || ['SALES_MANAGER', 'CRM_ADMIN'].includes(data.access.role)
  const visibleLeads = leads.filter((lead: any) => lead.status !== 'DELETED')
  const openActivities = activities.filter((activity: any) => !activity.completed_at)
  const overdue = openActivities.filter((activity: any) => {
    const dueAt = activity.reminder_at ?? activity.due_at
    return dueAt && new Date(dueAt) < new Date()
  })
  const openActions = [...openActivities]
    .sort((a: any, b: any) => {
      const reminderPriority = Number(!!b.reminder_at) - Number(!!a.reminder_at)
      if (reminderPriority) return reminderPriority
      const aDue = a.reminder_at ?? a.due_at
      const bDue = b.reminder_at ?? b.due_at
      if (!aDue) return 1
      if (!bDue) return -1
      return new Date(aDue).getTime() - new Date(bDue).getTime()
    })
    .slice(0, 5)

  const leadCount = visibleLeads.length
  const assignedCount = visibleLeads.filter((lead: any) => !!lead.owner_user_id).length
  const unassignedCount = visibleLeads.filter((lead: any) => !lead.owner_user_id).length
  const newLeadCount = visibleLeads.filter((lead: any) => lead.status === 'NEW').length
  const successfulCount = visibleLeads.filter((lead: any) => successfulLeadStatuses.has(lead.status)).length
  const activeLeadCount = visibleLeads.filter((lead: any) => !terminalLeadStatuses.has(lead.status)).length
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const dueLeadCount = visibleLeads.filter((lead: any) => lead.next_follow_up && new Date(`${lead.next_follow_up}T00:00:00`) <= today && !terminalLeadStatuses.has(lead.status)).length
  const activeMembers = members.filter((member: any) => member.status === 'ACTIVE')

  const metricCards = isManager
    ? [
        { label: 'Total leads', value: leadCount, detail: `${activeLeadCount} active in the pipeline`, icon: Contact, accent: 'bg-blue-50 text-blue-700' },
        { label: 'Assigned', value: assignedCount, detail: `Across ${activeMembers.length} active teammates`, icon: Users, accent: 'bg-violet-50 text-violet-700' },
        { label: 'Needs assignment', value: unassignedCount, detail: 'Waiting in the admin queue', icon: Target, accent: 'bg-amber-50 text-amber-700' },
        { label: 'Successful leads', value: successfulCount, detail: 'Won or converted', icon: CheckCircle2, accent: 'bg-emerald-50 text-emerald-700' },
      ]
    : [
        { label: 'My assigned leads', value: leadCount, detail: `${activeLeadCount} active leads to work`, icon: Contact, accent: 'bg-blue-50 text-blue-700' },
        { label: 'New leads', value: newLeadCount, detail: 'Waiting for first contact', icon: Target, accent: 'bg-violet-50 text-violet-700' },
        { label: 'Follow-ups due', value: dueLeadCount, detail: 'Today or overdue', icon: AlertCircle, accent: 'bg-amber-50 text-amber-700' },
        { label: 'Successful leads', value: successfulCount, detail: 'Won or converted', icon: CheckCircle2, accent: 'bg-emerald-50 text-emerald-700' },
      ]

  const statusCounts = statusOrder.map((status) => ({
    status,
    count: visibleLeads.filter((lead: any) => lead.status === status).length,
  }))
  const maxStatusCount = Math.max(...statusCounts.map((status) => status.count), 1)

  const latestNoteByLead = new Map<string, any>()
  for (const note of notes ?? []) {
    if (note.parent_type === 'LEAD' && !latestNoteByLead.has(note.parent_id)) latestNoteByLead.set(note.parent_id, note)
  }
  const memberNameByUserId = new Map<string, string>(members.map((member: any) => [member.user_id, member.name || member.email || 'Team member']))

  const campaignNames = new Map<string, string>(campaigns.map((campaign: any) => [campaign.id, campaign.name]))
  const glance = [
    ...(isManager ? [{ label: 'Active teammates', count: activeMembers.length, href: 'team', icon: Users, accent: 'bg-blue-50 text-blue-700' }] : []),
    { label: 'Campaigns', count: campaigns.length, href: 'campaigns', icon: Megaphone, accent: 'bg-rose-50 text-[#C54540]' },
  ]
  const workspaceId = data.access.workspaceId
  const base = `/crm/${workspaceId}`

  return (
    <div className="crm-overview min-w-0 space-y-3 text-[#171717]">
      <section aria-label="Lead summary" className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {metricCards.map(card => (
          <article key={card.label} className="min-w-0 rounded-xl border border-[#EAEAEA] bg-white px-3 py-2.5 sm:px-4">
            <CrmMetricContent {...card} />
          </article>
        ))}
      </section>

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(360px,1fr)]">
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-3">
          <section className={panel}>
            <PanelHeader
              title="Lead status overview"
              description={isManager ? 'All workspace leads by stage' : 'Your assigned leads by stage'}
              link={{ href: `${base}/leads`, label: 'View leads' }}
            />
            <dl className="space-y-2.5 px-4 py-4 sm:px-5">
              {statusCounts.map(({ status, count }) => (
                <div key={status} className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2 sm:gap-4">
                  <dt className="flex items-center gap-2 text-xs font-medium text-neutral-700" title={status === 'RNR' ? statusLabel(status) : undefined}>
                    <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${statusDotColors[status]}`} />
                    {compactStatusLabel(status)}
                    {status === 'RNR' && <span className="sr-only">Not responding</span>}
                  </dt>
                  <dd className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:gap-4">
                    <span className="h-1.5 rounded-full bg-neutral-100" aria-hidden="true">
                      <span
                        className={`block h-full rounded-full opacity-80 ${statusDotColors[status]}`}
                        style={{ width: `${(count / maxStatusCount) * 100}%` }}
                      />
                    </span>
                    <span className="min-w-10 text-right font-mono text-xs font-medium tabular-nums">{count}</span>
                  </dd>
                </div>
              ))}
            </dl>
            {leadCount === 0 && <p className="px-4 pb-5 text-center text-sm text-neutral-500">No leads in this view yet.</p>}
          </section>

          <section className={`${panel} @container order-2`}>
            <PanelHeader title="Recently updated leads" link={{ href: `${base}/leads`, label: 'View all' }} />
            {visibleLeads.length === 0 ? (
              <div className="flex flex-col items-center px-5 py-12 text-center">
                <Contact className="mb-3 size-6 text-neutral-400" />
                <p className="text-sm font-medium">No leads in this view yet.</p>
                <p className="mt-1 text-xs text-neutral-500">New leads will appear here when they are added or assigned.</p>
              </div>
            ) : (
              <>
                <div aria-hidden="true" className={`hidden items-center gap-3 border-b border-[#EAEAEA] bg-[#FAFAFA] px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-neutral-500 @min-[620px]:grid ${recentColumns}`}>
                  <span>Company / Contact</span>
                  <span>Last remark</span>
                  <span>Source</span>
                  <span>Status</span>
                </div>
                <div className="divide-y divide-neutral-100">
                  {visibleLeads.slice(0, 6).map((lead: any) => {
                    const note = latestNoteByLead.get(lead.id)
                    const remark = note?.body || lead.notes
                    const noteAuthor = note?.created_by_email?.split('@')[0] || memberNameByUserId.get(note?.created_by) || lead.updated_by_email?.split('@')[0] || memberNameByUserId.get(lead.updated_by)
                    const updatedBy = memberNameByUserId.get(lead.updated_by) || lead.updated_by_email?.split('@')[0]
                    const remarkDate = note?.created_at || lead.updated_at
                    return (
                      <article key={lead.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 transition-colors hover:bg-[#FAFAFA] sm:px-5 ${recentColumns}`}>
                        <div className="min-w-0">
                          <h3 className="truncate text-[13px] font-semibold tracking-tight" title={lead.company_name}>{lead.company_name}</h3>
                          <p className="mt-0.5 truncate text-xs text-neutral-600" title={lead.contact_name}>{lead.contact_name}</p>
                          {lead.updated_at && (
                            <p className="mt-1 truncate text-[11px] text-neutral-500" title={updatedBy}>
                              Updated <time dateTime={lead.updated_at} className="font-mono">{shortDate(lead.updated_at)}</time>
                              {updatedBy && ` by ${updatedBy}`}
                            </p>
                          )}
                        </div>
                        <div className={`order-4 col-span-2 min-w-0 @min-[620px]:order-none @min-[620px]:col-span-1 ${remark ? '' : 'hidden @min-[620px]:block'}`}>
                          {remark ? (
                            <div className="flex min-w-0 items-start gap-1.5">
                              <MessageSquareText className="mt-0.5 size-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
                              <div className="min-w-0">
                                <p className="line-clamp-2 whitespace-pre-wrap break-words text-xs leading-[18px] text-neutral-700" title={remark}>{remark}</p>
                                <p className="mt-1 truncate text-[11px] text-neutral-500" title={noteAuthor}>
                                  Remark{noteAuthor && ` by ${noteAuthor}`}
                                  {remarkDate && <time dateTime={remarkDate} className="font-mono"> · {shortDate(remarkDate)}</time>}
                                </p>
                              </div>
                            </div>
                          ) : <span className="text-xs text-neutral-400">—</span>}
                        </div>
                        <div className="order-3 col-span-2 min-w-0 @min-[620px]:order-none @min-[620px]:col-span-1">
                          <LeadSource lead={lead} campaign={campaignNames.get(lead.campaign_id)} />
                        </div>
                        <span
                          title={statusLabel(lead.status)}
                          className="inline-flex min-h-6 items-center gap-1.5 justify-self-end whitespace-nowrap rounded-md border border-[#EAEAEA] bg-white px-2 text-[11px] font-medium text-neutral-700 @min-[620px]:justify-self-start"
                        >
                          <span className={`size-1.5 rounded-full ${statusDotColors[lead.status] ?? 'bg-neutral-400'}`} aria-hidden="true" />
                          {compactStatusLabel(lead.status)}
                        </span>
                      </article>
                    )
                  })}
                </div>
              </>
            )}
          </section>
        </div>

        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-3">
          <section className={`${panel} order-1`}>
            <PanelHeader
              title={isManager ? 'Team follow-ups' : 'My next actions'}
              description="Scheduled reminders first, then other open activities"
              link={{ href: `${base}/activities`, label: 'View all' }}
            />
            {overdue.length > 0 && (
              <div role="status" className="mx-4 mt-3 flex items-center gap-2 rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 sm:mx-5">
                <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                <span><span className="font-mono">{overdue.length}</span> overdue follow-up{overdue.length === 1 ? ' needs' : 's need'} attention</span>
              </div>
            )}
            <CrmRemindersPanel
              workspaceId={workspaceId}
              activities={openActions}
              leadNames={Object.fromEntries(leads.map((lead: any) => [lead.id, lead.company_name]))}
            />
          </section>

          <section className={`${panel} order-3`}>
            <PanelHeader title="Workspace at a glance" />
            <div className="divide-y divide-neutral-100">
              {glance.map(({ label, count, href, icon: Icon, accent }) => (
                <Link key={href} href={`${base}/${href}`} className="group flex items-center gap-3 px-4 py-3 text-[13px] font-medium text-neutral-700 transition-colors hover:bg-[#FAFAFA] hover:text-[#171717] sm:px-5">
                  <span className={`grid size-7 shrink-0 place-items-center rounded-md ${accent}`}><Icon className="size-4" aria-hidden="true" /></span>
                  <span className="flex-1">{label}</span>
                  <span className="font-mono text-sm text-[#171717]">{count}</span>
                  <ArrowUpRight className="size-3.5 text-neutral-400 group-hover:text-[#245BB5]" aria-hidden="true" />
                </Link>
              ))}
            </div>
            <p className="flex items-center gap-2 border-t border-[#EAEAEA] bg-[#FAFAFA] px-4 py-3 text-xs text-neutral-600 sm:px-5">
              <ShieldCheck className="size-4 shrink-0 text-emerald-700" aria-hidden="true" />
              Workspace data is isolated by team access
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
