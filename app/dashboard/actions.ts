'use server'

import { createClient } from '@/utils/supabase/server'
import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { getCrmAccess } from '@/utils/crm-access'
import { createAdminClient } from '@/utils/supabase/admin'
import { FRANCHISE_KIT_COSTS, FRANCHISE_MODELS, FRANCHISE_PAYMENT_MODES, FRANCHISE_STATUSES, INDIAN_STATES_AND_TERRITORIES } from '@/utils/franchise-options'

function getOptionalFranchiseDetails(formData: FormData) {
  const textFields = [
    'franchise_month', 'model', 'status', 'closure_by', 'city', 'state', 'authorization_code', 'gst_number',
    'client_name', 'client_number', 'confirmation', 'transaction_details', 'manager_name',
  ] as const
  const dateFields = ['payment_date', 'transaction_date'] as const
  const amountFields = [
    'franchise_fee', 'gst', 'total_franchise_fee', 'amount_received', 'incentive_amount', 'manager_amount',
    ...FRANCHISE_KIT_COSTS.map((field) => field.name),
  ] as const

  const details: Record<string, any> = {}
  for (const field of textFields) {
    if (!formData.has(field)) continue
    const value = String(formData.get(field) ?? '').trim()
    details[field] = value || null
  }
  for (const field of dateFields) {
    if (!formData.has(field)) continue
    const value = String(formData.get(field) ?? '').trim()
    details[field] = value || null
  }
  for (const field of amountFields) {
    if (!formData.has(field)) continue
    const raw = String(formData.get(field) ?? '').trim()
    if (!raw) {
      details[field] = null
      continue
    }
    const value = Number(raw)
    if (!Number.isFinite(value) || value < 0) throw new Error(`${field.replaceAll('_', ' ')} must be a valid non-negative amount.`)
    details[field] = value
  }

  if (formData.has('franchise_year')) {
    const rawYear = String(formData.get('franchise_year') ?? '').trim()
    if (!rawYear) {
      details.franchise_year = null
    } else {
      const year = Number(rawYear)
      if (!Number.isInteger(year) || year < 1900 || year > 9999) throw new Error('Year must be between 1900 and 9999.')
      details.franchise_year = year
    }
  }

  if (formData.has('status')) {
    const status = String(formData.get('status') ?? '').trim() || 'WORK_IN_PROGRESS'
    if (!FRANCHISE_STATUSES.some((option) => option.value === status)) throw new Error('Choose a valid franchise status.')
    details.status = status
  }

  if (formData.has('partner_name_0')) {
    const partners: Array<{ name: string; number: string | null; email: string | null }> = []
    for (let index = 0; index < 5; index += 1) {
      const name = String(formData.get(`partner_name_${index}`) ?? '').trim()
      const number = String(formData.get(`partner_number_${index}`) ?? '').trim()
      const email = String(formData.get(`partner_email_${index}`) ?? '').trim()
      if (!name && !number && !email) continue
      if (!name) throw new Error(`Enter a name for partner ${index + 1}.`)
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error(`Enter a valid email for partner ${index + 1}.`)
      partners.push({ name, number: number || null, email: email || null })
    }
    details.franchise_partners = partners
  }
  return details
}

function franchiseSetupSchemaError(error: { code?: string; message: string }) {
  return error.code === '42703' || error.code === 'PGRST204' || (error.code === '23514' && error.message.includes('organizations_status_check'))
    ? new Error('Franchise setup fields are not installed yet. Run schema_franchise_onboarding.sql in Supabase, then retry.')
    : new Error(error.message)
}

export async function getOrganizations() {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)

  const { data: orgs, error } = await supabase
    .from('organizations')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching organizations:', error)
    return []
  }

  return orgs
}

export async function getOrganizationById(orgId: string) {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)

  const { data: org, error } = await supabase
    .from('organizations')
    .select('*')
    .eq('id', orgId)
    .single()

  if (error) {
    console.error('Error fetching organization:', error)
    return null
  }

  return org
}

export async function createOrganization(formData: FormData) {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')
  const crmAccess = await getCrmAccess(user.id)
  if (crmAccess.isCrmMember) throw new Error('CRM team accounts cannot create school franchises.')

  const name = String(formData.get('name') ?? '').trim()
  if (!name) throw new Error('Enter a franchise name.')
  const franchise_brand = formData.get('franchise_brand') as string
  const affiliation = formData.get('affiliation') as string
  const session_start_date = formData.get('session_start_date') as string
  const session_end_date = formData.get('session_end_date') as string
  const course_type = formData.get('course_type') as string
  const email = String(formData.get('email') ?? '').trim() || null
  const phone = String(formData.get('phone') ?? '').trim() || null
  const address = String(formData.get('address') ?? '').trim() || null
  const details = getOptionalFranchiseDetails(formData)
  const model = String(formData.get('model') ?? '').trim()
  if (!FRANCHISE_MODELS.includes(model as typeof FRANCHISE_MODELS[number])) throw new Error('Choose a valid franchise model.')
  const state = String(formData.get('state') ?? '').trim()
  if (state && !INDIAN_STATES_AND_TERRITORIES.includes(state as typeof INDIAN_STATES_AND_TERRITORIES[number])) throw new Error('Choose a valid state or union territory.')
  if (!Array.isArray(details.franchise_partners) || details.franchise_partners.length === 0) throw new Error('Add at least one franchise partner.')

  const logoFile = formData.get('logo_file') as File | null
  let logo_url = null

  if (logoFile && logoFile.size > 0) {
    const ext = logoFile.name.split('.').pop()
    const fileName = `new-${Date.now()}.${ext}`
    const uniqueId = crypto.randomUUID()
    const finalFileName = `${uniqueId}.${ext}`
    
    const adminSupabase = createAdminClient()
    const { data: uploadData, error: uploadError } = await adminSupabase.storage
      .from('franchise_logos')
      .upload(finalFileName, logoFile, { upsert: true })
      
    if (uploadError) {
      console.error('Error uploading logo:', uploadError)
      throw new Error('Failed to upload logo image. Make sure the bucket "franchise_logos" exists and is public.')
    }
    
    const { data: publicUrlData } = adminSupabase.storage
      .from('franchise_logos')
      .getPublicUrl(finalFileName)
      
    logo_url = publicUrlData.publicUrl
  }

  const { data, error } = await supabase
    .from('organizations')
    .insert([
      {
        owner_id: user.id,
        name,
        franchise_brand,
        affiliation,
        session_start_date,
        session_end_date,
        course_type,
        email,
        phone,
        address,
        ...details,
        ...(logo_url !== null ? { logo_url } : {})
      }
    ])
    .select()

  if (error) {
    console.error('Error creating organization:', error)
    throw franchiseSetupSchemaError(error)
  }

  revalidatePath('/dashboard')
  return data[0]
}

export async function updateOrganization(orgId: string, formData: FormData) {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const name = String(formData.get('name') ?? '').trim()
  if (!name) throw new Error('Enter a franchise name.')
  const franchise_brand = formData.get('franchise_brand') as string
  const affiliation = formData.get('affiliation') as string
  const session_start_date = formData.get('session_start_date') as string
  const session_end_date = formData.get('session_end_date') as string
  const course_type = formData.get('course_type') as string
  const email = String(formData.get('email') ?? '').trim() || null
  const phone = String(formData.get('phone') ?? '').trim() || null
  const address = String(formData.get('address') ?? '').trim() || null
  
  const logoFile = formData.get('logo_file') as File | null
  let logo_url = formData.get('logo_url') as string | null

  if (logoFile && logoFile.size > 0) {
    const ext = logoFile.name.split('.').pop()
    const fileName = `${orgId}-${Date.now()}.${ext}`
    const adminSupabase = createAdminClient()
    const { data: uploadData, error: uploadError } = await adminSupabase.storage
      .from('franchise_logos')
      .upload(fileName, logoFile, { upsert: true })
      
    if (uploadError) {
      console.error('Error uploading logo:', uploadError)
      throw new Error('Failed to upload logo image. Make sure the bucket "franchise_logos" exists and is public.')
    }
    
    const { data: publicUrlData } = adminSupabase.storage
      .from('franchise_logos')
      .getPublicUrl(fileName)
      
    logo_url = publicUrlData.publicUrl
  }

  const { data, error } = await supabase
    .from('organizations')
    .update({
      name,
      franchise_brand,
      affiliation,
      session_start_date,
      session_end_date,
      course_type,
      email,
      phone,
      address,
      ...getOptionalFranchiseDetails(formData),
      ...(logo_url !== null ? { logo_url } : {})
    })
    .eq('id', orgId)
    .eq('owner_id', user.id) // security check
    .select()

  if (error) {
    console.error('Error updating organization:', error)
    throw franchiseSetupSchemaError(error)
  }

  revalidatePath('/dashboard')
  return data[0]
}

export async function deleteOrganization(orgId: string) {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { error } = await supabase
    .from('organizations')
    .delete()
    .eq('id', orgId)
    .eq('owner_id', user.id) // Ensure only owner can delete

  if (error) {
    console.error('Error deleting organization:', error)
    throw new Error(error.message)
  }

  revalidatePath('/dashboard')
}

async function requireFranchiseOwner(orgId: string) {
  const supabase = createClient(await cookies())
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated.')

  const { data: organization, error } = await supabase
    .from('organizations')
    .select('id')
    .eq('id', orgId)
    .eq('owner_id', user.id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!organization) throw new Error('Only the franchise owner can manage franchise fee payments.')
  return { supabase, user }
}

function franchisePaymentsSchemaError(error: { code?: string; message: string }) {
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST204'
    ? new Error('Franchise fee payments are not set up yet. Run schema_franchise_onboarding.sql in Supabase, then retry.')
    : new Error(error.message)
}

export async function getFranchiseFeePayments(orgId: string) {
  const { supabase } = await requireFranchiseOwner(orgId)
  const { data, error } = await supabase
    .from('franchise_fee_payments')
    .select('id, payment_date, amount, payment_mode, transaction_id, bank_account, created_at')
    .eq('org_id', orgId)
    .order('payment_date', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw franchisePaymentsSchemaError(error)
  return data ?? []
}

export async function addFranchiseFeePayment(orgId: string, formData: FormData) {
  const { supabase, user } = await requireFranchiseOwner(orgId)
  const paymentDate = String(formData.get('payment_date') ?? '').trim()
  const amount = Number(String(formData.get('amount') ?? '').trim())
  const paymentMode = String(formData.get('payment_mode') ?? '').trim()
  const transactionId = String(formData.get('transaction_id') ?? '').trim()
  const bankAccount = String(formData.get('bank_account') ?? '').trim()

  const paymentDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(paymentDate)
  if (!paymentDateMatch) throw new Error('Choose a valid payment date.')
  const paymentDateValue = new Date(Number(paymentDateMatch[1]), Number(paymentDateMatch[2]) - 1, Number(paymentDateMatch[3]))
  if (paymentDateValue.getFullYear() !== Number(paymentDateMatch[1]) || paymentDateValue.getMonth() + 1 !== Number(paymentDateMatch[2]) || paymentDateValue.getDate() !== Number(paymentDateMatch[3])) throw new Error('Choose a valid payment date.')
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Enter a payment amount greater than zero.')
  if (!FRANCHISE_PAYMENT_MODES.some((option) => option.value === paymentMode)) throw new Error('Choose a payment mode.')
  if (transactionId.length > 120) throw new Error('Transaction ID must be 120 characters or fewer.')
  if (bankAccount.length > 160) throw new Error('Bank account must be 160 characters or fewer.')

  const { data, error } = await supabase
    .from('franchise_fee_payments')
    .insert({
      org_id: orgId,
      payment_date: paymentDate,
      amount,
      payment_mode: paymentMode,
      transaction_id: transactionId || null,
      bank_account: bankAccount || null,
      created_by: user.id,
    })
    .select('id, payment_date, amount, payment_mode, transaction_id, bank_account, created_at')
    .single()
  if (error) throw franchisePaymentsSchemaError(error)

  revalidatePath('/dashboard')
  return data
}

export async function deleteFranchiseFeePayment(orgId: string, paymentId: string) {
  const { supabase } = await requireFranchiseOwner(orgId)
  const { data, error } = await supabase
    .from('franchise_fee_payments')
    .delete()
    .eq('org_id', orgId)
    .eq('id', paymentId)
    .select('id')
    .maybeSingle()
  if (error) throw franchisePaymentsSchemaError(error)
  if (!data) throw new Error('Payment record was not found.')
  revalidatePath('/dashboard')
}
