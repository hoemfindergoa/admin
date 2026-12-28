'use client'

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { removeUser } from '@/app/dashboard/[orgId]/users/actions'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { InviteUserSheet } from '@/components/invite-user-sheet'
import { EditUserPermissionsSheet } from '@/components/edit-user-permissions-sheet'
import { PERMISSIONS_LIST } from '@/components/school-user-fields'
import { directory, DirectoryEmpty, DirectorySearch, DirectoryStatus, PersonAvatar, SchoolDirectory } from '@/components/school-directory'
import { cn } from '@/lib/utils'

type Member = {
  id: string
  name: string
  email: string
  role: string
  status: string
  permissions: string[]
  current: boolean
}

const moduleNames = new Map(PERMISSIONS_LIST.map(item => [item.id, item.label]))

export function SchoolUsersWorkspace({ orgId, members, canManage }: { orgId: string; members: Member[]; canManage: boolean }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [removing, setRemoving] = useState<Member | null>(null)
  const [pending, setPending] = useState(false)
  const active = members.filter(member => member.status === 'ACTIVE').length
  const results = members.filter(member => (!status || status === member.status) &&
    [member.name, member.email, member.role].some(label => label?.toLowerCase().includes(query.trim().toLowerCase())))
  const grid = canManage
    ? '@min-[860px]:grid-cols-[1.25fr_0.8fr_90px_1.2fr_160px]'
    : '@min-[860px]:grid-cols-[1.25fr_0.8fr_90px_1.2fr]'

  async function confirmRemoval() {
    if (!removing || pending) return
    setPending(true)
    try {
      await removeUser(orgId, removing.id)
      setRemoving(null)
      toast.success('Franchise access removed.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not remove access.')
    } finally {
      setPending(false)
    }
  }

  return (
    <SchoolDirectory
      scene="access"
      title="User management"
      summary={`${active} active · ${members.length - active} pending · ${results.length} shown`}
      actions={canManage && <InviteUserSheet orgId={orgId} />}
      filters={<>
        <DirectorySearch label="Search by name, email or role" placeholder="Search users" value={query} onChange={setQuery} />
        <select aria-label="Access status" className={directory.filter} value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PENDING">Pending</option>
        </select>
      </>}
    >
      {!!results.length && (
        <div className={cn(directory.heading, grid)}>
          <span>Staff member</span><span>Role</span><span>Status</span><span>Access</span>
          {canManage && <span className="text-right">Actions</span>}
        </div>
      )}
      {results.map(member => (
        <div key={member.id} className={cn(directory.row, grid, 'grid-cols-[1fr_auto]')}>
          <div className="col-span-full flex min-w-0 items-center gap-3 @min-[860px]:col-span-1">
            <PersonAvatar name={member.name || member.email} />
            <div className="min-w-0">
              <h2 className="font-semibold wrap-anywhere text-slate-900">{member.name} {member.current && <span className={directory.tag}>You</span>}</h2>
              <p className="mt-0.5 text-xs wrap-anywhere text-[#376ba8]">{member.email}</p>
            </div>
          </div>
          <span className="text-xs font-medium capitalize">{member.role.toLowerCase().replaceAll('_', ' ')}</span>
          <DirectoryStatus status={member.status} />
          <div className="col-span-full flex flex-wrap gap-1 @min-[860px]:col-span-1">
            {member.role === 'FRANCHISE_ADMIN' ? <span className={directory.tag}>All modules</span>
              : member.permissions.length ? member.permissions.map(id => (
                <span className={directory.tag} key={id}>{moduleNames.get(id) ?? id}</span>
              )) : <span className="text-xs text-slate-500">No modules assigned</span>}
          </div>
          {canManage && !member.current && (
            <div className="col-span-full flex items-center gap-2 @min-[860px]:col-span-1 @min-[860px]:justify-end">
              <EditUserPermissionsSheet orgId={orgId} user={member} />
              <Button type="button" size="icon" variant="ghost" className="size-8 shrink-0 cursor-pointer rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                title="Remove access" aria-label={`Remove access for ${member.name}`} onClick={() => setRemoving(member)}>
                <Trash2 aria-hidden="true" className="size-4" />
              </Button>
            </div>
          )}
        </div>
      ))}
      {!results.length && <DirectoryEmpty title={members.length ? 'No matching staff members' : 'No staff members yet'}
        hint={members.length ? 'Try a different name or status.' : canManage ? 'Invite a staff member and choose the modules they can use.' : 'Staff accounts for this franchise will appear here.'} />}
      <Dialog open={!!removing} onOpenChange={open => { if (!open && !pending) setRemoving(null) }}>
        <DialogContent className="w-[calc(100%-2rem)] rounded-2xl border-slate-200 bg-white text-slate-950 sm:max-w-md sm:rounded-2xl">
          <DialogTitle>Remove franchise access?</DialogTitle>
          <DialogDescription className="wrap-anywhere text-slate-600">{removing?.name} ({removing?.email}) will lose access to this franchise.</DialogDescription>
          <div className="flex justify-end gap-2">
            <Button variant="outline" className={directory.secondary} disabled={pending} onClick={() => setRemoving(null)}>Cancel</Button>
            <Button className="cursor-pointer rounded-lg bg-rose-700 text-white hover:bg-rose-800" disabled={pending} onClick={confirmRemoval}>
              {pending ? 'Removing…' : 'Remove access'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </SchoolDirectory>
  )
}
