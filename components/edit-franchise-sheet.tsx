'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Banknote, BookOpen, Building2, Check, Contact, Loader2, Pencil, Trash2 } from 'lucide-react'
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
import { Sheet, SheetClose, SheetTrigger } from '@/components/ui/sheet'
import { schoolForm, SchoolFormSection, SchoolSheetContent, SchoolSheetFooter } from '@/components/school-form'
import { FranchiseIdentityFields } from '@/components/franchise-identity-fields'
import { cn } from '@/lib/utils'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { updateOrganization, deleteOrganization } from '@/app/dashboard/actions'
import { FranchiseSetupFields } from '@/components/franchise-setup-fields'
import { FranchiseKitCostFields } from '@/components/franchise-kit-cost-fields'
import { FranchiseFeePaymentsSection } from '@/components/franchise-fee-payments-section'
import { FranchiseCommercialFields } from '@/components/franchise-commercial-fields'
import { toast } from 'sonner'

const tabClass = 'h-full cursor-pointer gap-2 rounded-none border-b-2 border-transparent px-0 text-[13px] font-medium text-slate-500 hover:text-slate-900 focus-visible:ring-inset focus-visible:ring-blue-500 data-[state=active]:border-[#1556ad] data-[state=active]:bg-white data-[state=active]:text-[#1556ad] data-[state=active]:shadow-none'

export interface Franchise {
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
  franchise_fee?: number | null
}

interface EditFranchiseSheetProps {
  org: Franchise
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
        {trigger ?? (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Edit ${org.name}`}
            title="Edit franchise"
            className="size-9 shrink-0 cursor-pointer rounded-[9px] border border-slate-200 bg-white text-slate-500 shadow-xs hover:border-blue-200 hover:bg-blue-50 hover:text-[#1556ad] focus-visible:ring-blue-600"
          >
            <Pencil aria-hidden="true" className="size-4" />
          </Button>
        )}
      </SheetTrigger>

      <SchoolSheetContent title="Edit franchise" description={org.name}>
        <Tabs defaultValue="details" className="flex min-h-0 flex-1 flex-col">
          <TabsList aria-label="Franchise settings sections" className="h-12 shrink-0 justify-start gap-5 rounded-none border-b border-slate-200 bg-white px-5 py-0 min-[520px]:gap-7 min-[520px]:px-7">
            <TabsTrigger value="details" className={tabClass}>
              <Building2 aria-hidden="true" className="size-4" />
              Franchise details
            </TabsTrigger>
            <TabsTrigger value="payments" className={tabClass}>
              <Banknote aria-hidden="true" className="size-4" /> Fee payments
            </TabsTrigger>
          </TabsList>

          <TabsContent forceMount value="details" className="mt-0 flex min-h-0 flex-1 flex-col focus-visible:ring-inset focus-visible:ring-blue-500 data-[state=inactive]:hidden">
            <form onSubmit={handleSubmit} aria-busy={isPending} className="flex min-h-0 flex-1 flex-col">
              <div className={schoolForm.scrollBody}>
                <FranchiseIdentityFields idPrefix="ef" disabled={isPending} values={org} />
                <input type="hidden" name="logo_url" value={org.logo_url || ''} />

                <SchoolFormSection icon={BookOpen} tone="violet" title="Academics">
                  <div className={schoolForm.grid}>
                    <div className={schoolForm.field}>
                      <Label htmlFor="ef-affiliation" className={schoolForm.label}>Affiliation / board</Label>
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
                          <SelectTrigger id="ef-affiliation" className={schoolForm.control}>
                            <SelectValue placeholder="Select affiliation" />
                          </SelectTrigger>
                          <SelectContent className={schoolForm.menu}>
                            <SelectItem value="CBSE">CBSE</SelectItem>
                            <SelectItem value="ICSE">ICSE</SelectItem>
                            <SelectItem value="State Board">State Board</SelectItem>
                            <SelectItem value="custom" className="font-medium text-[#1556ad]">+ Enter custom affiliation</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <>
                          <Input
                            id="ef-affiliation"
                            placeholder="Enter custom affiliation"
                            value={affiliationValue}
                            onChange={(e) => setAffiliationValue(e.target.value)}
                            disabled={isPending}
                            className={schoolForm.control}
                          />
                          <button
                            type="button"
                            onClick={() => setAffiliationMode('select')}
                            className="cursor-pointer self-start text-xs font-medium text-[#1556ad] underline-offset-4 hover:underline focus-visible:outline-blue-600"
                          >
                            Select from existing
                          </button>
                        </>
                      )}
                    </div>
                    <div className={schoolForm.field}>
                      <Label htmlFor="ef-course_type" className={schoolForm.label}>Course type</Label>
                      <Select name="course_type" defaultValue={org.course_type || undefined} disabled={isPending}>
                        <SelectTrigger id="ef-course_type" className={schoolForm.control}>
                          <SelectValue placeholder="Select course type" />
                        </SelectTrigger>
                        <SelectContent className={schoolForm.menu}>
                          <SelectItem value="Pre Primary">Pre Primary</SelectItem>
                          <SelectItem value="Primary">Primary</SelectItem>
                          <SelectItem value="Middle School">Middle School</SelectItem>
                          <SelectItem value="Secondary School">Secondary School</SelectItem>
                          <SelectItem value="Senior Secondary School">Senior Secondary School</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className={schoolForm.field}>
                      <Label htmlFor="ef-session_start_date" className={schoolForm.label}>Session start</Label>
                      <Input type="date" id="ef-session_start_date" name="session_start_date" defaultValue={org.session_start_date ?? ''} disabled={isPending} className={schoolForm.control} />
                    </div>
                    <div className={schoolForm.field}>
                      <Label htmlFor="ef-session_end_date" className={schoolForm.label}>Session end</Label>
                      <Input type="date" id="ef-session_end_date" name="session_end_date" defaultValue={org.session_end_date ?? ''} disabled={isPending} className={schoolForm.control} />
                    </div>
                  </div>
                </SchoolFormSection>

                <SchoolFormSection icon={Contact} tone="green" title="School contact">
                  <div className={schoolForm.grid}>
                    <div className={schoolForm.field}>
                      <Label htmlFor="ef-email" className={schoolForm.label}>School email</Label>
                      <Input type="email" id="ef-email" name="email" defaultValue={org.email ?? ''} placeholder="contact@branch.com" disabled={isPending} className={schoolForm.control} />
                    </div>
                    <div className={schoolForm.field}>
                      <Label htmlFor="ef-phone" className={schoolForm.label}>Mobile number</Label>
                      <Input type="tel" id="ef-phone" name="phone" defaultValue={org.phone ?? ''} placeholder="+91 98765 43210" disabled={isPending} className={schoolForm.control} />
                    </div>
                  </div>
                  <div className={schoolForm.field}>
                    <Label htmlFor="ef-address" className={schoolForm.label}>School address</Label>
                    <Textarea
                      id="ef-address"
                      name="address"
                      defaultValue={org.address ?? ''}
                      placeholder="Street, city and state"
                      disabled={isPending}
                      rows={3}
                      className={cn(schoolForm.control, 'h-auto resize-y')}
                    />
                  </div>
                </SchoolFormSection>

                <FranchiseSetupFields idPrefix={`ef-${org.id}`} disabled={isPending} values={org} layout="sheet" />
                <FranchiseCommercialFields idPrefix={`ef-${org.id}`} disabled={isPending} values={org} />
                <FranchiseKitCostFields idPrefix={`ef-${org.id}`} disabled={isPending} values={org} />
              </div>

              <SchoolSheetFooter error={error}>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={isPending}
                  onClick={handleDelete}
                  title="Delete franchise"
                  className="mr-auto h-10 cursor-pointer gap-2 rounded-[9px] px-2.5 text-[13px] text-rose-700 hover:bg-rose-50 hover:text-rose-800 focus-visible:ring-rose-500"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  <span className="max-[450px]:sr-only">Delete franchise</span>
                </Button>
                <SheetClose asChild>
                  <Button type="button" variant="outline" className={schoolForm.secondary} disabled={isPending}>
                    Cancel
                  </Button>
                </SheetClose>
                <Button type="submit" disabled={isPending} className={cn(schoolForm.primary, 'min-w-0 max-[360px]:px-3 min-[400px]:min-w-36')}>
                  {isPending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Check aria-hidden="true" className="size-4" />}
                  {isPending ? 'Saving…' : 'Save changes'}
                </Button>
              </SchoolSheetFooter>
            </form>
          </TabsContent>

          <TabsContent forceMount value="payments" className={cn(schoolForm.scrollBody, 'mt-0 pb-5 focus-visible:ring-inset focus-visible:ring-blue-500 data-[state=inactive]:hidden')}>
            <FranchiseFeePaymentsSection orgId={org.id} open={open} />
          </TabsContent>
        </Tabs>
      </SchoolSheetContent>
    </Sheet>
  )
}
