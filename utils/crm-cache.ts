import { revalidateTag } from 'next/cache'

const CRM_WORKSPACE_DATA_TAG = 'crm-workspace-data'

export function invalidateCrmWorkspaceData() {
  revalidateTag(CRM_WORKSPACE_DATA_TAG)
}
