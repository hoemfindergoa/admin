import { redirect } from 'next/navigation'

export default async function CrmPerformancePage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params
  redirect(`/crm/${workspaceId}/reports`)
}
