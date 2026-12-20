'use client'

import { Package } from 'lucide-react'
import { schoolForm, SchoolFormSection } from '@/components/school-form'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FRANCHISE_KIT_COSTS } from '@/utils/franchise-options'

export function FranchiseKitCostFields({ values, disabled, idPrefix }: { values?: object; disabled?: boolean; idPrefix: string }) {
  const fieldValues = values as Record<string, string | number | null | undefined> | undefined
  return (
    <SchoolFormSection icon={Package} title="Kit costs by class group" tone="amber">
      <p className="text-xs leading-5 text-slate-500">Leave the price blank for levels this school doesn’t offer.</p>
      <div className={schoolForm.grid}>
        {FRANCHISE_KIT_COSTS.map((field) => {
          const id = `${idPrefix}-${field.name}`
          const value = fieldValues?.[field.name]
          return (
            <div key={field.name} className={schoolForm.field}>
              <Label htmlFor={id} className={schoolForm.label}>{field.label}</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">₹</span>
                <Input id={id} name={field.name} type="number" min="0" step="0.01" defaultValue={value == null ? '' : String(value)} disabled={disabled} className={cn(schoolForm.control, 'pl-7 tabular-nums')} />
              </div>
            </div>
          )
        })}
      </div>
    </SchoolFormSection>
  )
}
