import { getAttendanceWorkspace } from './actions'
import { AttendanceWorkspace } from '@/components/attendance-workspace'

export default async function AttendancePage({ params, searchParams }: {
  params: Promise<{ orgId: string }>
  searchParams: Promise<{ date?: string; classId?: string; sectionId?: string; register?: string }>
}) {
  const { orgId } = await params
  const { date, classId, sectionId, register } = await searchParams
  const data = await getAttendanceWorkspace(orgId, date, classId, sectionId, register)
  return <AttendanceWorkspace orgId={orgId} data={data} />
}
