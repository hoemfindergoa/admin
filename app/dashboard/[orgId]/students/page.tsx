import { StudentsWorkspace } from '@/components/students-workspace'
import { getStudentWorkspace } from './actions'

export default async function StudentsPage({ params, searchParams }: {
  params: Promise<{ orgId: string }>
  searchParams: Promise<{ class?: string; section?: string; add?: string; edit?: string }>
}) {
  const { orgId } = await params
  const query = await searchParams
  const data = await getStudentWorkspace(orgId)
  return <StudentsWorkspace orgId={orgId} {...data} initialClass={query.class} initialSection={query.section}
    addStudent={query.add === 'true'} editStudent={query.edit} />
}
