import { getTeacherClassroom } from '@/app/teacher/[orgId]/actions'
import { TeacherUpdatesWorkspace } from '@/components/teacher-updates-workspace'

export default async function TeacherUpdatesPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const data = await getTeacherClassroom(orgId)
  return <TeacherUpdatesWorkspace orgId={orgId} data={data} />
}
