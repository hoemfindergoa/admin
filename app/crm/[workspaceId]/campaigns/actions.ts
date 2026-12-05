'use server'

import { revalidatePath as nextRevalidatePath } from 'next/cache'
import { invalidateCrmWorkspaceData } from '@/utils/crm-cache'
import { cookies } from 'next/headers'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { getCrmAccess } from '@/utils/crm-access'

function revalidatePath(path: string) {
  invalidateCrmWorkspaceData()
  nextRevalidatePath(path)
}

const VALID_CAMPAIGN_STATUSES = ['PLANNING', 'ACTIVE', 'COMPLETED'] as const

function isManager(access: any) {
  return access.isSuperAdmin || ['CRM_ADMIN', 'SALES_MANAGER'].includes(access.crmUser?.role)
}

export type CampaignActionResult = { ok: true } | { ok: false; error: string }

export async function addCampaign(workspaceId: string, formData: FormData): Promise<CampaignActionResult> {
  try {
    const supabase = createClient(await cookies())
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return { ok: false, error: 'Your session expired. Please sign in again.' }

    const access = await getCrmAccess(user.id, workspaceId)
    if (!access.canAccessCrm || !access.crmWorkspaceId) return { ok: false, error: 'No access to this CRM workspace.' }
    if (!isManager(access)) return { ok: false, error: 'Only workspace admins and managers can create campaigns.' }

    const name = String(formData.get('name') ?? '').trim()
    if (!name) return { ok: false, error: 'Campaign name is required.' }

    const channel = String(formData.get('channel') ?? '').trim() || 'OTHER'
    const rawStatus = String(formData.get('status') ?? 'PLANNING').trim().toUpperCase()
    const normalizedStatus = rawStatus === 'DRAFT' ? 'PLANNING' : rawStatus
    if (!VALID_CAMPAIGN_STATUSES.includes(normalizedStatus as typeof VALID_CAMPAIGN_STATUSES[number])) {
      return { ok: false, error: `Status must be one of ${VALID_CAMPAIGN_STATUSES.join(', ')}.` }
    }

    const startDate = String(formData.get('start_date') ?? '').trim() || null
    const endDate = String(formData.get('end_date') ?? '').trim() || null
    if (startDate && endDate && endDate < startDate) {
      return { ok: false, error: 'End date cannot be earlier than start date.' }
    }

    const rawBudget = String(formData.get('budget') ?? '').trim()
    const budget = rawBudget ? Number(rawBudget) : 0
    if (!Number.isFinite(budget) || budget < 0) {
      return { ok: false, error: 'Budget must be a valid non-negative number.' }
    }

    const ownerUserId = String(formData.get('owner_user_id') ?? '').trim() || null

    const admin = createAdminClient()
    if (ownerUserId && ownerUserId !== user.id) {
      const { data: member } = await admin
        .from('crm_users')
        .select('id')
        .eq('crm_workspace_id', access.crmWorkspaceId)
        .eq('user_id', ownerUserId)
        .eq('status', 'ACTIVE')
        .maybeSingle()
      if (!member) return { ok: false, error: 'Choose an active teammate in this workspace.' }
    }

    const { error } = await admin.from('crm_campaigns').insert({
      crm_workspace_id: access.crmWorkspaceId,
      name,
      channel,
      status: normalizedStatus,
      start_date: startDate,
      end_date: endDate,
      budget,
      owner_user_id: ownerUserId,
      created_by: user.id,
    })

    if (error) {
      console.error('[addCampaign] Supabase insert error:', error)
      return { ok: false, error: error.message }
    }

    revalidatePath(`/crm/${workspaceId}/campaigns`)
    revalidatePath(`/crm/${workspaceId}/leads`)
    return { ok: true }
  } catch (err) {
    console.error('[addCampaign] Unexpected error:', err)
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to create campaign.' }
  }
}

export async function updateCampaignStatus(workspaceId: string, campaignId: string, status: string): Promise<CampaignActionResult> {
  try {
    const supabase = createClient(await cookies())
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return { ok: false, error: 'Your session expired. Please sign in again.' }

    const access = await getCrmAccess(user.id, workspaceId)
    if (!access.canAccessCrm || !access.crmWorkspaceId) return { ok: false, error: 'No access to this CRM workspace.' }
    if (!isManager(access)) return { ok: false, error: 'Only workspace admins and managers can update campaigns.' }

    const normalizedStatus = status.trim().toUpperCase()
    if (!VALID_CAMPAIGN_STATUSES.includes(normalizedStatus as typeof VALID_CAMPAIGN_STATUSES[number])) {
      return { ok: false, error: `Status must be one of ${VALID_CAMPAIGN_STATUSES.join(', ')}.` }
    }

    const admin = createAdminClient()
    const { error } = await admin.from('crm_campaigns')
      .update({ status: normalizedStatus })
      .eq('crm_workspace_id', access.crmWorkspaceId)
      .eq('id', campaignId)

    if (error) {
      console.error('[updateCampaignStatus] Supabase update error:', error)
      return { ok: false, error: error.message }
    }
    revalidatePath(`/crm/${workspaceId}/campaigns`)
    revalidatePath(`/crm/${workspaceId}/leads`)
    return { ok: true }
  } catch (err) {
    console.error('[updateCampaignStatus] Unexpected error:', err)
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to update campaign.' }
  }
}

export async function deleteCampaign(workspaceId: string, campaignId: string): Promise<CampaignActionResult> {
  try {
    const supabase = createClient(await cookies())
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return { ok: false, error: 'Your session expired. Please sign in again.' }

    const access = await getCrmAccess(user.id, workspaceId)
    if (!access.canAccessCrm || !access.crmWorkspaceId) return { ok: false, error: 'No access to this CRM workspace.' }
    if (!isManager(access)) return { ok: false, error: 'Only workspace admins and managers can delete campaigns.' }

    const admin = createAdminClient()
    const { error } = await admin.from('crm_campaigns')
      .delete()
      .eq('crm_workspace_id', access.crmWorkspaceId)
      .eq('id', campaignId)

    if (error) {
      console.error('[deleteCampaign] Supabase delete error:', error)
      return { ok: false, error: error.message }
    }
    revalidatePath(`/crm/${workspaceId}/campaigns`)
    revalidatePath(`/crm/${workspaceId}/leads`)
    return { ok: true }
  } catch (err) {
    console.error('[deleteCampaign] Unexpected error:', err)
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to delete campaign.' }
  }
}
