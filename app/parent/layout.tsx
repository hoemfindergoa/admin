import type { ReactNode } from 'react'
import Link from 'next/link'
import AuthButton from '@/components/AuthButton'
import { SchoolDashboardSurface } from '@/components/school-dashboard-surface'
import { ThemeToggle } from '@/components/theme-toggle'

export default function ParentLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2">
          <Link href="/parent" className="flex min-w-0 items-center gap-2 rounded-lg text-sm font-semibold tracking-tight text-slate-900 hover:text-[#1556ad] focus-visible:outline-blue-500 sm:gap-3">
            <img src="/logonew.png" alt="Best Preschool and Daycare" width={787} height={409} className="h-9 w-auto shrink-0 object-contain sm:h-11" />
            <span className="border-l border-slate-200 pl-2 leading-4 sm:pl-3">Family portal</span>
          </Link>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <AuthButton />
          </div>
        </div>
      </header>
      <SchoolDashboardSurface standalone compact>
        <div className="@container mx-auto w-full max-w-6xl space-y-4 wrap-anywhere">{children}</div>
      </SchoolDashboardSurface>
    </>
  )
}
