'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { validSchoolDate } from '@/lib/school-date'
import { admissionClasses } from '@/lib/school-classes'

export async function createAdmissionForm(orgId: string, formData: FormData) {
  const supabase = createClient(await cookies())

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Please sign in to continue.')

  const [{ data: org }, { data: member }] = await Promise.all([
    supabase.from('organizations').select('owner_id').eq('id', orgId).single(),
    supabase.from('organization_users').select('role, permissions, status').eq('org_id', orgId).eq('user_id', user.id).maybeSingle(),
  ])

  const isAdmin = org?.owner_id === user.id || (member?.status === 'ACTIVE' && (member.role === 'FRANCHISE_ADMIN'
    || (Array.isArray(member.permissions) && member.permissions.includes('students'))))

  if (!isAdmin) {
    throw new Error('You do not have permission to create admission forms.')
  }

  const name = String(formData.get('name') ?? '').trim()
  const deadline = String(formData.get('deadline') ?? '').trim()
  const classes = JSON.parse(String(formData.get('classes') ?? '[]'))

  if (!name || !validSchoolDate(deadline) || !Array.isArray(classes) || !classes.length
    || classes.some(id => typeof id !== 'string' || !id.trim())) {
    throw new Error('Please fill in all required fields.')
  }

  const { data, error: classError } = await supabase.from('school_classes').select('id, name').eq('org_id', orgId)
  if (classError) throw new Error(classError.message)
  const eligibleIds = new Set(admissionClasses(data).map(item => item.id))
  if (classes.some(id => !eligibleIds.has(id))) throw new Error('Choose available classes for this school.')

  const admin = createAdminClient()

  const { error } = await admin.from('school_admission_forms').insert({
    org_id: orgId,
    name,
    deadline,
    classes
  })

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath(`/dashboard/${orgId}/admission`)
}
