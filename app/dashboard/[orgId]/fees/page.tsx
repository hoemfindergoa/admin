import { FeeWorkspace } from '@/components/fee-workspace'
import { getSchoolFees } from '../finance/actions'

export default async function FeesPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const data = await getSchoolFees(orgId)
  return <FeeWorkspace orgId={orgId} {...data} />
}
