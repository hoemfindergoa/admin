import { cn } from '@/lib/utils'

export type SchoolSceneName =
  | 'playground' | 'welcome' | 'classroom' | 'library' | 'discovery' | 'garden'
  | 'attendance' | 'letters' | 'savings' | 'accounts' | 'calendar' | 'backpack' | 'access'
  | 'neighbourhood' | 'payroll' | 'settings'

export function SchoolScene({ name, compact = false }: { name: SchoolSceneName; compact?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={compact ? '100 0 380 144' : '0 0 480 144'}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('school-scene pointer-events-none shrink-0 text-white', compact
        ? 'absolute top-1/2 right-12 -z-10 hidden w-36 -translate-y-1/2 mask-l-from-85% min-[520px]:block'
        : 'w-[40cqw] max-w-none mask-l-from-80% @min-[520px]:h-full @min-[520px]:max-h-[17.5cqw] @min-[520px]:w-auto',
        !compact && (name === 'welcome' || name === 'playground' || name === 'garden') && 'w-[36cqw] self-end')}
    >
      <use href={`/school-scenes.svg#${name}`} />
    </svg>
  )
}
