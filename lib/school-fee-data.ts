import 'server-only'
import { managedClasses } from './school-classes'
import { createAdminClient } from '@/utils/supabase/admin'
import type { FeeData, FeePayment, FeePlan, FeeStudent, FeeAssignment } from './school-fees'

export const paymentColumns = 'id, student_id, amount, payment_date, payment_method, reference_number, notes, recorded_by_email'
export const monthlyColumns = paymentColumns + ', for_month, fee_structure_id'
const planColumns = 'id, name, amount, frequency, target_type, target_class_id, start_date, months, created_at'
const schemaMissing = (error: { code: string }) => ['42703', '42P01', 'PGRST204', 'PGRST205'].includes(error.code)

// PostgREST limits the number of rows per request. Never compute balances from
// a truncated response or silently treat a failed payment query as zero paid.
export async function loadFeeData(orgId: string, studentId?: string): Promise<FeeData> {
  const admin = createAdminClient()
  async function rows<T>(table: string, columns: string, studentKey?: string): Promise<T[]> {
    const results: T[] = []
    const limit = 500
    for (;;) {
      let query = admin.from(table).select(columns, { count: 'exact' }).eq('org_id', orgId)
      if (studentId && studentKey) query = query.eq(studentKey, studentId)
      const { data, error, count } = await query.order('id').range(results.length, results.length + limit - 1)
      if (error) throw error
      results.push(...(data as unknown as T[]))
      if (count == null ? data.length < limit : results.length >= count) return results
      if (data.length === 0) throw new Error('Could not load all fee records.')
    }
  }

  async function getPayments() {
    try {
      return { payments: await rows<FeePayment>('school_fee_payments', monthlyColumns, 'student_id'), monthly: true }
    } catch (error) {
      if (!schemaMissing(error as { code: string })) throw error
      try {
        return { payments: await rows<FeePayment>('school_fee_payments', paymentColumns, 'student_id'), monthly: false }
      } catch (fallback) {
        if (!schemaMissing(fallback as { code: string })) throw fallback
        return null
      }
    }
  }

  async function getPlans() {
    try {
      const assignments = await rows<FeeAssignment>('school_student_fee_assignments', 'student_id, fee_structure_id, discount_amount', 'student_id')
      try {
        const plans = await rows<FeePlan>('school_fee_structures', planColumns + ', end_date')
        return { plans, assignments, canEndPlans: true }
      } catch (error) {
        if (!schemaMissing(error as { code: string })) throw error
        return { plans: await rows<FeePlan>('school_fee_structures', planColumns), assignments, canEndPlans: false }
      }
    } catch (error) {
      if (!schemaMissing(error as { code: string })) throw error
      return null
    }
  }

  const [students, details, classes, ledger, setup] = await Promise.all([
    rows<FeeStudent>('students', 'id, student_name, admission_number, class_id, section_id, status', 'id'),
    rows<{ student_id: string; active_fee: number | null; admission_date: string | null }>(
      'student_details', 'student_id, active_fee, admission_date:details->>admission_date', 'student_id'
    ),
    studentId ? [] : rows<FeeData['classes'][number]>('school_classes', 'id, name'),
    getPayments(),
    getPlans(),
  ])
  const byStudent = new Map(details.map(detail => [detail.student_id, detail]))
  const mode = !ledger ? 'unavailable' : !ledger.monthly ? 'legacy' : !setup ? 'payments' : 'full'
  return {
    students: students.map(student => {
      const detail = byStudent.get(student.id)
      return { ...student, active_fee: detail?.active_fee ?? null, admission_date: detail?.admission_date ?? null }
    }).sort((a, b) => a.student_name.localeCompare(b.student_name)),
    payments: (ledger?.payments ?? []).sort((a, b) => b.payment_date.localeCompare(a.payment_date)),
    classes: managedClasses<FeeData['classes'][number]>(classes).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })),
    plans: mode === 'full' && setup ? setup.plans.sort((a, b) => b.created_at.localeCompare(a.created_at)) : [],
    assignments: setup?.assignments ?? [],
    mode, canEndPlans: setup?.canEndPlans ?? false,
  }
}
