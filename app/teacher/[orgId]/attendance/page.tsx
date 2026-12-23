import { getAttendanceWorkspace } from '@/app/dashboard/[orgId]/attendance/actions'
import { AttendanceWorkspace } from '@/components/attendance-workspace'

export default async function TeacherAttendancePage({ params, searchParams }: {
  params: Promise<{ orgId: string }>
  searchParams: Promise<{ date?: string; classId?: string; sectionId?: string }>
}) {
  const { orgId } = await params
  const { date, classId, sectionId } = await searchParams
  const data = await getAttendanceWorkspace(orgId, date, classId, sectionId)
  return <AttendanceWorkspace orgId={orgId} data={data} teacherPortal />
}
