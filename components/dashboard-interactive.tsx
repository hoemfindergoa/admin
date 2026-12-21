'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import {
  BarChart as RechartsBarChart,
  Bar as RechartsBar,
  XAxis as RechartsXAxis,
  YAxis as RechartsYAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer as RechartsResponsiveContainer,
  CartesianGrid as RechartsCartesianGrid,
} from 'recharts'

import {
  ArrowUpRight, Banknote, BookOpen, CalendarCheck, ChevronRight, Clock, Flag,
  GraduationCap, IndianRupee, LayoutGrid, School, Users, type LucideIcon,
} from 'lucide-react'
import { SchoolDashboardSurface, SchoolPageHeader } from '@/components/school-dashboard-surface'
import { cn } from '@/lib/utils'

// Cast to any to resolve React 18 vs 19 type mismatch in recharts JSX elements
const BarChart = RechartsBarChart as any
const Bar = RechartsBar as any
const XAxis = RechartsXAxis as any
const YAxis = RechartsYAxis as any
const Tooltip = RechartsTooltip as any
const ResponsiveContainer = RechartsResponsiveContainer as any
const CartesianGrid = RechartsCartesianGrid as any

type DashboardProps = {
  orgId: string
  orgName: string
  isOwner: boolean
  permissions: string[]
  metrics: {
    studentCount: number | null
    activeTeachers: number
    pendingTeachers: number
    classCount: number | null
  }
  finance: { collectedMonth: number | null; expenseMonth: number | null; paymentLedgerReady: boolean }
  events: { id: string; start_date: string; title: string; event_type: string; is_full_day: boolean }[]
  attendanceStats: Record<string, { present: number; late: number; absent: number }>
}

const tones = {
  blue: 'bg-blue-50 text-[#1556ad]',
  green: 'bg-emerald-50 text-emerald-700',
  gold: 'bg-amber-50 text-amber-700',
  coral: 'bg-rose-50 text-rose-600',
  violet: 'bg-violet-50 text-violet-700',
}
type Tile = { title: string; icon: LucideIcon; color: keyof typeof tones }
type MetricProps = Tile & { value: number | string | null; note: string; href: string | null }

const panel = 'min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs'
const linkFocus = 'transition-colors hover:bg-blue-50/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600'

function MetricCard({ title, value, note, icon: Icon, color, href }: MetricProps) {
  const content = (
    <>
      <div className="flex items-center gap-2 text-[13px] font-medium text-slate-600">
        <span className={cn('hidden size-8 shrink-0 place-items-center rounded-[10px] @min-[360px]:grid', tones[color])}>
          <Icon className="size-[18px]" aria-hidden="true" />
        </span>
        {title}
        {href && <ChevronRight aria-hidden="true" className="ml-auto hidden size-4 text-slate-400 group-hover:text-blue-700 @min-[580px]:block" />}
      </div>
      <p className="mt-2 text-[22px] leading-7 font-semibold tracking-[-0.035em] wrap-anywhere tabular-nums @min-[740px]:text-[26px]">{value ?? '—'}</p>
      <p className="mt-1 text-xs leading-4 text-slate-500">{note}</p>
    </>
  )
  const style = 'group min-w-0 bg-white p-3 @min-[580px]:px-5 @min-[580px]:py-4'
  return href
    ? <Link className={cn(style, linkFocus)} href={href}>{content}</Link>
    : <div className={style}>{content}</div>
}

function PanelHeading({ icon: Icon, title, href, action }: { icon: LucideIcon; title: string; href?: string; action?: string }) {
  return (
    <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 @min-[660px]:px-5">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.02em]">
        <Icon aria-hidden="true" className="size-[18px] text-[#1556ad]" />{title}
      </h2>
      {href && (
        <Link href={href} className="inline-flex items-center gap-1 rounded text-xs font-medium text-[#1556ad] hover:underline focus-visible:outline-blue-600">
          {action}<ArrowUpRight aria-hidden="true" className="size-3.5" />
        </Link>
      )}
    </div>
  )
}

const attendanceColors = { Present: '#25AD83', Late: '#F6B942', Absent: '#F07378' }

export function DashboardInteractive({
  orgId, orgName, metrics, finance, events, attendanceStats, permissions, isOwner
}: DashboardProps) {

  const isAdmin = isOwner || permissions.includes('FRANCHISE_ADMIN')
  const canSeeFinance = isAdmin || permissions.includes('fees')
  const canSeeExpenses = isAdmin || permissions.includes('expenses')
  const canSeeStudents = isAdmin || permissions.includes('students') || permissions.includes('manage_school')
  const canManageSchool = isAdmin || permissions.includes('manage_school')
  const canSeeAttendance = isAdmin || permissions.includes('attendance')
  const canSeeSchedules = isAdmin || permissions.includes('schedules')

  const money = (amount: number | null) => amount == null ? '—' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount)

  const quickLinks: (Tile & { detail: string; href: string })[] = []
  const base = `/dashboard/${orgId}`
  if (canSeeStudents) quickLinks.push({ title: 'Admission & students', detail: 'Student records', href: `${base}/students`, icon: GraduationCap, color: 'blue' })
  if (canManageSchool) {
    quickLinks.push({ title: 'Staff directory', detail: 'Teaching staff', href: `${base}/staff`, icon: Users, color: 'green' })
    quickLinks.push({ title: 'Manage school', detail: 'Classes & subjects', href: `${base}/school`, icon: School, color: 'gold' })
  }
  if (canSeeFinance) quickLinks.push({ title: 'Fee management', detail: 'Collect & track fees', href: `${base}/fees`, icon: Banknote, color: 'green' })
  if (canSeeAttendance) quickLinks.push({ title: 'Attendance', detail: 'Daily registers', href: `${base}/attendance`, icon: CalendarCheck, color: 'blue' })
  if (canSeeSchedules) quickLinks.push({ title: 'Timetables', detail: 'Class routines', href: `${base}/schedules`, icon: Clock, color: 'violet' })

  // Transform attendance data for recharts
  const chartData = useMemo(() => {
    return Object.entries(attendanceStats).map(([className, stats]) => {
      const total = stats.present + stats.absent + stats.late
      const percentage = total > 0 ? Math.round((stats.present / total) * 100) : 0
      return {
        name: className,
        Present: stats.present,
        Absent: stats.absent,
        Late: stats.late,
        Percentage: percentage
      }
    })
  }, [attendanceStats])

  const showSummary = canSeeSchedules || canSeeFinance || canSeeExpenses

  return (
    <SchoolDashboardSurface franchise compact>
      <section className={panel}>
        <SchoolPageHeader title="Dashboard">
          <p className="flex items-center gap-1.5">
            <School aria-hidden="true" className="size-4 shrink-0 text-[#1556ad]" />
            <span title={orgName} className="truncate">{orgName}</span>
          </p>
        </SchoolPageHeader>
        <div className="grid gap-px border-t border-slate-200 bg-slate-100 @min-[252px]:grid-cols-2 @min-[780px]:grid-cols-4">
          <MetricCard title="Students" value={metrics.studentCount} note="Enrolled students" icon={GraduationCap} color="blue" href={canSeeStudents ? `${base}/students` : null} />
          <MetricCard title="Active teachers" value={metrics.activeTeachers} note={metrics.pendingTeachers ? `${metrics.pendingTeachers} pending invites` : 'Teaching staff'} icon={Users} color="green" href={canManageSchool ? `${base}/staff` : null} />
          <MetricCard title="Classes" value={metrics.classCount} note="Configured classes" icon={BookOpen} color="gold" href={canManageSchool ? `${base}/school` : null} />
          <MetricCard title="Revenue" value={money(finance.collectedMonth)} note={finance.paymentLedgerReady ? 'Fees collected this month' : 'Ledger not ready'} icon={IndianRupee} color="coral" href={canSeeFinance ? `${base}/fees` : null} />
        </div>
      </section>

      <div className={cn('grid items-start gap-4', showSummary && quickLinks.length > 0 && '@min-[860px]:grid-cols-[minmax(0,1.9fr)_minmax(300px,1fr)]')}>
        {quickLinks.length > 0 && (
          <div className="grid min-w-0 gap-4">
            {canSeeAttendance && (
              <section className={panel}>
                <PanelHeading title="Today’s attendance" icon={CalendarCheck} href={`${base}/attendance`} action="View register" />
                {chartData.length > 0 ? (
                  <div className="p-4">
                    <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-slate-600">
                      {Object.entries(attendanceColors).map(([label, color]) => (
                        <span key={label} className="inline-flex items-center gap-1.5">
                          <span className="size-2 rounded-full" style={{ backgroundColor: color }} />{label}
                        </span>
                      ))}
                    </div>
                    <div className="overflow-x-auto [scrollbar-width:thin]">
                      <div className="h-48 w-full" style={{ minWidth: chartData.length * 76 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={chartData} margin={{ top: 8, right: 10, left: -26, bottom: 0 }} maxBarSize={36}>
                            <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="#e2e8f0" />
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} dy={6} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                            <Tooltip cursor={{ fill: '#f5f9ff' }} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13 }} />
                            <Bar dataKey="Present" stackId="a" fill={attendanceColors.Present} radius={[0, 0, 4, 4]} isAnimationActive={false} />
                            <Bar dataKey="Late" stackId="a" fill={attendanceColors.Late} isAnimationActive={false} />
                            <Bar dataKey="Absent" stackId="a" fill={attendanceColors.Absent} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex min-h-44 flex-col items-center justify-center gap-3 p-5 text-center text-[13px] text-slate-500">
                    <CalendarCheck aria-hidden="true" className="size-10 rounded-xl bg-blue-50 p-2 text-[#4375b6]" />
                    No attendance records for today.
                  </div>
                )}
              </section>
            )}
            <section className={panel}>
              <PanelHeading icon={LayoutGrid} title="Quick links" />
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,205px),1fr))] gap-2 p-3">
                {quickLinks.map(({ title, detail, href, icon: Icon, color }) => (
                  <Link key={href} href={href} className={cn('group flex items-center gap-2.5 rounded-xl border border-slate-100 p-3 hover:border-blue-100', linkFocus)}>
                    <span className={cn('grid size-9 shrink-0 place-items-center rounded-[10px]', tones[color])}>
                      <Icon aria-hidden="true" className="size-[18px]" />
                    </span>
                    <div>
                      <p className="text-[13px] font-semibold text-slate-800 group-hover:text-[#1556ad]">{title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{detail}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          </div>
        )}
        {showSummary && (
          <div className="grid min-w-0 gap-4">
            {canSeeSchedules && (
              <section className={panel}>
                <PanelHeading icon={Flag} title="Upcoming events" href={`${base}/schedules`} action="View all" />
                {events.length ? (
                  <ul className="max-h-[15.75rem] divide-y divide-slate-100 overflow-y-auto [scrollbar-width:thin]">
                    {events.map((event) => {
                      const date = new Date(event.start_date)
                      const holiday = event.event_type === 'HOLIDAY'
                      return (
                        <li key={event.id}>
                          <Link href={`${base}/schedules`} className={cn('flex items-center gap-3 px-5 py-3', linkFocus)}>
                            <time dateTime={event.start_date} className={cn('flex size-11 shrink-0 flex-col items-center justify-center rounded-xl font-semibold', holiday ? tones.coral : tones.blue)}>
                              <span className="text-[10px] tracking-wide uppercase">{date.toLocaleString('default', { month: 'short' })}</span>
                              <span className="text-base leading-5 tabular-nums">{date.getDate()}</span>
                            </time>
                            <div className="min-w-0">
                              <h3 className="text-[13px] font-semibold wrap-anywhere text-slate-800">{event.title}</h3>
                              <p className="mt-1 text-xs text-slate-500">
                                <span className="capitalize">{event.event_type?.toLowerCase().replaceAll('_', ' ')}</span>
                                {event.is_full_day && ' · Full day'}
                              </p>
                            </div>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <div className="flex min-h-44 flex-col items-center justify-center gap-3 p-5 text-center text-[13px] text-slate-500">
                    <Flag aria-hidden="true" className="size-10 rounded-xl bg-amber-50 p-2 text-amber-600" />
                    No upcoming events scheduled.
                  </div>
                )}
              </section>
            )}

            {(canSeeFinance || canSeeExpenses) && (
              <section className={panel}>
                <PanelHeading icon={Banknote} title="Finances this month" />
                <div className="divide-y divide-slate-100 text-[13px] font-medium text-slate-600">
                  {canSeeFinance && (
                    <Link href={`${base}/fees`} className={cn('flex flex-wrap items-center gap-2 px-5 py-4', linkFocus)}>
                      Income
                      <span className="ml-auto text-[17px] font-semibold tracking-tight wrap-anywhere text-emerald-700 tabular-nums">{money(finance.collectedMonth)}</span>
                      <ChevronRight aria-hidden="true" className="size-4 text-slate-400" />
                    </Link>
                  )}
                  {canSeeExpenses && (
                    <Link href={`${base}/expenses`} className={cn('flex flex-wrap items-center gap-2 px-5 py-4', linkFocus)}>
                      Expenses
                      <span className="ml-auto text-[17px] font-semibold tracking-tight wrap-anywhere text-rose-600 tabular-nums">{money(finance.expenseMonth)}</span>
                      <ChevronRight aria-hidden="true" className="size-4 text-slate-400" />
                    </Link>
                  )}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </SchoolDashboardSurface>
  )
}
