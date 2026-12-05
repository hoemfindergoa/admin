export default function CrmSectionLoading() {
  return (
    <section aria-label="Loading CRM section" aria-live="polite" className="space-y-6">
      <div className="flex min-h-10 items-center gap-3">
        <span className="loading loading-spinner loading-md text-primary" aria-hidden="true" />
        <p className="text-sm font-medium text-base-content/70">Loading this section…</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="card card-border bg-base-100 shadow-sm">
            <div className="card-body gap-4 p-5">
              <div className="skeleton h-3 w-24" />
              <div className="skeleton h-8 w-20" />
              <div className="skeleton h-3 w-32" />
            </div>
          </div>
        ))}
      </div>

      <div className="card card-border bg-base-100 shadow-sm" aria-hidden="true">
        <div className="card-body gap-5 p-5">
          <div className="flex items-center justify-between gap-4">
            <div className="skeleton h-5 w-36" />
            <div className="skeleton h-9 w-28" />
          </div>
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-4 border-t border-base-200 pt-4">
              <div className="skeleton h-10 w-10 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="skeleton h-3 w-1/3" />
                <div className="skeleton h-3 w-2/3" />
              </div>
              <div className="skeleton hidden h-7 w-20 sm:block" />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
