import { getCrmData } from '../actions'
import { getCrmPerformanceData } from '../performance/actions'
import { CrmReports } from '@/components/crm-reports'

export default async function ReportsPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params
  const data = await getCrmData(workspaceId, 'reports')
  const canViewTeamPerformance = data.access.isSuperAdmin || ['CRM_ADMIN', 'SALES_MANAGER'].includes(data.access.role)
  const performanceData = canViewTeamPerformance ? await getCrmPerformanceData(workspaceId) : null

  return <CrmReports data={data} performanceData={performanceData} />
}
