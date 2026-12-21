export type FeeStudent = {
  id: string
  student_name: string
  admission_number: string | null
  class_id: string
  section_id: string
  status: string
  admission_date: string | null
  active_fee: number | null
}

export type FeePayment = {
  id: string
  student_id: string
  amount: number
  payment_date: string
  payment_method: string
  reference_number: string | null
  notes: string | null
  recorded_by_email: string | null
  for_month?: string | null
  fee_structure_id?: string | null
}

export type FeePlan = {
  id: string
  name: string
  amount: number
  frequency: string
  target_type: string
  target_class_id: string | null
  start_date: string | null
  end_date?: string | null
  created_at: string
  months: string[] | null
}
export type FeeAssignment = { student_id: string; fee_structure_id: string; discount_amount: number }
export type FeeData = {
  students: FeeStudent[]
  classes: { id: string; name: string }[]
  payments: FeePayment[]
  plans: FeePlan[]
  assignments: FeeAssignment[]
  mode: 'full' | 'payments' | 'legacy' | 'unavailable'
  canEndPlans: boolean
}

export const paymentMethods = {
  CASH: 'Cash', UPI: 'UPI', BANK_TRANSFER: 'Bank transfer', CARD: 'Card',
  CHEQUE: 'Cheque', DEMAND_DRAFT: 'Demand draft', OTHER: 'Other',
}
export const frequencies = { MONTHLY: 'Monthly', YEARLY: 'Yearly', ONCE: 'One time' }
export const monthPattern = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/
export const paymentLabel = (method: string) => paymentMethods[method as keyof typeof paymentMethods] ?? method

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 })
export const money = (paise: number) => currency.format(paise / 100)
export const paise = (rupees: number) => Math.round(Number(rupees) * 100)

export function feeAmount(value: FormDataEntryValue | null) {
  const raw = String(value ?? '').trim()
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(raw) || paise(Number(raw)) <= 0) {
    throw new Error('Enter a positive amount with up to two decimal places.')
  }
  return paise(Number(raw))
}

export function schoolToday() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date())
}

export function monthLabel(month?: string | null) {
  if (month === 'arrears') return 'Earlier dues'
  if (!month || !monthPattern.test(month)) return 'No month recorded'
  return new Date(month + '-01T00:00:00Z').toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export function firstMonth(plan: FeePlan) {
  return (plan.start_date || plan.created_at).slice(0, 7)
}

export function billedIn(plan: FeePlan, month: string) {
  const start = firstMonth(plan)
  if (!monthPattern.test(month) || month < start || (plan.end_date && month > plan.end_date.slice(0, 7))) return false
  if (plan.frequency === 'ONCE') return month === start
  if (plan.frequency === 'YEARLY') return month.slice(5) === start.slice(5)
  if (plan.frequency !== 'MONTHLY') return false
  if (!plan.months?.length) return true
  const monthName = monthLabel(month).split(' ')[0]?.toLowerCase()
  return plan.months.some(value => value === month || value === month.slice(5) ||
    value === String(Number(month.slice(5))) || value.toLowerCase() === monthName)
}

export function paymentsByStudent(payments: FeePayment[]) {
  const groups = new Map<string, FeePayment[]>()
  for (const payment of payments) {
    const list = groups.get(payment.student_id) ?? []
    list.push(payment)
    groups.set(payment.student_id, list)
  }
  return groups
}

// A payment credits one student's combined bill for its billing month, even when
// recorded on a different date. Unallocated receipts and arrears stay separate.
export function studentBill(student: FeeStudent, month: string, plans: FeePlan[], assignments: FeeAssignment[], payments: FeePayment[]) {
  const eligible = student.status === 'ACTIVE' && (!student.admission_date || student.admission_date.slice(0, 7) <= month)
  const items = eligible ? plans.flatMap(plan => {
    if (!billedIn(plan, month)) return []
    const assignment = assignments.find(a => a.student_id === student.id && a.fee_structure_id === plan.id)
    const applies = plan.target_type === 'ALL' ||
      (plan.target_type === 'CLASS' && plan.target_class_id === student.class_id) ||
      (['STUDENT', 'FAMILY', 'GROUP'].includes(plan.target_type) && assignment)
    if (!applies) return []
    const amount = paise(plan.amount)
    const discount = Math.min(amount, paise(assignment?.discount_amount ?? 0))
    return [{ plan, discount, amount: amount - discount }]
  }) : []
  const scheduled = items.reduce((sum, item) => sum + item.amount, 0)
  const paid = payments.reduce((sum, payment) =>
    payment.student_id === student.id && payment.for_month === month ? sum + paise(payment.amount) : sum, 0)
  const balance = Math.max(0, scheduled - paid)
  const status = !items.length ? (paid ? 'Recorded' : 'No fee set')
    : paid > scheduled ? 'Overpaid' : !balance ? 'Paid' : paid ? 'Partial' : 'Unpaid'
  return { items, scheduled, paid, balance, status } as const
}
