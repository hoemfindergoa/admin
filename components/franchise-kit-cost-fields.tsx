'use client'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FRANCHISE_KIT_COSTS } from '@/utils/franchise-options'

export function FranchiseKitCostFields({ values, disabled, idPrefix }: { values?: object; disabled?: boolean; idPrefix: string }) {
  const fieldValues = values as Record<string, string | number | null | undefined> | undefined
  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div>
        <h3 className="text-sm font-semibold tracking-tight text-slate-900">Kit costs by class group</h3>
        <p className="mt-1 text-xs leading-5 text-slate-500">Set the kit price for each school level. Leave a level blank if it does not apply.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {FRANCHISE_KIT_COSTS.map((field) => {
          const id = `${idPrefix}-${field.name}`
          const value = fieldValues?.[field.name]
          return (
            <div key={field.name} className="min-w-0 space-y-1.5">
              <Label htmlFor={id} className="text-sm font-medium text-slate-700">{field.label}</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">₹</span>
                <Input id={id} name={field.name} type="number" min="0" step="0.01" defaultValue={value == null ? '' : String(value)} disabled={disabled} className="h-10 pl-7" />
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
