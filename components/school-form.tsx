import type { ReactNode } from 'react'
import { SchoolScene, type SchoolSceneName } from '@/components/school-scene'
import { AlertCircle, type LucideIcon } from 'lucide-react'
import { SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

// Keep these styles local to school forms, including menus rendered in a portal.
export const schoolForm = {
  file: 'h-10 w-full min-w-0 cursor-pointer rounded-[9px] border-slate-200 bg-white px-2 py-1.5 text-[13px] text-slate-600 shadow-xs file:mr-2 file:cursor-pointer file:rounded-md file:bg-blue-50 file:px-2 file:py-1 file:text-xs file:font-medium file:text-[#1556ad] focus-visible:ring-blue-500',
  primary: 'h-10 cursor-pointer gap-2 rounded-[9px] bg-[#1556ad] px-4 text-[13px] font-semibold text-white shadow-sm hover:bg-[#10468f] focus-visible:ring-blue-600 active:bg-[#103d78]',
  secondary: 'h-10 cursor-pointer rounded-[9px] border-slate-200 bg-white px-4 text-[13px] font-medium text-slate-700 shadow-xs hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 focus-visible:ring-blue-600',
  scrollBody: 'min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 [scrollbar-color:#cbd5e1_transparent] [scrollbar-width:thin] min-[520px]:pr-5 min-[520px]:pl-7 min-[520px]:[scrollbar-gutter:stable]',
  grid: 'grid min-w-0 gap-x-4 gap-y-3 min-[520px]:grid-cols-2',
  field: 'flex min-w-0 flex-col gap-1.5',
  label: 'flex items-center gap-1 text-[13px] font-medium leading-[18px] text-slate-700',
  control: 'h-10 min-w-0 scroll-my-4 rounded-[9px] border-slate-200 bg-white text-left text-base text-slate-950 shadow-xs transition-[border-color,box-shadow] placeholder:text-slate-500 hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-[3px] focus:ring-blue-100 focus:ring-offset-0 focus-visible:ring-[3px] focus-visible:ring-blue-100 focus-visible:ring-offset-0 disabled:bg-slate-50 min-[520px]:text-[13px] [&[role=combobox]]:cursor-pointer [&>svg]:shrink-0 data-[placeholder]:text-slate-500',
  menu: 'max-h-[min(20rem,var(--radix-select-content-available-height))] max-w-[calc(100vw-2rem)] rounded-xl border-slate-200 bg-white text-slate-800 shadow-lg [&_[role=option]]:cursor-pointer [&_[role=option]]:rounded-[7px] [&_[role=option]]:py-2 [&_[role=option]]:text-[13px] [&_[role=option]:focus]:bg-blue-50 [&_[role=option]:focus]:text-blue-900 [&_[aria-selected=true]]:font-medium',
}

const iconTones = {
  blue: 'bg-blue-50 text-[#1556ad]',
  amber: 'bg-amber-50 text-amber-700',
  green: 'bg-emerald-50 text-emerald-700',
  violet: 'bg-violet-50 text-violet-700',
}

type SchoolFormSectionProps = {
  icon: LucideIcon
  tone: keyof typeof iconTones
  title: string
  badge?: ReactNode
  action?: ReactNode
  children: ReactNode
}

export function SchoolFormSection({ icon: Icon, tone, title, badge, action, children }: SchoolFormSectionProps) {
  return (
    <section className="space-y-3 border-b border-slate-200/80 py-4 last:border-b-0 [@media(min-height:940px)]:py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2.5 text-[15px] font-semibold tracking-[-0.02em] text-slate-950">
          <span className={cn('grid size-7 place-items-center rounded-[8px]', iconTones[tone])}>
            <Icon aria-hidden="true" className="size-4" />
          </span>
          {title}
          {badge}
        </h3>
        {action}
      </div>
      {children}
    </section>
  )
}

type SchoolSheetContentProps = {
  title: string
  description: string
  scene?: SchoolSceneName
  children: ReactNode
}

export function SchoolSheetContent({ title, description, scene, children }: SchoolSheetContentProps) {
  return (
    <SheetContent
      side="right"
      onEscapeKeyDown={(event) => {
        // A nested picker handles Escape first, preserving any unsaved form fields.
        if (event.target instanceof Element && event.target.closest('[role="dialog"] [role="dialog"]')) {
          event.preventDefault()
        }
      }}
      overlayClassName="bg-slate-950/30 backdrop-blur-[2px] motion-reduce:animate-none"
      className="flex h-dvh w-full flex-col gap-0 overflow-hidden border-0 bg-white p-0 text-slate-950 shadow-2xl data-[state=open]:duration-300 data-[state=closed]:duration-200 sm:max-w-[39rem] motion-reduce:animate-none [&>button]:top-4 [&>button]:right-4 [&>button]:grid [&>button]:size-9 [&>button]:cursor-pointer [&>button]:place-items-center [&>button]:rounded-[9px] [&>button]:text-slate-600 [&>button]:opacity-100 [&>button:hover]:bg-slate-200/60 [&>button:focus]:ring-blue-500"
    >
      <SheetHeader className="relative isolate shrink-0 gap-1 space-y-0 overflow-hidden border-b border-slate-200 bg-linear-to-r from-white via-white to-blue-50 py-4 pr-14 pl-5 text-left min-[520px]:py-5 min-[520px]:pr-48 min-[520px]:pl-7">
        <SheetTitle className="text-[22px] leading-7 font-semibold tracking-[-0.035em] text-slate-950">{title}</SheetTitle>
        <SheetDescription title={description} className="truncate text-[13px] leading-5 text-slate-600">{description}</SheetDescription>
        {scene ? <SchoolScene name={scene} compact /> : (
          <SchoolIllustration className="absolute right-14 bottom-0 -z-10 hidden w-32 min-[520px]:block" />
        )}
      </SheetHeader>
      {children}
    </SheetContent>
  )
}

export function SchoolSheetFooter({ error, children }: { error: string | null; children: ReactNode }) {
  return (
    <div className="shrink-0 border-t border-slate-200 bg-white px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] min-[520px]:px-7">
      {error && (
        <p role="alert" className="mb-3 flex max-h-[20dvh] gap-2 overflow-y-auto rounded-[9px] border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] leading-5 wrap-anywhere text-rose-800">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
      <div className="flex items-center justify-end gap-2.5">
        {children}
      </div>
    </div>
  )
}

export function SchoolIllustration({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 140 76" fill="none" className={className}>
      <circle cx="105" cy="21" r="11" fill="#FFDA6B" />
      <path d="M6 31h37M13 25h19m72 13h26" stroke="#D8E7FC" strokeWidth="3" strokeLinecap="round" />
      <path d="M0 76q34-25 67-9 42-18 73 9" fill="#D6F1E5" />
      <path d="M35 46h70v30H35z" fill="#CEE2FF" />
      <path d="M32 47l5-9h66l5 9" fill="#6997DD" />
      <path d="M70 28V7" stroke="#295DA9" strokeWidth="2" strokeLinecap="round" />
      <path d="M71 7l15 4.5L71 16" fill="#F36C61" />
      <path d="M49 76V40l21-15 21 15v36" fill="white" />
      <path d="M46 42l24-18 24 18" stroke="#2459A9" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="70" cy="43" r="7" fill="#E6F1FF" stroke="#6997DD" strokeWidth="1.5" />
      <path d="M70 39v4l3 1" stroke="#2459A9" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M62 76V63a8 8 0 0 1 16 0v13" fill="#4177C7" />
      <path d="M42 53v5m0 6v5m56-16v5m0 6v5" stroke="#6997DD" strokeWidth="5" />
      <g fill="#72CDA5">
        <rect x="13" y="39" width="17" height="28" rx="8.5" />
        <rect x="110" y="46" width="16" height="22" rx="8" />
      </g>
      <path d="M21.5 75V52m0 10-4-4m100.5 17V55m0 8 4-4" stroke="#238664" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
