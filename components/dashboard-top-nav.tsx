"use client"

import { useEffect, useState } from "react"
import { Building2, Calendar, ChevronDown, User, LogOut, Check, LayoutGrid, Settings, ArrowUpRight } from "lucide-react"
import { Button } from "./ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu"
import { createBrowserClient } from '@supabase/ssr'
import { useRouter } from "next/navigation"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { ThemeToggle } from '@/components/theme-toggle'

interface OrgOption {
  id: string
  name: string
  logo_url?: string | null
}

interface DashboardTopNavProps {
  orgId: string
  orgName?: string
  orgLogo?: string | null
  allOrgs?: OrgOption[]
  isSuperAdmin?: boolean
  canManageSettings?: boolean
  email?: string
}

const menu = 'rounded-xl border-slate-200 bg-white p-1.5 text-slate-800 shadow-lg [&_[role=menuitem]]:cursor-pointer [&_[role=menuitem]]:rounded-lg [&_[role=menuitem]]:py-2 [&_[role=menuitem]]:text-[13px] [&_[role=menuitem]:focus]:bg-blue-50 [&_[role=menuitem]:focus]:text-[#1556ad] [&_[role=separator]]:bg-slate-100'
const control = 'h-9 cursor-pointer gap-2 rounded-[10px] text-[13px] font-medium text-slate-700 hover:bg-blue-50 hover:text-[#10468f] focus-visible:ring-blue-500 data-[state=open]:bg-blue-50'

function SchoolLogo({ src }: { src?: string | null }) {
  return (
    <span className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-lg bg-blue-50 text-[#1556ad]">
      {src ? <img alt="" className="size-full object-contain" src={src} /> : <Building2 className="size-4" aria-hidden="true" />}
    </span>
  )
}

export function DashboardTopNav({
  orgId, orgName = "Franchise", orgLogo, allOrgs = [], isSuperAdmin = false, canManageSettings = false, email,
}: DashboardTopNavProps) {
  const [date, setDate] = useState('')
  useEffect(() => {
    const formatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })
    const update = () => setDate(formatter.format(new Date()))
    update()
    const timer = window.setInterval(update, 60000)
    return () => window.clearInterval(timer)
  }, [])

  const router = useRouter()
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <header data-school-nav className="@container/nav sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-md sm:px-6">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" aria-label={`Switch franchise, ${orgName}`} className={cn(control, '-ml-1 min-w-0 max-w-[24rem] px-1 pr-2')}>
            <SchoolLogo src={orgLogo} />
            <span className="truncate font-semibold tracking-[-0.01em] text-slate-900">{orgName}</span>
            <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-slate-500" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className={cn(menu, 'w-[min(20rem,90vw)]')}>
          <DropdownMenuLabel className="text-xs font-medium text-slate-500">Switch franchise</DropdownMenuLabel>
          <div className="max-h-[50dvh] overflow-y-auto [scrollbar-width:thin]">
            {allOrgs.map(org => (
              <DropdownMenuItem
                key={org.id}
                textValue={org.name}
                className={cn('gap-2', org.id === orgId && 'bg-blue-50/70 font-semibold text-[#1556ad]')}
                onSelect={() => { if (org.id !== orgId) router.push(`/dashboard/${org.id}`) }}
              >
                <SchoolLogo src={org.logo_url} />
                <span className="truncate">{org.name}</span>
                {org.id === orgId && <Check aria-label="Current franchise" className="ml-auto size-4 shrink-0" />}
              </DropdownMenuItem>
            ))}
            {!allOrgs.length && <DropdownMenuItem disabled>No other franchises</DropdownMenuItem>}
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/dashboard" className="gap-2"><LayoutGrid aria-hidden="true" className="size-4" />Manage franchises</Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <span className="hidden items-center gap-1.5 text-xs font-medium text-slate-500 tabular-nums @min-[640px]/nav:flex">
          <Calendar className="size-3.5" aria-hidden="true" />{date}
        </span>
        {isSuperAdmin && (
          <Button asChild variant="outline" className={cn(control, 'hidden h-8 border-blue-100 bg-blue-50/70 px-3 text-xs font-semibold text-[#1556ad] shadow-none hover:bg-blue-100 @min-[440px]/nav:flex')}>
            <Link href="/crm">Sales CRM <ArrowUpRight className="size-3.5" aria-hidden="true" /></Link>
          </Button>
        )}
        <ThemeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Account menu" className="size-8 cursor-pointer rounded-full bg-[#eaf2ff] text-[13px] font-semibold text-[#10468f] ring-1 ring-blue-100 hover:bg-blue-100 focus-visible:ring-blue-500">
              {email ? email.charAt(0).toUpperCase() : <User aria-hidden="true" className="size-4" />}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className={cn(menu, 'w-[min(16rem,90vw)]')}>
            <DropdownMenuLabel className="text-[13px]">
              My account
              {email && <span className="block truncate text-xs font-normal text-slate-500" title={email}>{email}</span>}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {canManageSettings && (
              <DropdownMenuItem asChild>
                <Link href={`/dashboard/${orgId}/settings`} className="gap-2"><Settings aria-hidden="true" className="size-4" />Franchise settings</Link>
              </DropdownMenuItem>
            )}
            {isSuperAdmin && (
              <DropdownMenuItem asChild>
                <Link href="/crm" className="gap-2"><ArrowUpRight aria-hidden="true" className="size-4" />Sales CRM</Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem className="gap-2 text-rose-700" onSelect={handleLogout}>
              <LogOut aria-hidden="true" className="size-4" /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
