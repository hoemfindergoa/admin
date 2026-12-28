import { Button } from '@/components/ui/button'
import { SchoolDashboardSurface, SchoolPageHeader } from '@/components/school-dashboard-surface'
import { schoolForm } from '@/components/school-form'
import { PERMISSIONS_LIST, StaffInviteFields } from '@/components/school-user-fields'
import { inviteUser } from '../actions'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function InviteUserPage({
  params
}: {
  params: Promise<{ orgId: string }>
}) {
  const { orgId } = await params

  async function handleInvite(formData: FormData) {
    'use server'
    // Extract selected permissions
    const selectedPermissions = PERMISSIONS_LIST
      .map(p => p.id)
      .filter(id => formData.get(`permission_${id}`) === 'on')

    await inviteUser(orgId, formData, selectedPermissions)
    redirect(`/dashboard/${orgId}/users`)
  }

  return (
    <SchoolDashboardSurface compact franchise>
      <div className="mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <SchoolPageHeader scene="letters" title="Invite staff member">Choose access for this franchise.</SchoolPageHeader>
        <form action={handleInvite} className="px-5 pb-5 sm:px-7">
          <StaffInviteFields />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button asChild variant="outline" className={schoolForm.secondary}>
              <Link href={`/dashboard/${orgId}/users`}>Cancel</Link>
            </Button>
            <Button type="submit" className={schoolForm.primary}>Send invitation</Button>
          </div>
        </form>
      </div>
    </SchoolDashboardSurface>
  )
}
