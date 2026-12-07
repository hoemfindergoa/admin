'use server'

import { revalidatePath as nextRevalidatePath } from 'next/cache'
import { invalidateCrmWorkspaceData } from '@/utils/crm-cache'
import { cookies } from 'next/headers'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { getCrmAccess } from '@/utils/crm-access'
import { redirect } from 'next/navigation'
import { recordCrmLeadPerformanceEvent } from '@/utils/crm-performance'

function revalidatePath(path: string) {
  invalidateCrmWorkspaceData()
  nextRevalidatePath(path)
}
import type { BulkLeadRow } from '@/utils/crm-leads-excel'

function isManager(access: any) {
  return access.isSuperAdmin || ['CRM_ADMIN', 'SALES_MANAGER'].includes(access.crmUser?.role)
}

async function requireLead(workspaceId: string, leadId: string) {
  const supabase = createClient(await cookies())
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const access = await getCrmAccess(user.id, workspaceId)
  if (!access.canAccessCrm) throw new Error('No access.')
  const admin = createAdminClient()
  const { data: lead, error } = await admin.from('crm_leads').select('id, owner_user_id, company_name, status').eq('id', leadId).eq('crm_workspace_id', access.crmWorkspaceId).maybeSingle()
  if (error || !lead) throw new Error(error?.message ?? 'Lead not found.')
  if (!isManager(access) && lead.owner_user_id !== user.id) throw new Error('You can only access leads assigned to you.')
  return { user, access, supabase, admin, lead }
}

// ─── Simple add lead ────────────────────────────────────────────────────────
export async function addLead(workspaceId: string, formData: FormData) {
  const supabase = createClient(await cookies())
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const access = await getCrmAccess(user.id, workspaceId)
  if (!access.canAccessCrm) throw new Error('No access.')

  const isManager = access.isSuperAdmin || ['CRM_ADMIN', 'SALES_MANAGER'].includes(access.crmUser?.role)
  const requestedOwnerId = String(formData.get('owner_user_id') ?? '').trim()
  const ownerUserId = isManager ? (requestedOwnerId || user.id) : user.id
  if (isManager && ownerUserId !== user.id) {
    const { data: assignee } = await createAdminClient().from('crm_users').select('id').eq('crm_workspace_id', access.crmWorkspaceId).eq('user_id', ownerUserId).eq('status', 'ACTIVE').maybeSingle()
    if (!assignee) throw new Error('Choose an active teammate in this workspace.')
  }

  const { data: newLead, error } = await supabase.from('crm_leads').insert({
    crm_workspace_id: access.crmWorkspaceId,
    company_name: String(formData.get('company_name') ?? '').trim(),
    contact_name: String(formData.get('contact_name') ?? '').trim(),
    email: String(formData.get('email') ?? '').trim() || null,
    phone: String(formData.get('phone') ?? '').trim() || null,
    source: String(formData.get('source') ?? 'Website').trim() || 'Website',
    status: 'NEW',
    notes: String(formData.get('notes') ?? '').trim() || null,
    campaign_id: String(formData.get('campaign_id') ?? '').trim() || null,
    owner_user_id: ownerUserId,
    created_by: user.id,
    city_location: String(formData.get('city_location') ?? '').trim() || null,
    investment_budget: String(formData.get('investment_budget') ?? '').trim() || null,
    owns_property: String(formData.get('owns_property') ?? '').trim() || null,
  }).select('id, company_name').single()

  if (error) throw new Error(error.message)

  await recordCrmLeadPerformanceEvent(createAdminClient(), {
    workspaceId: access.crmWorkspaceId,
    leadId: newLead.id,
    actorUserId: user.id,
    eventType: 'ASSIGNED',
    assignedToUserId: ownerUserId,
  })

  // Notify the assigned user if they didn't create it
  if (ownerUserId !== user.id) {
    await supabase.from('crm_activities').insert({
      crm_workspace_id: access.crmWorkspaceId,
      kind: 'TASK',
      subject: 'New Lead Assigned',
      details: `Lead "${newLead.company_name}" has been assigned to you.`,
      lead_id: newLead.id,
      owner_user_id: ownerUserId,
      created_by: user.id,
      due_at: new Date().toISOString()
    })
  }

  revalidatePath(`/crm/${workspaceId}`)
  revalidatePath(`/crm/${workspaceId}/leads`)
  revalidatePath(`/crm/${workspaceId}/performance`)
}

const VALID_BULK_LEAD_STATUSES = ['NEW', 'CONTACTED', 'RNR', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST']
const STATUS_ALIASES: Record<string, string> = {
  'NEW LEAD': 'NEW',
  'NOT RESPONDING': 'RNR',
  'RING NO RESPONSE': 'RNR',
  OPEN: 'NEW',
  'IN PROGRESS': 'CONTACTED',
  'CLOSED WON': 'WON',
  'CLOSED LOST': 'LOST',
}

export type BulkImportLeadsResult =
  | { ok: true; importedCount: number; unmatchedAssignees: Array<{ name: string; count: number }> }
  | { ok: false; error: string }

export async function bulkImportLeads(
  workspaceId: string,
  rows: BulkLeadRow[],
  options?: { defaultCampaignId?: string }
): Promise<BulkImportLeadsResult> {
  try {
    const supabase = createClient(await cookies())
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return { ok: false, error: 'Your session expired. Please sign in again.' }
    }

    const access = await getCrmAccess(user.id, workspaceId)
    if (!access.canAccessCrm || !access.crmWorkspaceId) {
      return { ok: false, error: 'You do not have access to this CRM workspace.' }
    }
    if (!isManager(access)) {
      return { ok: false, error: 'Only workspace admins and managers can bulk upload leads.' }
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      return { ok: false, error: 'Upload at least one lead row.' }
    }
    if (rows.length > 500) {
      return { ok: false, error: 'Please upload up to 500 leads per batch.' }
    }

    const admin = createAdminClient()
    const [{ data: members, error: membersError }, { data: campaigns, error: campaignsError }] = await Promise.all([
      admin.from('crm_users').select('user_id, name, email').eq('crm_workspace_id', access.crmWorkspaceId).eq('status', 'ACTIVE'),
      admin.from('crm_campaigns').select('id, name').eq('crm_workspace_id', access.crmWorkspaceId),
    ])
    if (membersError) return { ok: false, error: membersError.message }
    if (campaignsError) return { ok: false, error: campaignsError.message }

    const activeMembers = (members ?? []).filter((member) => Boolean(member.user_id))
    const normalizeAssignee = (value: string) => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
    const memberById = new Map(activeMembers.map((member) => [String(member.user_id).toLowerCase(), member]))
    const memberByEmail = new Map(activeMembers.filter((m) => m.email).map((m) => [normalizeAssignee(String(m.email)), m.user_id as string]))
    const memberIdsByName = new Map<string, Set<string>>()
    for (const member of activeMembers) {
      const normalizedName = normalizeAssignee(String(member.name ?? ''))
      if (!normalizedName) continue
      const ids = memberIdsByName.get(normalizedName) ?? new Set<string>()
      ids.add(member.user_id as string)
      memberIdsByName.set(normalizedName, ids)
    }

    const campaignById = new Map((campaigns ?? []).map((campaign) => [campaign.id, campaign.id]))
    const campaignByName = new Map((campaigns ?? []).filter((c) => c.name).map((c) => [String(c.name).trim().toLowerCase(), c.id]))

    const requestedDefaultCampaign = String(options?.defaultCampaignId ?? '').trim()
    let defaultCampaignId: string | null = null
    if (requestedDefaultCampaign) {
      const matchedCampaign = campaignById.get(requestedDefaultCampaign)
      if (!matchedCampaign) {
        return { ok: false, error: 'Choose a valid default campaign in this workspace.' }
      }
      defaultCampaignId = matchedCampaign
    }

    const userFullName = normalizeAssignee(String((user.user_metadata as Record<string, unknown> | undefined)?.full_name ?? ''))
    const userEmailLower = normalizeAssignee(user.email ?? '')

    const rowErrors: string[] = []
    const unmatchedAssignees = new Map<string, { name: string; count: number }>()
    const prepared = rows.map((row, index) => {
      const rowLabel = `Row ${row.rowNumber || index + 2}`
      const companyName = String(row.company_name ?? '').trim()
      const contactName = String(row.contact_name ?? '').trim()
      const rawEmail = String(row.email ?? '').trim()
      const email = /^(?:-|n\/?a|none|null)$/i.test(rawEmail) ? '' : rawEmail
      const phone = String(row.phone ?? '').trim()
      const cityLocation = String(row.city_location ?? '').trim()
      const investmentBudget = String(row.investment_budget ?? '').trim()
      const ownsProperty = String(row.owns_property ?? '').trim()
      const source = String(row.source ?? '').trim() || 'Website'
      const rawStatus = String(row.status ?? '').trim().toUpperCase().replace(/\s+/g, ' ')
      const mappedStatus = STATUS_ALIASES[rawStatus] ?? rawStatus
      const status = mappedStatus || 'NEW'
      const rawCampaign = String(row.campaign ?? '').trim()
      const rawAssignee = String(row.assigned_to ?? '').trim()
      const rawFollowUp = String(row.next_follow_up ?? '').trim()
      const notes = String(row.notes ?? '').trim()

      if (!companyName) rowErrors.push(`${rowLabel}: Company / School Name is required.`)
      if (!contactName) rowErrors.push(`${rowLabel}: Contact Person is required.`)
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        rowErrors.push(`${rowLabel}: "${email}" is not a valid email address.`)
      }
      if (!VALID_BULK_LEAD_STATUSES.includes(status)) {
        rowErrors.push(`${rowLabel}: Status "${rawStatus}" must be one of ${VALID_BULK_LEAD_STATUSES.join(', ')}.`)
      }

      let nextFollowUp: string | null = null
      if (rawFollowUp) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(rawFollowUp) || Number.isNaN(new Date(`${rawFollowUp}T00:00:00Z`).getTime())) {
          rowErrors.push(`${rowLabel}: Next Follow-up "${rawFollowUp}" must be a valid YYYY-MM-DD date.`)
        } else {
          nextFollowUp = rawFollowUp
        }
      }

      let campaignId = defaultCampaignId
      if (rawCampaign) {
        const matchedCampaign = campaignById.get(rawCampaign) ?? campaignByName.get(rawCampaign.toLowerCase())
        if (!matchedCampaign) {
          rowErrors.push(`${rowLabel}: Campaign "${rawCampaign}" was not found in this workspace.`)
        } else {
          campaignId = matchedCampaign
        }
      }

      let ownerUserId: string | null = null
      if (rawAssignee) {
        const normalizedAssignee = normalizeAssignee(rawAssignee)
        const isSelf = normalizedAssignee === 'me' || normalizedAssignee === 'self' || (userEmailLower && normalizedAssignee === userEmailLower) || (userFullName && normalizedAssignee === userFullName)
        const matchingNames = memberIdsByName.get(normalizedAssignee)
        const matchedOwner =
          (isSelf ? user.id : undefined) ??
          memberById.get(normalizedAssignee)?.user_id ??
          memberByEmail.get(normalizedAssignee) ??
          (matchingNames?.size === 1 ? [...matchingNames][0] : undefined)
        if (matchedOwner) {
          ownerUserId = matchedOwner
        } else {
          const existing = unmatchedAssignees.get(normalizedAssignee)
          if (existing) existing.count += 1
          else unmatchedAssignees.set(normalizedAssignee, { name: rawAssignee, count: 1 })
        }
      }

      return {
        crm_workspace_id: access.crmWorkspaceId,
        company_name: companyName,
        contact_name: contactName,
        email: email || null,
        phone: phone || null,
        city_location: cityLocation || null,
        investment_budget: investmentBudget || null,
        owns_property: ownsProperty || null,
        source,
        status,
        campaign_id: campaignId,
        owner_user_id: ownerUserId,
        next_follow_up: nextFollowUp,
        notes: notes || null,
        created_by: user.id,
        created_by_email: user.email ?? null,
      }
    })

    if (rowErrors.length > 0) {
      const previewErrors = rowErrors.slice(0, 10).join('\n')
      const suffix = rowErrors.length > 10 ? `\nAnd ${rowErrors.length - 10} more issue(s).` : ''
      return { ok: false, error: `${previewErrors}${suffix}` }
    }

    const created: Array<{ id: string; company_name: string; owner_user_id: string | null; status: string }> = []
    const CHUNK_SIZE = 100
    for (let i = 0; i < prepared.length; i += CHUNK_SIZE) {
      const chunk = prepared.slice(i, i + CHUNK_SIZE)
      let { data: insertedChunk, error: insertError } = await supabase
        .from('crm_leads')
        .insert(chunk)
        .select('id, company_name, owner_user_id, status')

      if (insertError && /row-level security/i.test(insertError.message)) {
        const fallback = await admin
          .from('crm_leads')
          .insert(chunk)
          .select('id, company_name, owner_user_id, status')
        insertedChunk = fallback.data
        insertError = fallback.error
      }

      if (insertError) {
        console.error('[bulkImportLeads] Supabase insert error:', insertError)
        return { ok: false, error: `Could not save leads: ${insertError.message}` }
      }
      if (insertedChunk?.length) created.push(...insertedChunk)
    }

    if (created.length > 0) {
      const workspaceIdValue = access.crmWorkspaceId
      const performanceEvents = created.flatMap((lead) => {
        const events: Array<{
          crm_workspace_id: string
          lead_id: string
          actor_user_id: string
          event_type: 'ASSIGNED' | 'CLOSED'
          assigned_to_user_id: string | null
          status: string | null
        }> = []
        if (lead.owner_user_id) events.push({
          crm_workspace_id: workspaceIdValue,
          lead_id: lead.id,
          actor_user_id: user.id,
          event_type: 'ASSIGNED',
          assigned_to_user_id: lead.owner_user_id,
          status: null,
        })
        if (lead.status === 'WON') {
          events.push({
            crm_workspace_id: workspaceIdValue,
            lead_id: lead.id,
            actor_user_id: user.id,
            event_type: 'CLOSED',
            assigned_to_user_id: lead.owner_user_id,
            status: 'WON',
          })
        }
        return events
      })
      if (performanceEvents.length > 0) {
        const { error: perfError } = await admin.from('crm_lead_performance_events').insert(performanceEvents)
        if (perfError) console.error('Could not record bulk CRM lead performance events:', perfError.message)
      }

      // Notify teammates who received assigned leads in this upload
      const countsByAssignee = new Map<string, { count: number; firstLeadId: string }>()
      for (const lead of created) {
        if (!lead.owner_user_id || lead.owner_user_id === user.id) continue
        const existing = countsByAssignee.get(lead.owner_user_id)
        if (existing) existing.count += 1
        else countsByAssignee.set(lead.owner_user_id, { count: 1, firstLeadId: lead.id })
      }
      if (countsByAssignee.size > 0) {
        const notifications = [...countsByAssignee.entries()].map(([assigneeId, info]) => ({
          crm_workspace_id: access.crmWorkspaceId,
          kind: 'TASK',
          subject: `${info.count} New Lead${info.count === 1 ? '' : 's'} Assigned`,
          details: `${info.count} lead${info.count === 1 ? ' was' : 's were'} assigned to you via bulk Excel upload.`,
          lead_id: info.firstLeadId,
          owner_user_id: assigneeId,
          created_by: user.id,
          due_at: new Date().toISOString(),
        }))
        const { error: activityError } = await admin.from('crm_activities').insert(notifications)
        if (activityError) console.error('Could not notify assignees for bulk upload:', activityError.message)
      }
    }

    revalidatePath(`/crm/${workspaceId}`)
    revalidatePath(`/crm/${workspaceId}/leads`)
    revalidatePath(`/crm/${workspaceId}/performance`)
    return { ok: true, importedCount: created.length, unmatchedAssignees: [...unmatchedAssignees.values()] }
  } catch (err) {
    console.error('[bulkImportLeads] Unexpected error:', err)
    const message = err instanceof Error ? err.message : 'Unexpected server error while importing leads.'
    return { ok: false, error: message }
  }
}

// ─── Simple update lead status ───────────────────────────────────────────────
export async function updateLeadStatus(workspaceId: string, leadId: string, status: string) {
  if (!VALID_BULK_LEAD_STATUSES.includes(status)) throw new Error('Invalid lead status.')

  const { user, access, supabase, lead } = await requireLead(workspaceId, leadId)

  const { error } = await supabase.from('crm_leads')
    .update({ status, updated_by: user.id })
    .eq('crm_workspace_id', access.crmWorkspaceId)
    .eq('id', leadId)

  if (error) {
    if (status === 'RNR' && (error.code === '23514' || error.message.includes('crm_leads_status_check'))) {
      throw new Error('The CRM database does not allow RNR yet. Run schema_crm_rnr_status.sql in Supabase, then retry.')
    }
    throw new Error(error.message)
  }
  if (status !== lead.status && ['WON', 'CONVERTED'].includes(status)) {
    await recordCrmLeadPerformanceEvent(createAdminClient(), {
      workspaceId: access.crmWorkspaceId,
      leadId,
      actorUserId: user.id,
      eventType: 'CLOSED',
      assignedToUserId: lead.owner_user_id ?? user.id,
      status,
    })
  }
  revalidatePath(`/crm/${workspaceId}`)
  revalidatePath(`/crm/${workspaceId}/leads`)
  revalidatePath(`/crm/${workspaceId}/performance`)
}

export async function bulkUpdateLeadStatus(workspaceId: string, leadIds: string[], status: string) {
  if (!VALID_BULK_LEAD_STATUSES.includes(status)) throw new Error('Invalid lead status.')
  const uniqueLeadIds = [...new Set((leadIds ?? []).filter((id) => typeof id === 'string' && id.trim()))]
  if (!uniqueLeadIds.length) throw new Error('Select at least one lead.')
  if (uniqueLeadIds.length > 500) throw new Error('Change the status of up to 500 leads at a time.')

  const supabase = createClient(await cookies())
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const access = await getCrmAccess(user.id, workspaceId)
  if (!access.canAccessCrm || !isManager(access)) throw new Error('Only admins and sales managers can change multiple lead statuses.')
  const admin = createAdminClient()

  const { data: requestedLeads, error: leadsError } = await admin
    .from('crm_leads')
    .select('id, status, owner_user_id')
    .eq('crm_workspace_id', access.crmWorkspaceId)
    .in('id', uniqueLeadIds)
  if (leadsError) throw new Error(leadsError.message)
  if ((requestedLeads ?? []).length !== uniqueLeadIds.length) throw new Error('Some selected leads are no longer available. Refresh and try again.')
  if ((requestedLeads ?? []).some((lead: any) => lead.status === 'DELETED')) throw new Error('Archived leads cannot be changed through bulk actions.')

  const changedLeads = (requestedLeads ?? []).filter((lead: any) => lead.status !== status)
  if (!changedLeads.length) return { updatedCount: 0 }
  const changedIds = changedLeads.map((lead: any) => lead.id)
  const { data: updatedRows, error: updateError } = await supabase
    .from('crm_leads')
    .update({ status, updated_by: user.id, updated_by_email: user.email ?? null })
    .eq('crm_workspace_id', access.crmWorkspaceId)
    .in('id', changedIds)
    .select('id')

  if (updateError) {
    if (status === 'RNR' && (updateError.code === '23514' || updateError.message.includes('crm_leads_status_check'))) {
      throw new Error('The CRM database does not allow RNR yet. Run schema_crm_rnr_status.sql in Supabase, then retry.')
    }
    throw new Error(updateError.message)
  }
  if ((updatedRows ?? []).length !== changedIds.length) throw new Error('Some leads could not be updated. Refresh the list and try again.')

  if (['WON', 'CONVERTED'].includes(status)) {
    const closeEvents = changedLeads.map((lead: any) => ({
      crm_workspace_id: access.crmWorkspaceId,
      lead_id: lead.id,
      actor_user_id: user.id,
      event_type: 'CLOSED',
      assigned_to_user_id: lead.owner_user_id ?? user.id,
      status,
    }))
    if (closeEvents.length) {
      const { error: eventError } = await admin.from('crm_lead_performance_events').insert(closeEvents)
      if (eventError) console.error('Could not record bulk lead status performance events:', eventError.message)
    }
  }

  revalidatePath(`/crm/${workspaceId}`)
  revalidatePath(`/crm/${workspaceId}/leads`)
  revalidatePath(`/crm/${workspaceId}/performance`)
  return { updatedCount: changedLeads.length }
}

// ─── Assign lead to user ──────────────────────────────────────────────────
export async function assignLead(workspaceId: string, leadId: string, ownerUserId: string) {
  const { user, access, supabase, admin, lead } = await requireLead(workspaceId, leadId)
  if (!isManager(access)) throw new Error('Only managers can assign leads.')
  if (ownerUserId) {
    const { data: assignee } = await admin.from('crm_users').select('id').eq('crm_workspace_id', access.crmWorkspaceId).eq('user_id', ownerUserId).eq('status', 'ACTIVE').maybeSingle()
    if (ownerUserId !== user.id && !assignee) throw new Error('Choose an active teammate in this workspace.')
  }

  const { error } = await supabase.from('crm_leads')
    .update({ owner_user_id: ownerUserId, updated_by: user.id })
    .eq('crm_workspace_id', access.crmWorkspaceId)
    .eq('id', leadId)

  if (error) throw new Error(error.message)

  if (ownerUserId && ownerUserId !== lead.owner_user_id) {
    await recordCrmLeadPerformanceEvent(admin, {
      workspaceId: access.crmWorkspaceId,
      leadId,
      actorUserId: user.id,
      eventType: 'ASSIGNED',
      assignedToUserId: ownerUserId,
    })
  }

  // Notify the newly assigned user if it's changing hands
  if (ownerUserId !== lead.owner_user_id) {
    await supabase.from('crm_activities').insert({
      crm_workspace_id: access.crmWorkspaceId,
      kind: 'TASK',
      subject: 'Lead Reassigned To You',
      details: `Lead "${lead.company_name}" has been reassigned to you.`,
      lead_id: leadId,
      owner_user_id: ownerUserId,
      created_by: user.id,
      due_at: new Date().toISOString()
    })
  }

  revalidatePath(`/crm/${workspaceId}/leads`)
  revalidatePath(`/crm/${workspaceId}/performance`)
}

export async function bulkAssignLeads(workspaceId: string, leadIds: string[], ownerUserId: string) {
  const uniqueLeadIds = [...new Set((leadIds ?? []).filter((id) => typeof id === 'string' && id.trim()))]
  if (!uniqueLeadIds.length) throw new Error('Select at least one lead.')
  if (uniqueLeadIds.length > 500) throw new Error('Assign up to 500 leads at a time.')
  const targetUserId = String(ownerUserId ?? '').trim()
  if (!targetUserId) throw new Error('Choose an active teammate.')

  const supabase = createClient(await cookies())
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const access = await getCrmAccess(user.id, workspaceId)
  if (!access.canAccessCrm || !isManager(access)) throw new Error('Only admins and sales managers can assign leads.')
  const admin = createAdminClient()

  if (targetUserId !== user.id) {
    const { data: assignee, error: assigneeError } = await admin
      .from('crm_users')
      .select('id')
      .eq('crm_workspace_id', access.crmWorkspaceId)
      .eq('user_id', targetUserId)
      .eq('status', 'ACTIVE')
      .maybeSingle()
    if (assigneeError) throw new Error(assigneeError.message)
    if (!assignee) throw new Error('Choose an active teammate in this workspace.')
  }

  const { data: requestedLeads, error: leadsError } = await admin
    .from('crm_leads')
    .select('id, company_name, owner_user_id')
    .eq('crm_workspace_id', access.crmWorkspaceId)
    .in('id', uniqueLeadIds)
  if (leadsError) throw new Error(leadsError.message)
  if ((requestedLeads ?? []).length !== uniqueLeadIds.length) throw new Error('Some selected leads are no longer available. Refresh and try again.')

  const changedLeads = (requestedLeads ?? []).filter((lead: any) => lead.owner_user_id !== targetUserId)
  if (!changedLeads.length) return { updatedCount: 0 }
  const firstChangedLead = changedLeads[0]
  if (!firstChangedLead) return { updatedCount: 0 }
  const changedIds = changedLeads.map((lead: any) => lead.id)
  const { data: updatedRows, error: updateError } = await supabase
    .from('crm_leads')
    .update({ owner_user_id: targetUserId, updated_by: user.id, updated_by_email: user.email ?? null })
    .eq('crm_workspace_id', access.crmWorkspaceId)
    .in('id', changedIds)
    .select('id')
  if (updateError) throw new Error(updateError.message)
  if ((updatedRows ?? []).length !== changedIds.length) throw new Error('Some leads could not be reassigned. Refresh the list and try again.')

  const { error: eventError } = await admin.from('crm_lead_performance_events').insert(
    changedLeads.map((lead: any) => ({
      crm_workspace_id: access.crmWorkspaceId,
      lead_id: lead.id,
      actor_user_id: user.id,
      event_type: 'ASSIGNED',
      assigned_to_user_id: targetUserId,
    })),
  )
  if (eventError) console.error('Could not record bulk lead assignment events:', eventError.message)

  if (targetUserId !== user.id) {
    await supabase.from('crm_activities').insert({
      crm_workspace_id: access.crmWorkspaceId,
      kind: 'TASK',
      subject: `${changedLeads.length} leads assigned to you`,
      details: `${changedLeads.length} lead${changedLeads.length === 1 ? ' was' : 's were'} assigned to you by ${user.user_metadata?.full_name ?? user.email ?? 'a manager'}.`,
      lead_id: firstChangedLead.id,
      owner_user_id: targetUserId,
      created_by: user.id,
      due_at: new Date().toISOString(),
    })
  }

  revalidatePath(`/crm/${workspaceId}`)
  revalidatePath(`/crm/${workspaceId}/leads`)
  revalidatePath(`/crm/${workspaceId}/performance`)
  return { updatedCount: changedLeads.length }
}

export async function bulkArchiveLeads(workspaceId: string, leadIds: string[]) {
  const uniqueLeadIds = [...new Set((leadIds ?? []).filter((id) => typeof id === 'string' && id.trim()))]
  if (!uniqueLeadIds.length) throw new Error('Select at least one lead.')
  if (uniqueLeadIds.length > 500) throw new Error('Archive up to 500 leads at a time.')

  const supabase = createClient(await cookies())
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const access = await getCrmAccess(user.id, workspaceId)
  if (!access.canAccessCrm || !isManager(access)) throw new Error('Only admins and sales managers can archive leads in bulk.')

  const admin = createAdminClient()
  const { data: requestedLeads, error: leadsError } = await admin
    .from('crm_leads')
    .select('id, status')
    .eq('crm_workspace_id', access.crmWorkspaceId)
    .in('id', uniqueLeadIds)
  if (leadsError) throw new Error(leadsError.message)
  if ((requestedLeads ?? []).length !== uniqueLeadIds.length) throw new Error('Some selected leads are no longer available. Refresh and try again.')

  const activeLeadIds = (requestedLeads ?? []).filter((lead: any) => lead.status !== 'DELETED').map((lead: any) => lead.id)
  if (!activeLeadIds.length) {
    revalidatePath(`/crm/${workspaceId}/leads`)
    return { updatedCount: 0 }
  }

  const { data: updatedRows, error: updateError } = await supabase
    .from('crm_leads')
    .update({ status: 'DELETED', updated_by: user.id, updated_by_email: user.email ?? null })
    .eq('crm_workspace_id', access.crmWorkspaceId)
    .in('id', activeLeadIds)
    .select('id')
  if (updateError) {
    if (updateError.code === '23514' || updateError.message.includes('crm_leads_status_check')) {
      throw new Error('The CRM database does not allow archived leads yet. Run schema_crm_bulk_archive.sql in Supabase, then retry.')
    }
    throw new Error(updateError.message)
  }
  if ((updatedRows ?? []).length !== activeLeadIds.length) throw new Error('Some leads could not be archived. Refresh the list and try again.')

  revalidatePath(`/crm/${workspaceId}`)
  revalidatePath(`/crm/${workspaceId}/leads`)
  revalidatePath(`/crm/${workspaceId}/performance`)
  return { updatedCount: activeLeadIds.length }
}

// ─── Soft delete lead ───────────────────────────────────────────────────────
export async function deleteLead(workspaceId: string, leadId: string) {
  const { user, access, supabase } = await requireLead(workspaceId, leadId)

  const { error } = await supabase.from('crm_leads')
    .update({ status: 'DELETED', updated_by: user.id })
    .eq('crm_workspace_id', access.crmWorkspaceId)
    .eq('id', leadId)

  if (error) {
    if (error.code === '23514' || error.message.includes('crm_leads_status_check')) {
      throw new Error('The CRM database does not allow archived leads yet. Run schema_crm_bulk_archive.sql in Supabase, then retry.')
    }
    throw new Error(error.message)
  }
  revalidatePath(`/crm/${workspaceId}/leads`)
}

// ─── Add lead remark / note ──────────────────────────────────────────────────
export async function addLeadRemark(workspaceId: string, leadId: string, remark: string) {
  const { user, access, supabase } = await requireLead(workspaceId, leadId)

  const cleanRemark = String(remark ?? '').trim()
  if (!cleanRemark) throw new Error('Remark cannot be empty.')

  const admin = createAdminClient()

  // 1. Insert timestamped note
  const { error: noteError } = await supabase.from('crm_notes').insert({
    crm_workspace_id: access.crmWorkspaceId,
    parent_type: 'LEAD',
    parent_id: leadId,
    body: cleanRemark,
    created_by: user.id,
    created_by_email: user.email ?? null,
  })

  if (noteError) throw new Error(noteError.message)

  // 2. Also keep the latest remark on the lead record and update timestamp
  await supabase.from('crm_leads')
    .update({
      notes: cleanRemark,
      updated_by: user.id,
      updated_by_email: user.email ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq('crm_workspace_id', access.crmWorkspaceId)
    .eq('id', leadId)

  revalidatePath(`/crm/${workspaceId}/leads`)
  revalidatePath(`/crm/${workspaceId}`)
}

export async function createLeadReminder(workspaceId: string, leadId: string, formData: FormData) {
  const { user, access, admin, lead } = await requireLead(workspaceId, leadId)
  const subject = String(formData.get('subject') ?? '').trim()
  const details = String(formData.get('details') ?? '').trim()
  const localDateTime = String(formData.get('due_at') ?? '').trim()
  const dueAt = new Date(localDateTime)

  if (!subject || subject.length > 120) throw new Error('Enter a reminder name under 120 characters.')
  if (!localDateTime || Number.isNaN(dueAt.getTime())) throw new Error('Choose a valid date and time for this reminder.')
  if (details.length > 2000) throw new Error('Keep reminder notes under 2,000 characters.')

  const dueIso = dueAt.toISOString()
  const { error } = await admin.from('crm_activities').insert({
    crm_workspace_id: access.crmWorkspaceId,
    kind: 'TASK',
    subject,
    details: details || `Reminder for ${lead.company_name}`,
    due_at: dueIso,
    reminder_at: dueIso,
    lead_id: lead.id,
    owner_user_id: lead.owner_user_id ?? user.id,
    created_by: user.id,
  })
  if (error) throw new Error(error.message)

  revalidatePath(`/crm/${workspaceId}`)
  revalidatePath(`/crm/${workspaceId}/activities`)
  revalidatePath(`/crm/${workspaceId}/leads`)
}

