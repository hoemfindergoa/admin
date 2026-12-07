'use client'

import { useState } from 'react'
import { Plus, Trash2, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FRANCHISE_MODELS, FRANCHISE_STATUSES, INDIAN_STATES_AND_TERRITORIES, type FranchisePartner } from '@/utils/franchise-options'

type FranchiseSetupValues = {
  model?: string | null
  status?: string | null
  authorization_code?: string | null
  city?: string | null
  state?: string | null
  gst_number?: string | null
  franchise_partners?: unknown
}

type FranchiseSetupFieldsProps = {
  idPrefix: string
  disabled?: boolean
  values?: FranchiseSetupValues
  requirePartner?: boolean
}

function getInitialPartners(value: unknown): FranchisePartner[] {
  if (!Array.isArray(value)) return [{ name: '', number: '', email: '' }]
  const partners = value.slice(0, 5).map((partner: any) => ({
    name: String(partner?.name ?? ''),
    number: String(partner?.number ?? ''),
    email: String(partner?.email ?? ''),
  }))
  return partners.length ? partners : [{ name: '', number: '', email: '' }]
}

export function FranchiseSetupFields({ idPrefix, disabled, values, requirePartner = false }: FranchiseSetupFieldsProps) {
  const [partners, setPartners] = useState<FranchisePartner[]>(() => getInitialPartners(values?.franchise_partners))
  const model = values?.model ?? ''
  const status = values?.status ?? 'WORK_IN_PROGRESS'
  const state = values?.state ?? ''

  function updatePartner(index: number, field: keyof FranchisePartner, value: string) {
    setPartners((current) => current.map((partner, row) => row === index ? { ...partner, [field]: value } : partner))
  }

  function addPartner() {
    setPartners((current) => current.length < 5 ? [...current, { name: '', number: '', email: '' }] : current)
  }

  function removePartner(index: number) {
    setPartners((current) => current.length === 1
      ? [{ name: '', number: '', email: '' }]
      : current.filter((_, row) => row !== index))
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div>
        <h3 className="text-sm font-semibold tracking-tight text-slate-900">Franchise setup</h3>
        <p className="mt-1 text-xs leading-5 text-slate-500">Choose the school model and record its authorization and location.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={`${idPrefix}-model`} className="text-sm font-medium text-slate-700">Model <span className="text-rose-500">*</span></Label>
          <Select name="model" defaultValue={model || undefined} disabled={disabled} required>
            <SelectTrigger id={`${idPrefix}-model`} className="h-10"><SelectValue placeholder="Select model" /></SelectTrigger>
            <SelectContent>
              {model && !FRANCHISE_MODELS.includes(model as typeof FRANCHISE_MODELS[number]) && <SelectItem value={model}>{model} (existing)</SelectItem>}
              {FRANCHISE_MODELS.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={`${idPrefix}-status`} className="text-sm font-medium text-slate-700">Status</Label>
          <Select name="status" defaultValue={status} disabled={disabled}>
            <SelectTrigger id={`${idPrefix}-status`} className="h-10"><SelectValue placeholder="Select status" /></SelectTrigger>
            <SelectContent>
              {status && !FRANCHISE_STATUSES.some((option) => option.value === status) && <SelectItem value={status}>{status} (existing)</SelectItem>}
              {FRANCHISE_STATUSES.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={`${idPrefix}-authorization_code`} className="text-sm font-medium text-slate-700">Authorization code</Label>
          <Input id={`${idPrefix}-authorization_code`} name="authorization_code" defaultValue={values?.authorization_code ?? ''} disabled={disabled} className="h-10" />
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={`${idPrefix}-city`} className="text-sm font-medium text-slate-700">City</Label>
          <Input id={`${idPrefix}-city`} name="city" defaultValue={values?.city ?? ''} disabled={disabled} className="h-10" />
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={`${idPrefix}-state`} className="text-sm font-medium text-slate-700">State / union territory</Label>
          <Select name="state" defaultValue={state || undefined} disabled={disabled}>
            <SelectTrigger id={`${idPrefix}-state`} className="h-10"><SelectValue placeholder="Select state" /></SelectTrigger>
            <SelectContent>
              {state && !INDIAN_STATES_AND_TERRITORIES.includes(state as typeof INDIAN_STATES_AND_TERRITORIES[number]) && <SelectItem value={state}>{state} (existing)</SelectItem>}
              {INDIAN_STATES_AND_TERRITORIES.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={`${idPrefix}-gst_number`} className="text-sm font-medium text-slate-700">GST number <span className="font-normal text-slate-400">(if available)</span></Label>
          <Input id={`${idPrefix}-gst_number`} name="gst_number" defaultValue={values?.gst_number ?? ''} placeholder="GSTIN" disabled={disabled} className="h-10" />
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Users className="h-4 w-4 text-slate-500" />Partners</h4>
            <p className="mt-1 text-xs leading-5 text-slate-500">Add up to 5 partners with their contact details.</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={addPartner} disabled={disabled || partners.length >= 5} className="gap-1.5 border-slate-200 text-slate-700 hover:bg-slate-50">
            <Plus className="h-3.5 w-3.5" /> Add partner
          </Button>
        </div>
        <div className="space-y-3">
          {partners.map((partner, index) => (
            <div key={`${idPrefix}-partner-${index}`} className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-[1fr_1fr_1.2fr_auto]">
              <div className="min-w-0 space-y-1">
                <Label htmlFor={`${idPrefix}-partner-name-${index}`} className="text-xs font-medium text-slate-600">Partner name{index === 0 && requirePartner ? ' *' : ''}</Label>
                <Input id={`${idPrefix}-partner-name-${index}`} name={`partner_name_${index}`} value={partner.name} onChange={(event) => updatePartner(index, 'name', event.target.value)} required={index === 0 && requirePartner} disabled={disabled} className="h-9 bg-white" />
              </div>
              <div className="min-w-0 space-y-1">
                <Label htmlFor={`${idPrefix}-partner-number-${index}`} className="text-xs font-medium text-slate-600">Partner number</Label>
                <Input id={`${idPrefix}-partner-number-${index}`} name={`partner_number_${index}`} type="tel" value={partner.number} onChange={(event) => updatePartner(index, 'number', event.target.value)} disabled={disabled} className="h-9 bg-white" />
              </div>
              <div className="min-w-0 space-y-1">
                <Label htmlFor={`${idPrefix}-partner-email-${index}`} className="text-xs font-medium text-slate-600">Partner email</Label>
                <Input id={`${idPrefix}-partner-email-${index}`} name={`partner_email_${index}`} type="email" value={partner.email} onChange={(event) => updatePartner(index, 'email', event.target.value)} disabled={disabled} className="h-9 bg-white" />
              </div>
              <div className="flex items-end justify-end">
                <Button type="button" variant="ghost" size="icon" aria-label={`Remove partner ${index + 1}`} onClick={() => removePartner(index)} disabled={disabled} className="h-9 w-9 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
