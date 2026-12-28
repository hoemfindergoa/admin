import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { AdmissionWorkspace } from '@/components/admission-workspace'
import { schoolToday } from '@/lib/school-date'
import { admissionClasses } from '@/lib/school-classes'

export default async function AdmissionPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const supabase = createClient(await cookies())

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: org }, { data: member }] = await Promise.all([
    supabase.from('organizations').select('*').eq('id', orgId).single(),
    supabase.from('organization_users').select('role, permissions, status').eq('org_id', orgId).eq('user_id', user.id).maybeSingle(),
  ])

  const isOwner = org?.owner_id === user.id
  const hasAccess = isOwner || (member?.status === 'ACTIVE' && (member.role === 'FRANCHISE_ADMIN'
    || (Array.isArray(member.permissions) && member.permissions.includes('students'))))

  if (!hasAccess) {
    return <div className="p-8"><p className="text-muted-foreground text-sm">You do not have permission to view this page.</p></div>
  }

  const { data, error: classError } = await supabase.from('school_classes').select('id, name').eq('org_id', orgId).order('sort_order').order('name')
  if (classError) throw new Error(classError.message)
  const classes = admissionClasses(data)

  const admin = createAdminClient()
  const { data: formsData, error } = await admin
    .from('school_admission_forms')
    .select('id, name, deadline, classes')
    .eq('org_id', orgId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error("Error fetching forms:", error)
  }

  return <AdmissionWorkspace orgId={orgId} classes={classes} forms={formsData ?? []} today={schoolToday()} loadFailed={!!error} />
}
