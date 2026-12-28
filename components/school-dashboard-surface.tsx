import type { ReactNode } from 'react'
import { SchoolScene, type SchoolSceneName } from '@/components/school-scene'
import { cn } from '@/lib/utils'

type SurfaceProps = {
  children: ReactNode
  compact?: boolean
  franchise?: boolean
  standalone?: boolean
}

export function SchoolDashboardSurface({ children, compact = false, franchise = false, standalone = false }: SurfaceProps) {
  return (
    <div data-school-surface className={cn(
      'relative isolate min-h-[calc(100dvh-3.5rem)] bg-[#f6f9fe] p-4',
      standalone ? 'sm:px-6' : [
        '-m-4',
        franchise ? 'sm:-mx-6 sm:-mt-10 sm:-mb-6 sm:px-6' : 'sm:-mx-8 sm:-mt-12 sm:-mb-8 sm:px-8',
      ],
      compact ? 'sm:py-5' : 'sm:py-8'
    )}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_0%_0%,#e2efff,transparent_58%),radial-gradient(ellipse_at_100%_96%,#e0f6ef,transparent_54%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[url('/franchise-pattern.svg')] bg-top-left opacity-[0.11]" />
      <div className={cn('@container mx-auto flex w-full max-w-[1480px] flex-col text-slate-950', compact ? 'gap-4' : 'gap-7 pb-8')}>
        {children}
      </div>
    </div>
  )
}

export function SchoolPageHeader({ title, children, scene }: { title: string; children: ReactNode; scene?: SchoolSceneName }) {
  return (
    <header className="relative isolate flex min-h-24 flex-col justify-center overflow-hidden bg-linear-to-r from-white via-[#f5faff] to-[#dfedff] px-4 py-4 @min-[520px]:px-6 @min-[860px]:min-h-28">
      {scene ? (
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-[31%] items-center justify-end overflow-hidden mask-l-from-85% @min-[320px]:flex @min-[520px]:w-[47%] @min-[520px]:items-end">
          <SchoolScene name={scene} />
        </div>
      ) : (
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-[48%] bg-[url('/school-campus.svg')] bg-size-[auto_100%] bg-right-bottom bg-no-repeat mask-l-from-75% @min-[520px]:block" />
      )}
      <div className={cn('min-w-0 @min-[520px]:max-w-[55%]', scene && '@min-[320px]:max-w-[69%]')}>
        <h1 className="text-2xl leading-8 font-semibold tracking-[-0.04em] text-slate-950 @min-[660px]:text-[28px]">{title}</h1>
        <div className="mt-1.5 text-[13px] leading-5 text-slate-600">{children}</div>
      </div>
    </header>
  )
}
