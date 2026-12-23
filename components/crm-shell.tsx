'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ThemeToggle } from '@/components/theme-toggle'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpRight, BarChart3, Bell, CalendarCheck, Contact,
  LayoutDashboard, LogOut, Megaphone, Menu, Plus, Settings2, Users, Home,
} from 'lucide-react'
import { createBrowserClient } from '@supabase/ssr'
import { getCrmNotificationSnapshot } from '@/app/crm/[workspaceId]/notification-actions'

function playChime(context: AudioContext, frequency: number) {
  const now = context.currentTime
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(frequency, now)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.32, now + 0.025)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3)
  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.start(now)
  oscillator.stop(now + 0.31)
}

export function CrmShell({
  children,
  workspaceId,
  isSuperAdmin,
  role,
  name,
  email,
  avatarUrl,
  notificationCount,
  initialLatestAssignmentId,
  initialNotificationSnapshotReady,
}: {
  children: React.ReactNode
  workspaceId: string
  isSuperAdmin: boolean
  role: string
  name: string
  email?: string
  avatarUrl?: string | null
  notificationCount?: number
  initialLatestAssignmentId?: string | null
  initialNotificationSnapshotReady?: boolean
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [notice, setNotice] = useState('')
  const [activityCount, setActivityCount] = useState(notificationCount ?? 0)
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null)
  const assignmentId = useRef(initialLatestAssignmentId ?? null)
  const hasNotificationBaseline = useRef(!!initialNotificationSnapshotReady)
  const audioContext = useRef<AudioContext | null>(null)
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const supabase = useMemo(() => createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  ), [])
  const base = `/crm/${workspaceId}`
  const drawerId = `crm-navigation-${workspaceId}`
  const isManager = isSuperAdmin || ['SALES_MANAGER', 'CRM_ADMIN'].includes(role)
  const roleLabel = isSuperAdmin ? 'Super Admin' : isManager ? 'Sales Manager' : 'Sales Rep'
  const navigation = [
    {
      label: 'Workspace',
      links: [
        { href: base, label: 'Overview', icon: LayoutDashboard, color: 'text-[#275FA8]' },
        { href: `${base}/leads`, label: 'Leads', icon: Contact, color: 'text-[#128256]' },
        { href: `${base}/activities`, label: 'Activities', icon: CalendarCheck, color: 'text-[#A76B06]' },
      ],
    },
    {
      label: 'Insights',
      links: [
        { href: `${base}/campaigns`, label: 'Campaigns', icon: Megaphone, color: 'text-[#C54540]' },
        { href: `${base}/reports`, label: 'Reports', icon: BarChart3, color: 'text-[#275FA8]' },
      ],
    },
    ...(isSuperAdmin ? [{
      label: 'Manage',
      links: [
        { href: `${base}/automation`, label: 'Automation', icon: Settings2, color: 'text-[#52667F]' },
        { href: `${base}/team`, label: 'Team & access', icon: Users, color: 'text-[#128256]' },
      ],
    }] : []),
  ]

  useEffect(() => {
    setNavigatingTo(null)
  }, [pathname])

  useEffect(() => {
    if (!navigatingTo) return
    const timeout = window.setTimeout(() => setNavigatingTo(null), 15000)
    return () => window.clearTimeout(timeout)
  }, [navigatingTo])

  useEffect(() => {
    const unlockAudio = () => {
      try {
        if (!audioContext.current) audioContext.current = new window.AudioContext()
        if (audioContext.current.state === 'suspended') void audioContext.current.resume()
      } catch { /* Some browsers disable audio contexts. */ }
    }
    window.addEventListener('pointerdown', unlockAudio)
    window.addEventListener('keydown', unlockAudio)
    return () => {
      window.removeEventListener('pointerdown', unlockAudio)
      window.removeEventListener('keydown', unlockAudio)
      if (noticeTimer.current) clearTimeout(noticeTimer.current)
      if (audioContext.current) void audioContext.current.close()
    }
  }, [])

  useEffect(() => {
    let active = true
    async function refreshNotifications() {
      try {
        const snapshot = await getCrmNotificationSnapshot(workspaceId)
        if (!active) return
        setActivityCount(snapshot.activityCount)
        if (!hasNotificationBaseline.current) {
          assignmentId.current = snapshot.latestAssignmentId
          hasNotificationBaseline.current = true
          return
        }
        const newAssignment = !!snapshot.latestAssignmentId && snapshot.latestAssignmentId !== assignmentId.current
        assignmentId.current = snapshot.latestAssignmentId
        if (newAssignment) {
          setNotice('A lead was assigned to you.')
          if (noticeTimer.current) clearTimeout(noticeTimer.current)
          noticeTimer.current = setTimeout(() => setNotice(''), 6500)
          try {
            if (!audioContext.current) audioContext.current = new window.AudioContext()
            const context = audioContext.current
            const chime = () => { if (context.state === 'running') playChime(context, 660) }
            if (context.state === 'suspended') void context.resume().then(chime)
            else chime()
          } catch { /* Sound is best-effort; the live notice still appears. */ }
        }
      } catch { /* A schema upgrade may be pending; keep the shell usable. */ }
    }
    if (!initialNotificationSnapshotReady) void refreshNotifications()
    const interval = window.setInterval(() => void refreshNotifications(), 15000)
    return () => { active = false; window.clearInterval(interval) }
  }, [workspaceId, initialNotificationSnapshotReady])

  async function signOut() {
    await supabase.auth.signOut()
    router.replace('/login')
    router.refresh()
  }

  function selectPage(href: string, label: string) {
    if (href !== pathname) setNavigatingTo(label)
    const drawer = document.getElementById(drawerId) as HTMLInputElement | null
    if (drawer) drawer.checked = false
  }

  const rawName = (name || email || '').trim()
  const emailPrefix = rawName.includes('@') ? (rawName.split('@')[0] ?? '') : rawName
  const initialsSource = emailPrefix.replace(/[._-]+/g, ' ').trim()
  const initialsParts = initialsSource.split(/\s+/).filter(Boolean)
  const firstPart = initialsParts[0]
  const secondPart = initialsParts[1]
  const initials = firstPart && secondPart
    ? `${firstPart.charAt(0)}${secondPart.charAt(0)}`.toUpperCase()
    : (firstPart?.slice(0, 2) || 'U').toUpperCase()
  const currentPage = navigation.flatMap(group => group.links).find(({ href }) =>
    pathname === href || (href !== base && pathname.startsWith(`${href}/`))
  )
  const pageTitle = currentPage?.label ?? 'CRM'
  const isLeadsPage = pathname === `${base}/leads`
  const isOverview = pathname === base

  return (
    <div className="crm-shell drawer lg:drawer-open min-h-screen bg-[#FAFAFA] text-[#171717]">
      <input id={drawerId} type="checkbox" className="drawer-toggle" />
      <div className="drawer-content flex min-h-screen min-w-0 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#EAEAEA] bg-white/95 backdrop-blur">
          <div className={isOverview
            ? 'mx-auto flex min-h-16 w-full max-w-[1600px] items-center gap-2 px-4 py-3 sm:px-6 xl:px-8'
            : 'navbar flex min-h-16 justify-between px-3 sm:px-6'}
          >
            <div className="flex-none lg:hidden">
              <label htmlFor={drawerId} className="btn btn-ghost btn-square drawer-button" aria-label="Open CRM navigation"><Menu className="h-5 w-5" /></label>
            </div>
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              {isOverview ? (
                <div className="min-w-0">
                  <h1 className="truncate text-lg font-semibold tracking-[-0.035em] text-[#171717] sm:text-2xl">Overview</h1>
                  <p className="mt-0.5 hidden text-sm text-neutral-500 sm:block">
                    {isManager
                      ? 'Workspace leads, assignments and team follow-ups'
                      : 'Your assigned leads, follow-ups and recent updates'}
                  </p>
                </div>
              ) : !isLeadsPage && <h1 className="truncate py-4 text-lg font-semibold text-[#171717]">{pageTitle}</h1>}
              {navigatingTo && <span role="status" aria-live="polite" className="badge badge-ghost gap-2 text-xs font-medium text-[#737373]"><span className="loading loading-spinner loading-xs" />Opening {navigatingTo}…</span>}
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
              <ThemeToggle />
              <Link href={`${base}/activities`} className="btn btn-ghost btn-square relative" aria-label="View activities and reminders">
                <Bell className="h-[18px] w-[18px]" />
                {activityCount > 0 && <span className="badge badge-error badge-xs absolute right-1 top-1" />}
              </Link>
              {!isLeadsPage && (
                <Link
                  href={`${base}/leads?new=1`}
                  className={isOverview
                    ? 'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#171717] px-3 text-sm font-medium text-white transition-colors hover:bg-[#0A0A0A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:px-4'
                    : 'btn btn-primary btn-sm gap-2'}
                >
                  <Plus className="size-4" />
                  {isOverview ? 'Add lead' : <><span className="hidden sm:inline">Add lead</span><span className="sm:hidden">Lead</span></>}
                </Link>
              )}
            </div>
          </div>
        </header>
        <main aria-busy={!!navigatingTo} className={`mx-auto w-full max-w-[1600px] flex-1 px-4 pb-8 xl:px-8 ${isLeadsPage || isOverview ? 'py-2 sm:px-6 sm:py-3' : 'py-5 sm:px-6 sm:py-7'}`}>{children}</main>
      </div>

      {notice && <div role="status" aria-live="polite" className="alert fixed right-4 top-20 z-[90] w-[min(24rem,calc(100vw-2rem))] border border-[#EAEAEA] bg-white text-sm text-[#404040] shadow-xl"><Bell className="h-4 w-4 shrink-0 text-[#737373]" /><span>{notice}</span><button type="button" className="btn btn-ghost btn-xs" onClick={() => setNotice('')}>Dismiss</button></div>}

      <div className="drawer-side z-40 lg:w-[88px] lg:overflow-visible">
        <label htmlFor={drawerId} aria-label="Close CRM navigation" className="drawer-overlay" />
        <aside className="crm-sidebar flex h-full w-[min(17rem,90vw)] flex-col overflow-hidden border-r border-[#E2E9F3] bg-white text-[#253954]">
          <Link
            href={base}
            aria-label="Best Preschool and Daycare — Sales CRM overview"
            onClick={() => selectPage(base, 'Overview')}
            className="flex h-[124px] shrink-0 flex-col items-center justify-center gap-1.5"
          >
            <img
              src="/logonew.png"
              alt="Best Preschool and Daycare"
              width={787}
              height={409}
              className="crm-sidebar-logo h-auto w-44 shrink-0 object-contain"
            />
            <span className="whitespace-nowrap text-[10px] font-bold uppercase tracking-[0.16em] text-[#144D95]">Sales CRM</span>
          </Link>

          <nav aria-label="CRM navigation" className="min-h-0 flex-1 space-y-2 overflow-x-hidden overflow-y-auto px-3 pb-3">
            {navigation.map(group => (
              <section key={group.label} aria-label={group.label}>
                <div aria-hidden="true" className="flex h-8 items-center px-3">
                  <span className="crm-sidebar-heading pr-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#697B93]">
                    {group.label}
                  </span>
                  <span className="h-px flex-1 bg-[#E6ECF3]" />
                </div>
                <ul className="space-y-1">
                  {group.links.map(({ href, label, icon: Icon, color }) => {
                    const active = currentPage?.href === href
                    const showCount = label === 'Activities' && activityCount > 0
                    return (
                      <li key={href}>
                        <Link
                          href={href}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => selectPage(href, label)}
                          className={`relative flex h-11 items-center rounded-xl text-[13px] transition-colors ${active
                            ? 'bg-[#EAF2FF] font-semibold text-[#06499D]'
                            : 'font-medium text-[#35465E] hover:bg-[#F3F7FC] hover:text-[#103E7F]'}`}
                        >
                          {active && <span aria-hidden="true" className="absolute left-0 h-5 w-[3px] rounded-full bg-[#0755B2]" />}
                          <span className="crm-sidebar-icon grid w-[52px] shrink-0 place-items-center">
                            <Icon aria-hidden="true" strokeWidth={active ? 2.1 : 1.8} className={`size-5 ${active ? 'text-[#0755B2]' : color}`} />
                          </span>
                          <span className="crm-sidebar-label whitespace-nowrap">{label}</span>
                          {showCount && (
                            <span className="crm-sidebar-count absolute right-3 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C83A38] px-1.5 text-[10px] font-semibold tabular-nums text-white ring-2 ring-white">
                              {activityCount > 99 ? '99+' : activityCount}
                            </span>
                          )}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </nav>

          <div className="shrink-0 border-t border-[#E6ECF3] bg-[#F9FBFE] px-3 py-3">
            {isSuperAdmin && (
              <Link
                href="/dashboard"
                className="mb-2 flex h-10 items-center rounded-xl text-[13px] font-medium text-[#35465E] transition-colors hover:bg-[#EAF2FF] hover:text-[#06499D]"
              >
                <span className="crm-sidebar-icon grid w-[52px] shrink-0 place-items-center">
                  <Home aria-hidden="true" strokeWidth={1.8} className="size-[19px] text-[#275FA8]" />
                </span>
                <span className="crm-sidebar-label whitespace-nowrap">School dashboard</span>
                <ArrowUpRight aria-hidden="true" className="crm-sidebar-label ml-auto mr-3 size-4 shrink-0 text-[#6B7E97]" />
              </Link>
            )}
            <div className="flex h-12 items-center">
              <span className="crm-sidebar-icon grid w-[52px] shrink-0 place-items-center">
                <span className="relative grid size-10 place-items-center overflow-hidden rounded-full border border-[#CDDFF9] bg-[#E5F0FF] text-[13px] font-semibold text-[#104E9C]">
                  {initials}
                  {avatarUrl && (
                    <img
                      src={avatarUrl}
                      alt={`${name || email || 'User'} profile`}
                      className="absolute inset-0 size-full object-cover"
                      onError={event => { event.currentTarget.style.display = 'none' }}
                    />
                  )}
                </span>
              </span>
              <div className="crm-sidebar-label min-w-0 flex-1 pl-1">
                <div className="truncate text-[13px] font-semibold leading-5 text-[#172B48]" title={name || email}>
                  {name || email || 'CRM member'}
                </div>
                <div className="truncate text-xs text-[#60738C]">{roleLabel}</div>
              </div>
              <button
                type="button"
                onClick={signOut}
                aria-label="Sign out"
                title="Sign out"
                className="crm-sidebar-label grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-[#60738C] transition-colors hover:bg-red-50 hover:text-red-700"
              >
                <LogOut className="size-4" />
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
