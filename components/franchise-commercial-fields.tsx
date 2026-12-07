'use client'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const fields = [
  { name: 'franchise_month', label: 'Month', type: 'text', placeholder: 'e.g. April' },
  { name: 'franchise_year', label: 'Year', type: 'number', placeholder: 'e.g. 2026' },
  { name: 'closure_by', label: 'Closure By', type: 'text' },
  { name: 'franchise_fee', label: 'Franchise Fee', type: 'number', step: '0.01', min: '0' },
  { name: 'gst', label: 'GST amount (legacy)', type: 'number', step: '0.01', min: '0' },
  { name: 'total_franchise_fee', label: 'Total Franchise Fee', type: 'number', step: '0.01', min: '0' },
  { name: 'confirmation', label: 'Confirmation', type: 'text' },
  { name: 'incentive_amount', label: 'Incentive Amount', type: 'number', step: '0.01', min: '0' },
  { name: 'manager_name', label: 'Manager Name', type: 'text' },
  { name: 'manager_amount', label: 'Manager Amount', type: 'number', step: '0.01', min: '0' },
] as const

type FranchiseCommercialFieldsProps = {
  values?: object
  disabled?: boolean
  idPrefix: string
}

export function FranchiseCommercialFields({ values, disabled, idPrefix }: FranchiseCommercialFieldsProps) {
  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold tracking-tight text-slate-900">Additional commercial details</h3>
        <p className="mt-1 text-xs leading-5 text-slate-500">Optional legacy fields retained for existing franchise records.</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {fields.map((field) => {
          const id = `${idPrefix}-${field.name}`
          const value = (values as Record<string, string | number | null | undefined> | undefined)?.[field.name]
          return (
            <div key={field.name} className="min-w-0 space-y-1.5">
              <Label htmlFor={id} className="text-sm font-medium text-slate-700">{field.label}</Label>
              <Input
                id={id}
                name={field.name}
                type={field.type}
                {...('step' in field ? { step: field.step, min: field.min } : {})}
                placeholder={'placeholder' in field ? field.placeholder : undefined}
                defaultValue={value == null ? '' : String(value)}
                disabled={disabled}
                className="h-10"
              />
            </div>
          )
        })}
      </div>
    </section>
  )
}
