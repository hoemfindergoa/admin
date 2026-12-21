import { getOrganizationUsers, getOrganizationUserContext } from './actions'
import { SchoolUsersWorkspace } from '@/components/school-users-workspace'

export default async function OrganizationUsersPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const [users, context] = await Promise.all([getOrganizationUsers(orgId), getOrganizationUserContext(orgId)])
  const members = users.map(user => ({
    id: user.id, name: user.name, email: user.email, role: user.role, status: user.status,
    permissions: Array.isArray(user.permissions) ? user.permissions : [],
    current: user.user_id === context.userId || (!!context.email && user.email?.toLowerCase() === context.email.toLowerCase()),
  }))
  return <SchoolUsersWorkspace orgId={orgId} members={members} canManage={context.canManageUsers} />
}
