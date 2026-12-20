'use client'

import { useState } from 'react'
import { IndianRupee } from 'lucide-react'
import { schoolForm, SchoolFormSection } from '@/components/school-form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { calculateFranchiseFee, FRANCHISE_GST_PERCENT } from '@/utils/franchise-fee'

type FranchiseCommercialFieldsProps = {
  values?: { franchise_fee?: number | string | null; closure_by?: string | null }
  disabled?: boolean
  idPrefix: string
}

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })

export function FranchiseCommercialFields({ values, disabled, idPrefix }: FranchiseCommercialFieldsProps) {
  const [fee, setFee] = useState(String(values?.franchise_fee ?? ''))
  const amount = Number(fee)
  const totals = calculateFranchiseFee(fee && Number.isFinite(amount) && amount >= 0 ? amount : null)
  const feeId = `${idPrefix}-franchise_fee`

  return (
    <SchoolFormSection icon={IndianRupee} title="Franchise fee" tone="blue">
      <div className={schoolForm.grid}>
        <div className={schoolForm.field}>
          <Label htmlFor={feeId} className={schoolForm.label}>Franchise fee before GST</Label>
          <div className="relative">
            <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-slate-500">₹</span>
            <Input
              id={feeId}
              name="franchise_fee"
              type="number"
              min="0"
              step="0.01"
              value={fee}
              onChange={(event) => setFee(event.target.value)}
              disabled={disabled}
              placeholder="0.00"
              className={cn(schoolForm.control, 'pl-7 tabular-nums')}
            />
          </div>
        </div>
        <div className={schoolForm.field}>
          <Label htmlFor={`${idPrefix}-closure_by`} className={schoolForm.label}>Closure by</Label>
          <Input
            id={`${idPrefix}-closure_by`}
            name="closure_by"
            defaultValue={values?.closure_by ?? ''}
            placeholder="Name"
            disabled={disabled}
            className={schoolForm.control}
          />
        </div>
      </div>
      <dl aria-live="polite" aria-atomic="true" className="grid gap-3 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 tabular-nums min-[400px]:grid-cols-2">
        <div>
          <dt className="text-xs text-slate-600">GST ({FRANCHISE_GST_PERCENT}%)</dt>
          <dd className="mt-1 text-sm font-semibold wrap-anywhere text-slate-800">{totals.gst == null ? '—' : currency.format(totals.gst)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-600">Total including GST</dt>
          <dd className="mt-1 text-sm font-semibold wrap-anywhere text-[#1556ad]">{totals.total_franchise_fee == null ? '—' : currency.format(totals.total_franchise_fee)}</dd>
        </div>
      </dl>
    </SchoolFormSection>
  )
}
