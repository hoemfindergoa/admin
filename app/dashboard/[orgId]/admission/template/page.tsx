import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'

import { AdmissionPaper } from '@/components/admission-paper'

export default async function AdmissionTemplatePage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const supabase = createClient(await cookies())

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: org } = await supabase.from('organizations').select('name, logo_url').eq('id', orgId).single()
  if (!org) redirect('/dashboard')

  return <AdmissionPaper orgId={orgId} school={org.name} logo={org.logo_url} />
}
