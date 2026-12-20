import { CrmLoadingFrame, OverviewPlaceholder, Placeholder } from '@/components/crm-skeleton'

export default function CrmLoading() {
  return (
    <CrmLoadingFrame label="Loading CRM workspace" className="h-dvh bg-[#FAFAFA]">
      <div className="flex h-dvh">
        <div className="hidden w-[88px] shrink-0 flex-col items-center gap-6 border-r border-[#EAEAEA] bg-white py-6 lg:flex">
          <Placeholder className="mb-6 h-12 w-[72px]" />
          {Array.from({ length: 5 }, (_, index) => (
            <Placeholder key={index} className="size-6" />
          ))}
          <Placeholder className="mt-auto size-10 rounded-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="border-b border-[#EAEAEA] bg-white">
            <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:h-20 sm:px-6 xl:px-8">
              <Placeholder className="h-6 w-28" />
              <Placeholder className="ml-auto size-6" />
              <Placeholder className="h-9 w-24" />
            </div>
          </div>
          <div className="mx-auto max-w-[1600px] px-4 py-2 sm:px-6 sm:py-3 xl:px-8">
            <OverviewPlaceholder />
          </div>
        </div>
      </div>
    </CrmLoadingFrame>
  )
}
