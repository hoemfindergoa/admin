'use client'

import { useEffect, useState } from 'react'
import { ImagePlus, Store, Upload } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { schoolForm, SchoolFormSection } from '@/components/school-form'
import { franchiseBrandName, LITTLE_DREAMERS_BRAND } from '@/utils/franchise-options'

type FranchiseIdentityProps = {
  idPrefix: string
  disabled: boolean
  values?: { name: string; franchise_brand?: string | null; logo_url?: string | null }
}

export function FranchiseIdentityFields({ idPrefix, disabled, values }: FranchiseIdentityProps) {
  return (
    <SchoolFormSection icon={Store} tone="blue" title="Franchise details">
      <div className={schoolForm.grid}>
        <div className={schoolForm.field}>
          <Label htmlFor={`${idPrefix}-name`} className={schoolForm.label}>
            Franchise name <span aria-hidden="true" className="text-rose-600">*</span>
          </Label>
          <Input
            id={`${idPrefix}-name`}
            name="name"
            required
            defaultValue={values?.name}
            placeholder="e.g. Dheeraj Playschool North"
            disabled={disabled}
            className={schoolForm.control}
          />
        </div>
        <div className={schoolForm.field}>
          <Label htmlFor={`${idPrefix}-franchise_brand`} className={schoolForm.label}>Franchise brand</Label>
          <Select name="franchise_brand" defaultValue={franchiseBrandName(values?.franchise_brand) || undefined} disabled={disabled}>
            <SelectTrigger id={`${idPrefix}-franchise_brand`} className={schoolForm.control}>
              <SelectValue placeholder="Select brand" />
            </SelectTrigger>
            <SelectContent className={schoolForm.menu}>
              <SelectItem value={LITTLE_DREAMERS_BRAND}>{LITTLE_DREAMERS_BRAND}</SelectItem>
              <SelectItem value="Motherhood">Motherhood</SelectItem>
              <SelectItem value="best pre school">Best pre school</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <FranchiseLogoField id={`${idPrefix}-logo`} currentLogo={values?.logo_url} disabled={disabled} />
    </SchoolFormSection>
  )
}

function FranchiseLogoField({ id, currentLogo, disabled }: { id: string; currentLogo?: string | null; disabled: boolean }) {
  const [logo, setLogo] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)

  useEffect(() => {
    if (!logo) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(logo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [logo])

  const [failedImage, setFailedImage] = useState<string>()
  const image = logo ? preview : currentLogo

  return (
    <div className="relative flex min-w-0 items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-3 transition-colors hover:border-blue-400 hover:bg-blue-50/50 focus-within:border-blue-500 focus-within:ring-[3px] focus-within:ring-blue-100">
      <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-[9px] border border-slate-200 bg-white text-slate-500">
        {image && image !== failedImage ? (
          <img src={image} alt={logo ? 'Selected logo' : 'Current logo'} className="size-full object-contain" onError={() => setFailedImage(image)} />
        ) : (
          <ImagePlus aria-hidden="true" className="size-5" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <Label htmlFor={id} className={schoolForm.label}>Franchise logo</Label>
        <p id={`${id}-hint`} className="mt-0.5 text-xs leading-4 text-slate-500">
          {logo ? <span className="block truncate" title={logo.name}>{logo.name}</span> : 'Use a square PNG or JPG.'}
        </p>
      </div>
      <span aria-hidden="true" className="flex shrink-0 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-[#1556ad] shadow-xs">
        <Upload className="size-3.5" />
        {logo || currentLogo ? 'Change' : 'Upload'}
      </span>
      <input
        id={id}
        name="logo_file"
        type="file"
        accept="image/*"
        aria-describedby={`${id}-hint`}
        disabled={disabled}
        onChange={(event) => setLogo(event.currentTarget.files?.[0] ?? null)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0 file:cursor-pointer disabled:cursor-not-allowed"
      />
    </div>
  )
}
