'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FranchiseIdentityFields } from '@/components/franchise-identity-fields'
import { Sheet, SheetClose, SheetTrigger } from '@/components/ui/sheet'
import { schoolForm, SchoolSheetContent, SchoolSheetFooter } from '@/components/school-form'
import { cn } from '@/lib/utils'
import { createOrganization } from '@/app/dashboard/actions'
import { FranchiseSetupFields } from '@/components/franchise-setup-fields'
import { toast } from 'sonner'

interface CreateFranchiseSheetProps {
  trigger?: React.ReactNode
}

export function CreateFranchiseSheet({ trigger }: CreateFranchiseSheetProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const [setupResetKey, setSetupResetKey] = useState(0)

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const formData = new FormData(e.currentTarget)

    startTransition(async () => {
      try {
        await createOrganization(formData)
        toast.success('Franchise created. Add payments and school details in franchise settings.')
        setOpen(false)
        formRef.current?.reset()
        setSetupResetKey((current) => current + 1)
        router.refresh()
      } catch (err: any) {
        toast.error(err?.message ?? 'Could not create franchise.')
        setError(err?.message ?? 'Something went wrong. Please try again.')
      }
    })
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        {trigger ?? (
          <Button className={schoolForm.primary}>
            <Plus aria-hidden="true" className="size-4" />
            Create Franchise
          </Button>
        )}
      </SheetTrigger>

      <SchoolSheetContent
        title="Create franchise"
        description="You can edit these details later."
      >
        <form ref={formRef} onSubmit={handleSubmit} aria-busy={isPending} className="flex min-h-0 flex-1 flex-col">
          <div className={schoolForm.scrollBody}>
            <FranchiseIdentityFields key={`identity-${setupResetKey}`} idPrefix="sf" disabled={isPending} />
            <FranchiseSetupFields key={setupResetKey} idPrefix="sf" disabled={isPending} requirePartner layout="sheet" />
          </div>

          <SchoolSheetFooter error={error}>
            <p className="mr-auto hidden text-xs text-slate-500 min-[440px]:block">
              <span className="text-rose-600">*</span> Required fields
            </p>
            <SheetClose asChild>
              <Button type="button" variant="outline" className={schoolForm.secondary} disabled={isPending}>
                Cancel
              </Button>
            </SheetClose>
            <Button type="submit" disabled={isPending} className={cn(schoolForm.primary, 'min-w-0 flex-1 min-[440px]:min-w-40 min-[440px]:flex-none')}>
              {isPending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Plus aria-hidden="true" className="size-4" />}
              {isPending ? 'Creating…' : 'Create Franchise'}
            </Button>
          </SchoolSheetFooter>
        </form>
      </SchoolSheetContent>
    </Sheet>
  )
}
