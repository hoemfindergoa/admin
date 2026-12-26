'use client'

import { CalendarCheck, BarChart3, CreditCard, Inbox, Menu, School, type LucideIcon } from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

const navigation = [
  ['#crm', 'Admissions CRM'],
  ['#erp', 'School management'],
  ['#franchise', 'Franchises'],
  ['#faq', 'FAQs'],
]

export function HomeNavigation() {
  return (
    <>
      <div className="hidden items-center gap-7 text-sm font-medium text-slate-600 lg:flex">
        {navigation.map(([href, label]) => (
          <a key={href} href={href} className="rounded-md transition-colors hover:text-[#1556ad]">{label}</a>
        ))}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Open navigation" className="order-last grid size-9 cursor-pointer place-items-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden">
          <Menu aria-hidden="true" className="size-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={10} className="w-56 rounded-2xl border-slate-200 bg-white p-2 shadow-xl">
          {[...navigation, ['/login', 'Sign in'], ['/crm', 'Open CRM']].map(([href, label]) => (
            <DropdownMenuItem asChild key={href} className="cursor-pointer rounded-lg px-3 py-3 text-sm font-medium text-slate-800 focus:bg-blue-50">
              <a href={href}>{label}</a>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}

const badgeStyles = {
  blue: 'bg-blue-50 text-blue-800',
  amber: 'bg-amber-50 text-amber-800',
  green: 'bg-emerald-50 text-emerald-800',
  rose: 'bg-rose-50 text-rose-700',
}

type Preview = {
  label: string
  icon: LucideIcon
  totals: [string, string][]
  title: string
  rows: [string, string, string, keyof typeof badgeStyles][]
  chartTitle: string
  percentage?: boolean
  bars: [string, number][]
}

const views: Preview[] = [
  {
    label: 'Attendance', icon: CalendarCheck,
    totals: [['Students', '120'], ['Present', '110'], ['Absent', '7'], ['Unmarked', '3']],
    title: 'Nursery · Section A',
    rows: [
      ['Aarav Mehta', 'Roll no. 01', 'Present', 'green'],
      ['Diya Shah', 'Roll no. 02', 'Absent', 'rose'],
      ['Arjun Rao', 'Roll no. 03', 'Present', 'green'],
    ],
    chartTitle: 'Attendance by class', percentage: true,
    bars: [['Playgroup', 90], ['Nursery', 93], ['LKG', 87], ['UKG', 97]],
  },
  {
    label: 'Fees', icon: CreditCard,
    totals: [['Scheduled', '₹96,000'], ['Collected', '₹78,500'], ['Outstanding', '₹17,500'], ['Students due', '8']],
    title: 'Student balances',
    rows: [
      ['Aarav Mehta', '₹0 due', 'Paid', 'green'],
      ['Diya Shah', '₹1,500 due', 'Partial', 'amber'],
      ['Arjun Rao', '₹2,000 due', 'Due', 'rose'],
    ],
    chartTitle: 'Fees collected by class', percentage: true,
    bars: [['Playgroup', 75], ['Nursery', 91], ['LKG', 82], ['UKG', 79]],
  },
]

const barColors = ['bg-[#3579DB]', 'bg-[#29AD87]', 'bg-[#F3B439]', 'bg-[#F17466]']

export function HomePreview() {
  return (
    <section id="features" aria-label="Interactive product preview" className="relative mx-auto max-w-[994px] scroll-mt-24 rounded-[24px] border border-white/70 bg-white/50 p-1.5 shadow-[0_24px_64px_-24px_rgba(22,66,128,0.28)] backdrop-blur-md sm:p-2.5">
      <Tabs defaultValue="Attendance" className="overflow-hidden rounded-[17px] border border-slate-200 bg-white text-left shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-3 py-3 sm:px-5">
          <p className="flex items-center gap-2 text-xs font-medium text-slate-500 sm:text-[13px]">
            <School aria-hidden="true" className="size-4 text-[#1556ad]" /> Product preview
          </p>
          <TabsList aria-label="Preview a workspace" className="grid h-auto w-full grid-cols-3 gap-0.5 rounded-xl bg-slate-100 p-1 sm:flex sm:w-auto">
            {views.map(({ label, icon: Icon }) => (
              <TabsTrigger key={label} value={label}
                className="h-9 cursor-pointer gap-1.5 rounded-lg px-1 text-xs font-medium text-slate-600 focus-visible:ring-blue-600 aria-selected:text-[#1556ad] data-[state=active]:bg-card data-[state=active]:shadow-sm sm:px-3.5 sm:text-[13px]">
                <Icon aria-hidden="true" className="hidden size-4 min-[420px]:block" />{label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {views.map(view => (
          <TabsContent key={view.label} value={view.label} className="mt-0 focus-visible:ring-inset">
            <dl className="grid grid-cols-2 gap-px border-b border-slate-100 bg-slate-100 sm:grid-cols-4">
              {view.totals.map(([label, value], i) => (
                <div key={label} className="bg-white p-3 sm:p-5">
                  <dt className="flex items-center gap-2 text-xs font-medium text-slate-600 sm:text-[13px]">
                    <span className={cn('size-2 shrink-0 rounded-full', barColors[i])} />{label}
                  </dt>
                  <dd className="mt-1 text-xl font-semibold tracking-tight text-slate-950 tabular-nums sm:text-[26px]">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="grid md:grid-cols-[1.25fr_1fr]">
              <div className="p-3 sm:p-5">
                <h3 className="mb-2 text-sm font-semibold text-slate-900">{view.title}</h3>
                <ul className="divide-y divide-slate-100">
                  {view.rows.map(([name, detail, status, tone]) => (
                    <li key={name} className="flex items-center justify-between gap-2 py-2.5 text-[13px]">
                      <span className="flex min-w-0 flex-1 items-center gap-2.5 font-medium text-slate-800">
                        <span aria-hidden="true" className={cn('grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-semibold', badgeStyles[tone])}>
                          {name.split(' ').map(word => word[0]).join('')}
                        </span>
                        <span>{name}<span className="block text-xs font-normal text-slate-500 sm:hidden">{detail}</span></span>
                      </span>
                      <span className="hidden w-1/3 text-xs text-slate-500 sm:block">{detail}</span>
                      <span className="text-right sm:w-20">
                        <span className={cn('inline-block rounded-md px-2 py-1 text-[11px] font-medium', badgeStyles[tone])}>{status}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-slate-100 p-3 sm:p-5 md:border-t-0 md:border-l">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <BarChart3 aria-hidden="true" className="size-4 text-[#1556ad]" />{view.chartTitle}
                </h3>
                <dl className="mt-5 space-y-4 text-xs font-medium text-slate-600 sm:mt-6 sm:space-y-5">
                  {view.bars.map(([label, value], i) => (
                    <div key={label} className="flex items-center gap-3">
                      <dt className="w-16">{label}</dt>
                      <dd className="flex flex-1 items-center gap-2 tabular-nums">
                        <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <span className={cn('block h-full rounded-full', barColors[i])}
                            style={{ width: (view.percentage ? value : value / Math.max(...view.bars.map(([, count]) => count)) * 100) + '%' }} />
                        </span>
                        <span className="w-9 text-right">{value}{view.percentage ? '%' : ''}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </section>
  )
}
