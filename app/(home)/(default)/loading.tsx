export default function Loading() {
  return (
    <div role="status" aria-label="Loading school platform" className="min-h-screen bg-white">
      <div aria-hidden="true" className="mx-auto flex h-[72px] max-w-[1180px] items-center justify-between px-5 sm:h-20 sm:px-8">
        <div className="size-12 w-24 rounded-xl bg-slate-100" />
        <div className="hidden h-4 w-1/3 rounded-full bg-slate-100 lg:block" />
        <div className="h-10 w-28 rounded-xl bg-blue-50" />
      </div>
      <div aria-hidden="true" className="crm-loading-wave flex flex-col items-center gap-5 border-t border-slate-100 bg-linear-to-b from-white via-[#f5faff] to-white px-5 pt-12 sm:pt-16 lg:pt-20">
        <div className="h-10 w-full max-w-[580px] rounded-xl bg-slate-100 sm:h-16" />
        <div className="h-10 w-4/5 max-w-[500px] rounded-xl bg-blue-100 sm:h-16" />
        <div className="mt-4 h-12 w-full max-w-[520px] rounded-xl bg-slate-100" />
        <div className="h-12 w-2/3 max-w-[370px] rounded-xl bg-blue-100" />
        <div className="mt-14 h-80 w-full max-w-[994px] rounded-3xl border border-slate-200 bg-white shadow-sm" />
      </div>
    </div>
  )
}
