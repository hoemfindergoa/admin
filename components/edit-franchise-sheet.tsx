'use client'

import { useState, useTransition, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Banknote, Building2, Loader2, Settings, Store } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetClose,
} from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { updateOrganization, deleteOrganization } from '@/app/dashboard/actions'
import { FranchiseSetupFields } from '@/components/franchise-setup-fields'
import { FranchiseKitCostFields } from '@/components/franchise-kit-cost-fields'
import { FranchiseFeePaymentsSection } from '@/components/franchise-fee-payments-section'
import { FranchiseCommercialFields } from '@/components/franchise-commercial-fields'
import { toast } from 'sonner'

interface Org {
  id: string
  name: string
  franchise_brand?: string | null
  affiliation?: string | null
  course_type?: string | null
  session_start_date?: string | null
  session_end_date?: string | null
  email?: string | null
  phone?: string | null
  address?: string | null
  logo_url?: string | null
  status?: string | null
  franchise_month?: string | null
  franchise_year?: number | null
  payment_date?: string | null
  model?: string | null
  closure_by?: string | null
  city?: string | null
  state?: string | null
  authorization_code?: string | null
  gst_number?: string | null
  franchise_partners?: unknown
  kit_cost_play_group?: number | null
  kit_cost_nursery?: number | null
  kit_cost_lower_kindergarten?: number | null
  kit_cost_upper_kindergarten?: number | null
  kit_cost_grade_1_to_5?: number | null
  kit_cost_grade_6_to_8?: number | null
  kit_cost_grade_9_to_12?: number | null
  client_name?: string | null
  client_number?: string | null
  franchise_fee?: number | null
  gst?: number | null
  total_franchise_fee?: number | null
  amount_received?: number | null
  confirmation?: string | null
  transaction_details?: string | null
  incentive_amount?: number | null
  transaction_date?: string | null
  manager_name?: string | null
  manager_amount?: number | null
}

interface EditFranchiseSheetProps {
  org: Org
  trigger?: React.ReactNode
}

export function EditFranchiseSheet({ org, trigger }: EditFranchiseSheetProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  
  const initialAffiliationMode = ['CBSE', 'ICSE', 'State Board'].includes(org.affiliation || '') ? 'select' : (org.affiliation ? 'custom' : 'select')
  const [affiliationMode, setAffiliationMode] = useState<'select' | 'custom'>(initialAffiliationMode)
  const [affiliationValue, setAffiliationValue] = useState(org.affiliation || '')

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const formData = new FormData(e.currentTarget)
    
    if (affiliationMode === 'custom') {
      formData.set('affiliation', affiliationValue)
    }

    startTransition(async () => {
      try {
        await updateOrganization(org.id, formData)
        toast.success('Franchise details updated successfully.')
        setOpen(false)
        router.refresh()
      } catch (err: any) {
        toast.error(err?.message ?? 'Could not update franchise details.')
        setError(err?.message ?? 'Something went wrong. Please try again.')
      }
    })
  }

  function handleDelete() {
    if (!confirm(`Are you sure you want to delete ${org.name}? This action cannot be undone and will delete all associated data.`)) return

    setError(null)
    startTransition(async () => {
      try {
        await deleteOrganization(org.id)
        toast.success('Franchise deleted successfully.')
        setOpen(false)
        router.refresh()
      } catch (err: any) {
        toast.error(err?.message ?? 'Could not delete franchise.')
        setError(err?.message ?? 'Failed to delete franchise. It may have dependent data (like students or staff) that needs to be deleted first.')
      }
    })
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        {trigger ? (
          trigger
        ) : (
          <Button variant="ghost" size="icon" className="shrink-0 -mt-2 -mr-2 text-zinc-400 hover:text-indigo-600">
            <Settings className="w-5 h-5" />
            <span className="sr-only">Settings</span>
          </Button>
        )}
      </SheetTrigger>

      <SheetContent side="right" className="flex h-full w-full flex-col overflow-hidden bg-slate-50 p-0 sm:max-w-2xl">
        <SheetHeader className="shrink-0 border-b border-slate-200 bg-white px-5 py-4 text-left sm:px-6">
          <div className="flex items-center gap-3 pr-8">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700">
              <Store className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <SheetTitle className="text-lg font-semibold tracking-tight text-slate-900">Franchise settings</SheetTitle>
              <SheetDescription className="mt-0.5 truncate text-sm text-slate-500">Manage {org.name}, school details, and fee payments.</SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <Tabs defaultValue="details" className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
            <TabsList aria-label="Franchise settings sections" className="grid h-auto w-full grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              <TabsTrigger value="details" className="min-h-10 gap-2 rounded-md text-sm font-medium text-slate-600 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm">
                <Building2 className="h-4 w-4" /> Franchise details
              </TabsTrigger>
              <TabsTrigger value="payments" className="min-h-10 gap-2 rounded-md text-sm font-medium text-slate-600 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm">
                <Banknote className="h-4 w-4" /> Fee payments
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent forceMount value="details" className="mt-0 min-h-0 flex-1 overflow-y-auto data-[state=inactive]:hidden">
            <form onSubmit={handleSubmit} className="space-y-4 p-4 pb-0 sm:p-6 sm:pb-0">
          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
            <Label htmlFor="ef-name" className="text-sm font-medium text-slate-700">
              Franchise Name <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="ef-name"
              name="name"
              required
              defaultValue={org.name}
              disabled={isPending}
              className="h-10"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
            <Label htmlFor="ef-franchise_brand" className="text-sm font-medium text-slate-700">
              Franchise Brand
            </Label>
            <Select name="franchise_brand" defaultValue={org.franchise_brand || undefined} disabled={isPending}>
              <SelectTrigger className="h-10">
                <SelectValue placeholder="Select Franchise Brand" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Little dreamers">Little dreamers</SelectItem>
                <SelectItem value="Motherhood">Motherhood</SelectItem>
                <SelectItem value="best pre school">Best pre school</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
            <Label htmlFor="ef-logo" className="text-sm font-medium text-slate-700">
              Franchise Logo
            </Label>
            {org.logo_url && (
              <div className="mb-3 mt-1">
                <img src={org.logo_url} alt="Current logo" className="h-14 w-14 rounded-lg border border-slate-200 bg-slate-50 p-1 object-contain" />
              </div>
            )}
            <Input
              id="ef-logo"
              name="logo_file"
              type="file"
              accept="image/*"
              disabled={isPending}
              className="cursor-pointer file:text-indigo-600 file:bg-indigo-50 file:rounded-md file:border-0 file:px-3 file:py-1 file:mr-3 h-11 py-2"
            />
            <p className="mt-1 text-xs leading-5 text-slate-500">Upload a new image to replace the current logo.</p>
            <input type="hidden" name="logo_url" value={org.logo_url || ''} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
              <Label className="text-sm font-medium text-slate-700">Affiliation / Board</Label>
              {affiliationMode === 'select' ? (
                <Select 
                  name="affiliation" 
                  defaultValue={initialAffiliationMode === 'select' ? (org.affiliation || undefined) : undefined}
                  disabled={isPending}
                  onValueChange={(val) => {
                    if (val === 'custom') {
                      setAffiliationMode('custom')
                    } else {
                      setAffiliationValue(val)
                    }
                  }}
                >
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="Select Affiliation" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CBSE">CBSE</SelectItem>
                    <SelectItem value="ICSE">ICSE</SelectItem>
                    <SelectItem value="State Board">State Board</SelectItem>
                    <SelectItem value="custom" className="font-medium text-slate-700">
                      + Enter custom...
                    </SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <Input
                    placeholder="Enter custom affiliation..."
                    value={affiliationValue}
                    onChange={(e) => setAffiliationValue(e.target.value)}
                    disabled={isPending}
                    className="h-10"
                  />
                  <button 
                    type="button"
                    onClick={() => setAffiliationMode('select')}
                    className="text-xs font-medium text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline text-left"
                  >
                    Select from existing
                  </button>
                </div>
              )}
            </div>
            
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
              <Label htmlFor="ef-course_type" className="text-sm font-medium text-slate-700">Course Type</Label>
              <Select name="course_type" defaultValue={org.course_type || undefined} disabled={isPending}>
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="Select Course Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Pre Primary">Pre Primary</SelectItem>
                  <SelectItem value="Primary">Primary</SelectItem>
                  <SelectItem value="Middle School">Middle School</SelectItem>
                  <SelectItem value="Secondary School">Secondary School</SelectItem>
                  <SelectItem value="Senior Secondary School">Senior Secondary School</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
              <Label htmlFor="ef-session_start_date" className="text-sm font-medium text-slate-700">Session Start</Label>
              <Input
                type="date"
                id="ef-session_start_date"
                name="session_start_date"
                defaultValue={org.session_start_date ?? ''}
                disabled={isPending}
                className="h-10"
              />
            </div>
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
              <Label htmlFor="ef-session_end_date" className="text-sm font-medium text-slate-700">Session End</Label>
              <Input
                type="date"
                id="ef-session_end_date"
                name="session_end_date"
                defaultValue={org.session_end_date ?? ''}
                disabled={isPending}
                className="h-10"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
              <Label htmlFor="ef-email" className="text-sm font-medium text-slate-700">School Email ID</Label>
              <Input
                type="email"
                id="ef-email"
                name="email"
                defaultValue={org.email ?? ''}
                placeholder="contact@branch.com"
                disabled={isPending}
                className="h-10"
              />
            </div>
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
              <Label htmlFor="ef-phone" className="text-sm font-medium text-slate-700">School Mobile Number</Label>
              <Input
                type="tel"
                id="ef-phone"
                name="phone"
                defaultValue={org.phone ?? ''}
                placeholder="+91 98765 43210"
                disabled={isPending}
                className="h-10"
              />
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
            <Label htmlFor="ef-address" className="text-sm font-medium text-slate-700">School Address</Label>
            <Textarea
              id="ef-address"
              name="address"
              defaultValue={org.address ?? ''}
              placeholder="123 School Ave, City, State"
              disabled={isPending}
              rows={3}
              className="min-h-24 resize-y"
            />
          </div>

          <FranchiseSetupFields idPrefix={`ef-${org.id}`} disabled={isPending} values={org} />
          <FranchiseKitCostFields idPrefix={`ef-${org.id}`} disabled={isPending} values={org} />
          <details className="rounded-xl border border-slate-200 bg-white p-4">
            <summary className="cursor-pointer text-sm font-medium text-slate-700 marker:text-slate-400">Legacy commercial fields</summary>
            <div className="mt-4">
              <FranchiseCommercialFields idPrefix={`ef-legacy-${org.id}`} disabled={isPending} values={org} />
            </div>
          </details>

          {error && (
            <p className="text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-4 py-3 font-medium">
              {error}
            </p>
          )}

          <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:px-6">
            <Button 
              type="button" 
              variant="ghost" 
              disabled={isPending}
              onClick={handleDelete}
              className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
            >
              Delete Franchise
            </Button>
            <div className="flex gap-2">
              <SheetClose asChild>
                <Button type="button" variant="outline" className="h-10 rounded-xl" disabled={isPending}>
                  Cancel
                </Button>
              </SheetClose>
              <Button type="submit" disabled={isPending} className="h-10 rounded-lg bg-slate-900 text-white shadow-sm hover:bg-slate-800 gap-2 font-medium">
                {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {isPending ? 'Saving…' : 'Save Changes'}
              </Button>
            </div>
          </div>
            </form>
          </TabsContent>

          <TabsContent forceMount value="payments" className="mt-0 min-h-0 flex-1 overflow-y-auto data-[state=inactive]:hidden">
            <div className="p-4 sm:p-6">
              <FranchiseFeePaymentsSection orgId={org.id} open={open} />
            </div>
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  )
}
