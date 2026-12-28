import { TeacherClassroom } from '@/components/teacher-classroom'
import { getTeacherClassroom } from '@/app/teacher/[orgId]/actions'
import { SchoolDashboardSurface } from '@/components/school-dashboard-surface'
import { OperationsEmpty, operationsPanel } from '@/components/school-operations'
import { AlertCircle } from 'lucide-react'

export default async function TeacherClassesPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  try {
    const data = await getTeacherClassroom(orgId)
    return <TeacherClassroom orgId={orgId} data={data} />
  } catch (error: any) {
    return (
      <SchoolDashboardSurface compact franchise>
        <div role="alert" className={operationsPanel}>
          <OperationsEmpty icon={AlertCircle} title="Failed to load classroom">
            {error?.message ?? 'An unknown error occurred.'}
          </OperationsEmpty>
        </div>
      </SchoolDashboardSurface>
    )
  }
}
