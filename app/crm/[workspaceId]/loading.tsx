import { CrmLoadingFrame, OverviewPlaceholder } from '@/components/crm-skeleton'

export default function CrmSectionLoading() {
  return (
    <CrmLoadingFrame label="Loading CRM section">
      <OverviewPlaceholder />
    </CrmLoadingFrame>
  )
}
