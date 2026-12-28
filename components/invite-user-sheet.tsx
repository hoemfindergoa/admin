'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { UserPlus, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SchoolSheetContent, SchoolSheetFooter, schoolForm } from '@/components/school-form'
import { Sheet, SheetClose, SheetTrigger } from '@/components/ui/sheet'
import { PERMISSIONS_LIST, StaffInviteFields } from '@/components/school-user-fields'
import { inviteUser } from '@/app/dashboard/[orgId]/users/actions'
import { toast } from 'sonner'

interface InviteUserSheetProps {
  orgId: string
  trigger?: React.ReactNode
}

export function InviteUserSheet({ orgId, trigger }: InviteUserSheetProps) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const formData = new FormData(e.currentTarget)

    const selectedPermissions = PERMISSIONS_LIST
      .map((p) => p.id)
      .filter((id) => formData.get(`permission_${id}`) === 'on')

    startTransition(async () => {
      try {
        await inviteUser(orgId, formData, selectedPermissions)
        toast.success('Invitation sent successfully.')
        setOpen(false)
        formRef.current?.reset()
        router.refresh()
      } catch (err: any) {
        toast.error(err?.message ?? 'Could not send invitation.')
        setError(err?.message ?? 'Something went wrong. Please try again.')
      }
    })
  }

  return (
    <Sheet open={open} onOpenChange={next => { if (next) setError(null); setOpen(next) }}>
      <SheetTrigger asChild>
        {trigger ?? <Button className={schoolForm.primary}><UserPlus className="size-4" aria-hidden="true" />Invite user</Button>}
      </SheetTrigger>
      <SchoolSheetContent scene="letters" title="Invite staff member" description="Give a staff member access to this franchise.">
        <form ref={formRef} onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className={schoolForm.scrollBody}>
            <StaffInviteFields disabled={isPending} />
          </div>
          <SchoolSheetFooter error={error}>
            <SheetClose asChild><Button type="button" variant="outline" className={schoolForm.secondary} disabled={isPending}>Cancel</Button></SheetClose>
            <Button type="submit" className={schoolForm.primary} disabled={isPending}>
              {isPending && <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />}
              {isPending ? 'Sending…' : 'Send invitation'}
            </Button>
          </SchoolSheetFooter>
        </form>
      </SchoolSheetContent>
    </Sheet>
  )
}
