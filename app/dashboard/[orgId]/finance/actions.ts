'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { schoolClassName } from '@/lib/school-classes'

import { loadFeeData, monthlyColumns, paymentColumns } from '@/lib/school-fee-data'
import { feeAmount, frequencies, monthPattern, paise, paymentMethods, schoolToday, studentBill, type FeePayment, type FeePlan } from '@/lib/school-fees'

type FinanceKind = 'fees' | 'expenses'

async function getFinanceAccess(orgId: string, kind: FinanceKind) {
  const supabase = createClient(await cookies())
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Please sign in to continue.')
  const [{ data: org }, { data: member }] = await Promise.all([
    supabase.from('organizations').select('owner_id, name').eq('id', orgId).maybeSingle(),
    supabase.from('organization_users').select('role, permissions, status').eq('org_id', orgId).eq('user_id', user.id).maybeSingle(),
  ])
  const allowed = org?.owner_id === user.id || (member?.status === 'ACTIVE' && (
    member.role === 'FRANCHISE_ADMIN' || (Array.isArray(member.permissions) && member.permissions.includes(kind))
  ))
  if (!allowed) throw new Error(`You do not have permission to manage ${kind}.`)
  return { supabase, user, orgName: org?.name as string }
}

export async function getSchoolFees(orgId: string) {
  const { orgName } = await getFinanceAccess(orgId, 'fees')
  return { orgName, today: schoolToday(), ...await loadFeeData(orgId) }
}

export async function getFinanceWorkspace(orgId: string, kind: FinanceKind) {
  if (kind === 'fees') {
    const data = await getSchoolFees(orgId)
    return { ...data, expenses: [], ledgerReady: data.mode !== 'unavailable' }
  }
  await getFinanceAccess(orgId, kind)
  const admin = createAdminClient()
  const { data: expenses, error } = await admin.from('school_expenses').select('id, title, category, amount, expense_date, payment_method, vendor, reference_number, notes, recorded_by_email').eq('org_id', orgId).order('expense_date', { ascending: false })
  if (error) return { students: [], payments: [], expenses: [], ledgerReady: false }
  return { students: [], payments: [], expenses: expenses ?? [], ledgerReady: true }
}

const methods = ['CASH', 'UPI', 'BANK_TRANSFER', 'CARD', 'CHEQUE', 'OTHER']

function amountFrom(formData: FormData) {
  const amount = Number(formData.get('amount'))
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Enter an amount greater than zero.')
  return amount
}

function field(form: FormData, key: string) {
  return String(form.get(key) ?? '').trim()
}

function validDate(value: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export async function recordFeePayment(orgId: string, formData: FormData): Promise<FeePayment> {
  const { supabase, user } = await getFinanceAccess(orgId, 'fees')
  const studentId = field(formData, 'student_id')
  const paymentDate = field(formData, 'payment_date')
  const paymentMethod = field(formData, 'payment_method')
  const reference = field(formData, 'reference_number')
  const month = field(formData, 'for_month')
  const amount = feeAmount(formData.get('amount'))
  if (!studentId || !validDate(paymentDate) || paymentDate > schoolToday() || !Object.hasOwn(paymentMethods, paymentMethod)) {
    throw new Error('Select a student, a valid payment method and a payment date no later than today.')
  }
  if (paymentMethod === 'DEMAND_DRAFT' && !reference) throw new Error('Enter the demand draft number.')

  const data = await loadFeeData(orgId, studentId)
  const student = data.students[0]
  if (!student) throw new Error('Student not found at this school.')
  if (data.mode === 'unavailable') throw new Error('The payment ledger is unavailable.')
  const legacy = data.mode === 'legacy'
  if (legacy ? !!month : !monthPattern.test(month) && month !== 'arrears') {
    throw new Error('Check the billing month and refresh Fees if the setup has changed.')
  }
  const bill = studentBill(student, month, data.plans, data.assignments, data.payments)
  const previous = data.payments.reduce((sum, p) => (p.for_month || '') === month ? sum + paise(p.amount) : sum, 0)
  if (field(formData, 'mode') !== data.mode || Number(field(formData, 'previous')) !== previous ||
      Number(field(formData, 'scheduled')) !== bill.scheduled) {
    throw new Error('The balance has changed. Refresh Fees and review the amount before saving.')
  }
  if (bill.items.length && amount > bill.balance) throw new Error('Payment exceeds the outstanding balance for this month.')

  const payment = {
    id: field(formData, 'payment_id') || crypto.randomUUID(),
    org_id: orgId, student_id: studentId, amount: amount / 100,
    payment_date: paymentDate, payment_method: paymentMethod, reference_number: reference || null,
    notes: field(formData, 'notes') || null, recorded_by: user.id, recorded_by_email: user.email ?? null,
    ...(!legacy && { for_month: month, fee_structure_id: bill.items.length === 1 ? bill.items[0]?.plan.id : null }),
  }
  const { data: saved, error } = data.canEndPlans && !legacy
    ? await supabase.rpc('record_checked_school_fee', { p_payment: payment, p_previous: previous / 100 }).select(monthlyColumns).single()
    : await supabase.from('school_fee_payments').insert(payment).select(legacy ? paymentColumns : monthlyColumns).single()
  if (error?.code === '23505') throw new Error('This payment was already saved. Check payment history before trying again.')
  if (error?.code === '23514' && paymentMethod === 'DEMAND_DRAFT') throw new Error('Demand drafts require the latest schema_fees_update.sql.')
  if (error) throw new Error(error.message)
  revalidatePath('/dashboard')
  revalidatePath(`/dashboard/${orgId}`)
  revalidatePath(`/dashboard/${orgId}/fees`)
  return saved as unknown as FeePayment
}

export async function createFeePlan(orgId: string, form: FormData): Promise<FeePlan> {
  const { supabase } = await getFinanceAccess(orgId, 'fees')
  const name = field(form, 'name')
  const frequency = field(form, 'frequency')
  const classId = field(form, 'class_id')
  const month = field(form, 'start_month')
  const amount = feeAmount(form.get('amount'))
  if (!name || name.length > 100 || !Object.hasOwn(frequencies, frequency) || !monthPattern.test(month)) {
    throw new Error('Enter a fee name, frequency and start month.')
  }
  const admin = createAdminClient()
  if (classId) {
    const { data } = await admin.from('school_classes').select('name').eq('org_id', orgId).eq('id', classId).maybeSingle()
    if (!schoolClassName(data?.name)) throw new Error('Select a class from this school.')
  }
  const { data: sameName, error: readError } = await admin.from('school_fee_structures')
    .select('*').eq('org_id', orgId).ilike('name', name.replace(/[\\%_]/g, '\\$&'))
  if (readError) throw new Error(readError.message)
  if (sameName.some(plan => (!plan.target_class_id || !classId || plan.target_class_id === classId) &&
    (!plan.end_date || plan.end_date.slice(0, 7) >= month) &&
    (plan.frequency !== 'ONCE' || plan.start_date?.slice(0, 7) >= month))) {
    throw new Error('A fee with this name already covers these students. Check Fee plans first.')
  }
  const { data, error } = await supabase.from('school_fee_structures').insert({
    name, amount: amount / 100, org_id: orgId, frequency, start_date: month + '-01',
    target_type: classId ? 'CLASS' : 'ALL', target_class_id: classId || null,
  }).select('*').single()
  if (error) throw new Error(error.message)
  revalidatePath(`/dashboard/${orgId}/fees`)
  return data as FeePlan
}

export async function endFeePlan(orgId: string, planId: string, lastMonth: string) {
  const { supabase } = await getFinanceAccess(orgId, 'fees')
  if (!monthPattern.test(lastMonth) || lastMonth < schoolToday().slice(0, 7)) {
    throw new Error('Choose the current month or a later month.')
  }
  const end = lastMonth + '-01'
  const { data, error } = await supabase.from('school_fee_structures').update({ end_date: end })
    .eq('org_id', orgId).eq('id', planId).is('end_date', null).neq('frequency', 'ONCE')
    .select('*').single()
  if (error) throw new Error('Could not end the plan. Refresh Fees and try again.')
  revalidatePath(`/dashboard/${orgId}/fees`)
  return data as FeePlan
}

export async function recordExpense(orgId: string, formData: FormData) {
  const { supabase, user } = await getFinanceAccess(orgId, 'expenses')
  const title = String(formData.get('title') ?? '').trim()
  const category = String(formData.get('category') ?? '').trim()
  const expenseDate = String(formData.get('expense_date') ?? '').trim()
  const paymentMethod = String(formData.get('payment_method') ?? 'CASH')
  if (!title || !category || !expenseDate || !methods.includes(paymentMethod)) throw new Error('Enter a title and category, then choose a date and payment method.')
  const amount = amountFrom(formData)
  const { error } = await supabase.from('school_expenses').insert({
    org_id: orgId, title, category, amount, expense_date: expenseDate, payment_method: paymentMethod,
    vendor: String(formData.get('vendor') ?? '').trim() || null,
    reference_number: String(formData.get('reference_number') ?? '').trim() || null,
    notes: String(formData.get('notes') ?? '').trim() || null, recorded_by: user.id, recorded_by_email: user.email ?? null,
  })
  if (error) throw new Error(error.message)
  revalidatePath(`/dashboard/${orgId}`)
  revalidatePath(`/dashboard/${orgId}/expenses`)
}
