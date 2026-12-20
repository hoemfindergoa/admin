'use client'

import { useState } from 'react'
import { GraduationCap, Plus, Trash2, Users } from 'lucide-react'
import { FranchiseStatePicker } from '@/components/franchise-state-picker'
import { schoolForm, SchoolFormSection } from '@/components/school-form'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FRANCHISE_MODELS, FRANCHISE_STATUSES, type FranchisePartner } from '@/utils/franchise-options'

export const statusColors = {
  SIGNUP: 'bg-blue-500',
  WORK_IN_PROGRESS: 'bg-amber-500',
  OPERATIONAL: 'bg-emerald-500',
  CLOSED: 'bg-rose-500',
  HOLD: 'bg-slate-400',
}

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
  layout?: 'default' | 'sheet'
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

export function FranchiseSetupFields({ idPrefix, disabled, values, requirePartner = false, layout = 'default' }: FranchiseSetupFieldsProps) {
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

  const sheet = layout === 'sheet'
  const fieldClass = sheet ? schoolForm.field : 'min-w-0 space-y-1.5'
  const labelClass = sheet ? schoolForm.label : 'text-sm font-medium text-slate-700'
  const controlClass = sheet ? schoolForm.control : 'h-10'
  const menuClass = sheet ? schoolForm.menu : undefined
  const partnerLabelClass = sheet ? schoolForm.label : 'text-xs font-medium text-slate-600'
  const partnerControlClass = sheet ? schoolForm.control : 'h-9 bg-white'

  const gstField = (
    <div className={fieldClass}>
      <Label htmlFor={`${idPrefix}-gst_number`} className={labelClass}>
        GST number{!sheet && <span className="font-normal text-slate-400"> (if available)</span>}
      </Label>
      <Input id={`${idPrefix}-gst_number`} name="gst_number" defaultValue={values?.gst_number ?? ''} placeholder="GSTIN" disabled={disabled} className={controlClass} />
    </div>
  )

  const setupFields = (
    <div className={sheet ? schoolForm.grid : 'grid gap-3 sm:grid-cols-2'}>
      <div className={fieldClass}>
        <Label htmlFor={`${idPrefix}-model`} className={labelClass}>
          {sheet ? 'School model' : 'Model'} <span className="text-rose-500">*</span>
        </Label>
        <Select name="model" defaultValue={model || undefined} disabled={disabled} required>
          <SelectTrigger id={`${idPrefix}-model`} className={controlClass}>
            <SelectValue placeholder="Select model" />
          </SelectTrigger>
          <SelectContent className={menuClass}>
            {model && !FRANCHISE_MODELS.includes(model as typeof FRANCHISE_MODELS[number]) && <SelectItem value={model}>{model} (existing)</SelectItem>}
            {FRANCHISE_MODELS.map((option) => (
              <SelectItem key={option} value={option}>
                {sheet ? <span className="capitalize">{option.toLowerCase()}</span> : option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className={fieldClass}>
        <Label htmlFor={`${idPrefix}-status`} className={labelClass}>Status</Label>
        <Select name="status" defaultValue={status} disabled={disabled}>
          <SelectTrigger id={`${idPrefix}-status`} className={controlClass}>
            <SelectValue placeholder="Select status" />
          </SelectTrigger>
          <SelectContent className={menuClass}>
            {status && !FRANCHISE_STATUSES.some((option) => option.value === status) && <SelectItem value={status}>{status} (existing)</SelectItem>}
            {FRANCHISE_STATUSES.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {sheet && <span aria-hidden="true" className={cn('mr-2 inline-block size-2 rounded-full align-middle', statusColors[option.value])} />}
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className={fieldClass}>
        <Label htmlFor={`${idPrefix}-authorization_code`} className={labelClass}>Authorization code</Label>
        <Input
          id={`${idPrefix}-authorization_code`}
          name="authorization_code"
          defaultValue={values?.authorization_code ?? ''}
          placeholder={sheet ? 'Enter code' : undefined}
          disabled={disabled}
          className={controlClass}
        />
      </div>
      {sheet && gstField}
      <div className={fieldClass}>
        <Label htmlFor={`${idPrefix}-city`} className={labelClass}>City</Label>
        <Input id={`${idPrefix}-city`} name="city" defaultValue={values?.city ?? ''} placeholder={sheet ? 'Enter city' : undefined} disabled={disabled} className={controlClass} />
      </div>
      <div className={fieldClass}>
        <Label htmlFor={`${idPrefix}-state`} className={labelClass}>State / union territory</Label>
        <FranchiseStatePicker id={`${idPrefix}-state`} defaultValue={state} disabled={disabled} />
      </div>
      {!sheet && gstField}
    </div>
  )

  const addPartnerButton = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={addPartner}
      disabled={disabled || partners.length >= 5}
      className={sheet
        ? 'h-8 cursor-pointer gap-1.5 rounded-[8px] border-blue-100 bg-blue-50/60 px-2.5 text-xs font-semibold text-[#1556ad] hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800 focus-visible:ring-blue-600'
        : 'gap-1.5 border-slate-200 text-slate-700 hover:bg-slate-50'}
    >
      <Plus aria-hidden="true" className="size-3.5" /> Add partner
    </Button>
  )

  const partnerRows = (
    <div className={sheet ? 'divide-y divide-slate-200' : 'space-y-3'}>
      {partners.map((partner, index) => (
        <div
          key={`${idPrefix}-partner-${index}`}
          role="group"
          aria-label={`Partner ${index + 1}`}
          className={sheet
            ? 'grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-4 first:pt-0 last:pb-0 min-[520px]:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_auto]'
            : 'grid gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-[1fr_1fr_1.2fr_auto]'}
        >
          <div className={sheet ? 'min-w-0 space-y-1.5 min-[520px]:col-span-2' : 'min-w-0 space-y-1'}>
            <Label htmlFor={`${idPrefix}-partner-name-${index}`} className={partnerLabelClass}>
              {sheet && partners.length > 1 && <span className="mr-1 text-xs text-slate-500 tabular-nums">#{index + 1}</span>}
              Partner name{index === 0 && requirePartner && <span className={sheet ? 'text-rose-600' : undefined}> *</span>}
            </Label>
            <Input
              id={`${idPrefix}-partner-name-${index}`}
              name={`partner_name_${index}`}
              value={partner.name}
              onChange={(event) => updatePartner(index, 'name', event.target.value)}
              required={index === 0 && requirePartner}
              placeholder={sheet ? 'Full name' : undefined}
              disabled={disabled}
              className={partnerControlClass}
            />
          </div>
          <div className={sheet ? 'col-span-full min-w-0 space-y-1.5 min-[520px]:col-span-1' : 'min-w-0 space-y-1'}>
            <Label htmlFor={`${idPrefix}-partner-number-${index}`} className={partnerLabelClass}>
              {sheet ? 'Phone number' : 'Partner number'}
            </Label>
            <Input
              id={`${idPrefix}-partner-number-${index}`}
              name={`partner_number_${index}`}
              type="tel"
              value={partner.number}
              onChange={(event) => updatePartner(index, 'number', event.target.value)}
              placeholder={sheet ? 'Enter phone number' : undefined}
              disabled={disabled}
              className={cn(partnerControlClass, sheet && 'tabular-nums')}
            />
          </div>
          <div className={sheet ? 'col-span-full min-w-0 space-y-1.5 min-[520px]:col-span-2' : 'min-w-0 space-y-1'}>
            <Label htmlFor={`${idPrefix}-partner-email-${index}`} className={partnerLabelClass}>
              {sheet ? 'Email address' : 'Partner email'}
            </Label>
            <Input
              id={`${idPrefix}-partner-email-${index}`}
              name={`partner_email_${index}`}
              type="email"
              value={partner.email}
              onChange={(event) => updatePartner(index, 'email', event.target.value)}
              placeholder={sheet ? 'name@example.com' : undefined}
              disabled={disabled}
              className={partnerControlClass}
            />
          </div>
          <div className={sheet ? 'col-start-2 row-start-1 self-end min-[520px]:col-start-3' : 'flex items-end justify-end'}>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove partner ${index + 1}`}
              title={`Remove partner ${index + 1}`}
              onClick={() => removePartner(index)}
              disabled={disabled}
              className={sheet
                ? 'size-10 cursor-pointer rounded-[9px] text-slate-500 hover:bg-rose-50 hover:text-rose-600 focus-visible:ring-blue-600'
                : 'h-9 w-9 text-slate-400 hover:bg-rose-50 hover:text-rose-600'}
            >
              <Trash2 aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  )

  if (sheet) {
    return (
      <>
        <SchoolFormSection icon={GraduationCap} tone="amber" title="School setup">
          {setupFields}
        </SchoolFormSection>
        <SchoolFormSection
          icon={Users}
          tone="green"
          title="Partners"
          badge={
            <span className="rounded-[6px] bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium tracking-normal text-slate-600 tabular-nums">
              {partners.length} / 5
            </span>
          }
          action={addPartnerButton}
        >
          {partnerRows}
        </SchoolFormSection>
      </>
    )
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div>
        <h3 className="text-sm font-semibold tracking-tight text-slate-900">Franchise setup</h3>
        <p className="mt-1 text-xs leading-5 text-slate-500">Choose the school model and record its authorization and location.</p>
      </div>
      {setupFields}
      <div className="space-y-3 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Users className="h-4 w-4 text-slate-500" />Partners</h4>
            <p className="mt-1 text-xs leading-5 text-slate-500">Add up to 5 partners with their contact details.</p>
          </div>
          {addPartnerButton}
        </div>
        {partnerRows}
      </div>
    </section>
  )
}
