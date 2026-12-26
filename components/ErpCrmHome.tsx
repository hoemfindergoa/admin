import Link from 'next/link'
import Image from 'next/image'
import {
  ArrowDown, ArrowRight, ArrowUpRight, Banknote, Building2, CalendarCheck, Check, ChevronDown,
  ClipboardList, Clock, Contact, CreditCard, GraduationCap, Mail, MessageCircle, Pencil, Phone, Users,
} from 'lucide-react'
import { ThemeToggle } from '@/components/theme-toggle'
import { HomeNavigation, HomePreview } from '@/components/home-preview'
import { cn } from '@/lib/utils'
import logo from '@/public/logonew.png'

const email = 'info@bestpreschoolanddaycare.com'
const enquiry = "Hello, I'd like a demo for my school.\n\nSchool name: \nCity: \nPreferred time: "
const demo = `mailto:${email}?subject=${encodeURIComponent('School CRM and ERP demo')}&body=${encodeURIComponent(enquiry)}`
const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-[#1556ad] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#10468f]'
const layout = 'mx-auto w-full max-w-[1180px] px-5 sm:px-8'
const heading = 'text-balance text-[32px] leading-[1.12] font-semibold tracking-[-0.045em] text-slate-950 sm:text-[42px]'
const eyebrow = 'mb-4 flex items-center gap-2 text-sm font-semibold text-[#1556ad]'

const benefits = [
  { icon: Contact, title: 'Admissions and student records', text: 'Prepare admission forms and keep student details, classes and guardian contacts together for the next time a parent calls.', tone: 'bg-blue-50 text-blue-700' },
  { icon: CalendarCheck, title: 'Attendance and timetables', text: 'Mark attendance for students and teachers, check who is absent and plan class routines around exams and holidays.', tone: 'bg-emerald-50 text-emerald-700' },
  { icon: CreditCard, title: 'Fee collection', text: 'Set fee schedules, record partial payments and print receipts. See which balances need a follow-up before calling families.', tone: 'bg-amber-50 text-amber-800' },
  { icon: MessageCircle, title: 'Parent communication', text: 'Keep a conversation with the right student record so teachers can pick up where the last message left off.', tone: 'bg-violet-50 text-violet-700' },
  { icon: Banknote, title: 'Expenses and payroll', text: 'Check this month’s spending, record expenses by category and review staff allowances and deductions before running payroll.', tone: 'bg-rose-50 text-rose-700' },
  { icon: Users, title: 'Staff and access', text: 'Organise staff and teacher profiles. Give each team member access to the school sections they use in their role.', tone: 'bg-blue-50 text-blue-700' },
]

const stages = [
  { icon: Pencil, title: 'Website enquiry assigned to Neha', note: 'Interested in a Nursery place for July.', time: '9:15 am', tone: 'bg-blue-50 text-blue-700' },
  { icon: Phone, title: 'Spoke with the family', note: 'They would like to visit the campus on Friday.', time: '10:30 am', tone: 'bg-emerald-50 text-emerald-700' },
  { icon: Clock, title: 'Follow up about the visit', note: 'Confirm the time and share the fee schedule.', time: 'Tomorrow', tone: 'bg-amber-50 text-amber-800' },
]

const questions = [
  ['Can I bring in leads from a spreadsheet?', 'Yes. Use the bulk upload in Leads to review your rows before importing. Your team can then assign enquiries in batches and work through them in a table or on the board.'],
  ['How can I tell which campaigns bring in enquiries?', 'CRM reports show lead sources and pipeline stages. Campaign reports compare spend with the number of leads generated, so you can decide where to focus your next campaign.'],
  ['Can a teacher and a parent use the same system?', 'Yes. Teachers can work with their classes, attendance and messages. Parents sign in to their own portal to see information for their linked children and message the school.'],
  ['Can we manage several schools?', 'Yes. Owners can switch between franchises, manage school details and set team access for each branch. Staff see the sections their school gives them permission to use.'],
  ['Where do existing users sign in?', 'Use Sign in for the school dashboard, teacher or parent portal. Choose Open CRM to go directly to the CRM sign-in flow.'],
]

function DemoLink() {
  return (
    <a href={demo} className={primary}>
      Request a demo <ArrowUpRight aria-hidden="true" className="size-4" />
    </a>
  )
}

export default function ErpCrmHome() {
  return (
    <div id="top" className="min-h-screen bg-white text-slate-900 antialiased [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-4 [&_a:focus-visible]:outline-blue-500">
      <nav aria-label="Main" className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className={cn(layout, 'flex h-[72px] items-center justify-between gap-2 sm:h-20')}>
          <a href="#top" aria-label="Best Preschool and Daycare home">
            <Image src={logo} alt="Best Preschool and Daycare" priority sizes="(max-width: 639px) 96px, 119px"
              className="h-14 w-[96px] object-contain sm:h-16 sm:w-[119px]" />
          </a>
          <HomeNavigation />
          <div className="ml-auto flex items-center gap-2 sm:gap-4 lg:ml-0">
            <ThemeToggle />
            <Link href="/login" className="hidden rounded-md text-sm font-semibold text-slate-700 hover:text-[#1556ad] sm:block">Sign in</Link>
            <Link href="/crm" className={cn(primary, 'rounded-[10px] px-3 py-2.5 text-xs sm:px-4 sm:text-sm')}>
              Open CRM <ArrowUpRight aria-hidden="true" className="hidden size-4 min-[370px]:block" />
            </Link>
          </div>
        </div>
      </nav>

      <section aria-labelledby="home-title" className="overflow-hidden pb-12">
        <div className="relative isolate bg-linear-to-b from-white via-[#f5faff] to-[#dfedff] px-5 pt-12 pb-[30vw] text-center sm:pt-16 md:pb-[20vw] lg:pt-20 lg:pb-16">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -bottom-[min(9vw,140px)] -z-10 h-[min(42vw,650px)] bg-[url('/school-horizon.svg')] bg-size-[100%_100%] bg-bottom bg-no-repeat [clip-path:ellipse(115%_100%_at_50%_0%)]" />
          <h1 id="home-title" className="mx-auto text-[clamp(2rem,10.1vw,2.95rem)] leading-[1.06] font-bold tracking-[-0.055em] text-slate-950 md:text-[clamp(3rem,5.7vw,5rem)]">
            Grow admissions.<br />
            <span className="text-[#1556ad]">Run your <span className="relative inline-block">school.
              <svg aria-hidden="true" viewBox="0 0 265 24" fill="none" className="absolute top-[92%] left-0 w-full">
                <path d="M3 17C48 3 172-1 261 14 177 10 104 11 22 22Z" fill="#F8BE37" />
              </svg>
            </span></span>
          </h1>
          <p className="mx-auto mt-7 max-w-[580px] text-pretty text-base leading-relaxed text-slate-600 sm:text-lg sm:max-lg:max-w-[64vw]">
            One CRM and school management system to follow up with families, manage fees and attendance, and run every branch.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3 max-sm:mx-auto max-sm:max-w-72 max-sm:[&>a]:w-full">
            <DemoLink />
            <a href="#features" className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50">
              Explore the platform <ArrowDown aria-hidden="true" className="size-4" />
            </a>
          </div>
        </div>
        <div className="relative px-3 sm:px-6">
          <HomePreview />
        </div>
      </section>

      <section id="crm" className={cn(layout, 'grid scroll-mt-16 items-center gap-10 pt-8 pb-16 sm:pt-16 sm:pb-24 lg:grid-cols-2 lg:gap-20')}>
        <div>
          <p className={eyebrow}><ClipboardList aria-hidden="true" className="size-5" /> Admissions CRM</p>
          <h2 className={heading}>Know which family to call next.</h2>
          <p className="mt-5 leading-7 text-slate-600">When a parent asks about fees or a campus visit, your team can see who spoke to them, what they discussed and when to call back.</p>
          <ul className="mt-6 space-y-3 text-[15px] leading-6 text-slate-700">
            {[
              'Import enquiries in bulk and assign them to counsellors.',
              'Switch between a table and a board to review open leads.',
              'Filter by assignee to see due follow-ups and wins.',
              'Compare lead sources, campaigns and team performance.',
            ].map(text => (
              <li key={text} className="flex gap-2.5"><Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-emerald-700" />{text}</li>
            ))}
          </ul>
          <Link href="/crm" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-[#1556ad] hover:underline">Open CRM <ArrowRight aria-hidden="true" className="size-4" /></Link>
        </div>
        <div className="relative isolate overflow-hidden rounded-[28px] bg-blue-50 p-4 sm:p-10">
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[url('/franchise-pattern.svg')] opacity-20" />
          <div className="rounded-2xl border border-slate-200 bg-white shadow-[0_14px_35px_-18px_rgba(15,61,125,0.25)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-5">
              <h3 className="font-semibold tracking-tight">Enquiry timeline</h3>
              <span className="text-xs text-slate-500">Example</span>
            </div>
            <ol className="p-5 sm:p-6">
              {stages.map(({ title, icon: Icon, note, time, tone }) => (
                <li key={title} className="group relative flex gap-3 pb-7 last:pb-0">
                  <span aria-hidden="true" className="absolute inset-y-0 left-[17px] w-px bg-slate-200 group-last:hidden" />
                  <span className={cn('relative grid size-9 shrink-0 place-items-center rounded-full', tone)}><Icon aria-hidden="true" className="size-4" /></span>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                      <p className="text-sm font-semibold">{title}</p>
                      <span className="text-xs text-slate-500 tabular-nums">{time}</span>
                    </div>
                    <p className="mt-1 text-[13px] leading-5 text-slate-600">{note}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
      <section id="erp" className="scroll-mt-16 border-y border-slate-100 bg-slate-50 py-16 sm:py-24">
        <div className={layout}>
          <p className={eyebrow}><GraduationCap aria-hidden="true" className="size-5" /> School management</p>
          <h2 className={cn(heading, 'max-w-[670px]')}>From morning roll call to month-end payroll.</h2>
          <div className="mt-10 grid gap-px overflow-hidden rounded-3xl border border-slate-200 bg-slate-200 sm:grid-cols-2 lg:grid-cols-3">
            {benefits.map(({ icon: Icon, title, text, tone }) => (
              <article key={title} className="bg-white p-6 sm:p-8">
                <span className={cn('mb-5 grid size-11 place-items-center rounded-xl', tone)}><Icon aria-hidden="true" className="size-[22px]" strokeWidth={1.7} /></span>
                <h3 className="text-lg font-semibold tracking-tight text-slate-950">{title}</h3>
                <p className="mt-2 text-[15px] leading-6 text-slate-600">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="franchise" className={cn(layout, 'scroll-mt-16 py-16 sm:py-24')}>
        <div className="relative isolate overflow-hidden rounded-3xl border border-blue-100 bg-linear-to-br from-white via-[#f5faff] to-[#dfedff] p-6 pb-[32%] sm:p-12 sm:pb-[25%] lg:pb-12">
          <div className="max-w-[490px] lg:w-[49%]">
            <p className={eyebrow}><Building2 aria-hidden="true" className="size-5" /> Franchise management</p>
            <h2 className={heading}>One view of every branch.</h2>
            <p className="mt-5 leading-7 text-slate-600">Find a school by name or brand. Check its status, contacts and academic session, then open its dashboard to work with that school’s records.</p>
            <p className="mt-4 leading-7 text-slate-600">Review franchise fee payments. Track student kit orders from the first request through invoicing, dispatch and delivery.</p>
            <Link href="/login" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#1556ad] hover:underline">
              Sign in to your dashboard <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[url('/school-campus.svg')] bg-size-[110%_auto] bg-right-bottom bg-no-repeat lg:bg-size-[66%_auto] lg:mask-l-from-45% lg:mask-l-to-55%" />
        </div>
      </section>

      <section id="faq" className={cn(layout, 'grid scroll-mt-24 gap-8 pb-16 sm:pb-24 lg:grid-cols-[0.8fr_1.4fr] lg:gap-20')}>
        <h2 className={heading}>Frequently asked questions</h2>
        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {questions.map(([question, answer]) => (
            <details key={question} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-5 font-semibold tracking-tight text-slate-900 hover:text-[#1556ad] focus-visible:outline-blue-500 [&::-webkit-details-marker]:hidden">
                {question}
                <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <p className="max-w-2xl pb-5 text-[15px] leading-7 text-slate-600">{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="contact" className="relative isolate scroll-mt-20 overflow-hidden bg-[#103F83] px-5 py-16 text-center text-white sm:py-20">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[url('/franchise-pattern.svg')] opacity-25" />
        <h2 className="text-balance text-3xl font-semibold tracking-[-0.04em] sm:text-[42px]">See how it fits your school.</h2>
        <p className="mx-auto mt-4 max-w-lg text-pretty leading-7 text-[#D9E9FF]">Tell us about your school and the work your team wants to simplify. Request a walkthrough by email.</p>
        <a href={demo} className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#FFFFFF] px-5 py-3 text-sm font-semibold text-[#103F83] shadow-sm hover:bg-[#E6F0FF]">
          <Mail aria-hidden="true" className="size-4" /> Request a demo
        </a>
        <p className="mt-4 text-sm text-[#D9E9FF]"><a href={`mailto:${email}`} className="wrap-anywhere hover:underline">{email}</a></p>
      </section>
      <footer className={cn(layout, 'py-8 text-sm text-slate-600')}>
        <div className="flex flex-col items-center justify-between gap-5 sm:flex-row">
          <a href="#top"><Image src={logo} alt="Best Preschool and Daycare" sizes="112px" className="h-16 w-28 object-contain" /></a>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-3 font-medium [&>a:hover]:text-[#1556ad]">
            <a href="#crm">Admissions CRM</a>
            <a href="#erp">School management</a>
            <a href="#contact">Contact</a>
            <Link href="/privacypolicy">Privacy policy</Link>
            <Link href="/login">Sign in</Link>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:justify-between">
          <span>© {new Date().getFullYear()} Best Preschool and Daycare</span>
          <span>Built by <a href="https://scalesaas.ashishrohilla.co.in/" target="_blank" rel="noreferrer" className="hover:underline">ScaleSaaS</a></span>
        </div>
      </footer>
    </div>
  )
}

