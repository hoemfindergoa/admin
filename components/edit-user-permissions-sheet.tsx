'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Shield } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SchoolSheetContent, SchoolSheetFooter, schoolForm } from '@/components/school-form'
import { Sheet, SheetClose, SheetTrigger } from '@/components/ui/sheet'
import { PermissionFields } from '@/components/school-user-fields'
import { updateUserPermissions } from '@/app/dashboard/[orgId]/users/actions'
import { toast } from 'sonner'

export function EditUserPermissionsSheet({
  orgId,
  user,
}: {
  orgId: string
  user: { id: string; name: string; permissions: string[] | null }
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string[]>(user.permissions ?? [])
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function save() {
    setError(null)
    startTransition(async () => {
      try {
        await updateUserPermissions(orgId, user.id, selected)
        toast.success('User permissions updated.')
        setOpen(false)
        router.refresh()
      } catch (err: any) {
        toast.error(err?.message ?? 'Could not update user permissions.')
        setError(err?.message ?? 'Could not update permissions.')
      }
    })
  }

  return (
    <Sheet open={open} onOpenChange={next => {
      setOpen(next)
      if (next) { setSelected(user.permissions ?? []); setError(null) }
    }}>
      <SheetTrigger asChild>
        <Button variant="outline" aria-label={`Edit permissions for ${user.name}`} className="h-8 cursor-pointer gap-1.5 rounded-lg border-slate-200 bg-white px-2.5 text-xs text-[#1556ad] hover:bg-blue-50 hover:text-[#10468f]">
          <Shield className="size-3.5" aria-hidden="true" /> Permissions
        </Button>
      </SheetTrigger>
      <SchoolSheetContent scene="access" title="Edit permissions" description={user.name}>
        <div className={schoolForm.scrollBody}>
          <PermissionFields selected={selected} onChange={setSelected} disabled={isPending} />
        </div>
        <SchoolSheetFooter error={error}>
          <SheetClose asChild><Button type="button" variant="outline" disabled={isPending} className={schoolForm.secondary}>Cancel</Button></SheetClose>
          <Button onClick={save} disabled={isPending} className={schoolForm.primary}>
            {isPending && <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />}
            {isPending ? 'Saving…' : 'Save permissions'}
          </Button>
        </SchoolSheetFooter>
      </SchoolSheetContent>
    </Sheet>
  )
}
