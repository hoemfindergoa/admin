import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { billedIn, feeAmount, studentBill, type FeePayment, type FeePlan, type FeeStudent } from '../lib/school-fees'

const student: FeeStudent = {
  id: 'a', student_name: 'Student A', admission_number: null, class_id: 'c', section_id: 's',
  admission_date: '2026-04-12', status: 'ACTIVE', active_fee: 500,
}
const plan: FeePlan = {
  id: 'p', name: 'Tuition', amount: 1000.55, target_type: 'ALL', target_class_id: null,
  frequency: 'MONTHLY', start_date: '2026-04-01', created_at: '2026-03-22', months: null,
}
const payment: FeePayment = {
  id: 'r', student_id: 'a', amount: 500.25, payment_date: '2026-05-01',
  for_month: '2026-04', payment_method: 'CASH', notes: null, reference_number: null, recorded_by_email: null,
}

test('amounts are counted in paise and reject invalid input', () => {
  assert.equal(feeAmount('123.45'), 12345)
  assert.equal(feeAmount('0.01'), 1)
  for (const value of ['1e2', '0', '-5', 'NaN', '1.005', '', '10000000000']) assert.throws(() => feeAmount(value))
})

test('frequency and optional start, end and custom months restrict billing', () => {
  assert.equal(billedIn(plan, '2026-03'), false)
  assert.equal(billedIn(plan, '2026-04'), true)
  assert.equal(billedIn({ ...plan, end_date: '2026-09-01' }, '2026-09'), true)
  assert.equal(billedIn({ ...plan, end_date: '2026-09-01' }, '2026-10'), false)
  assert.equal(billedIn({ ...plan, frequency: 'YEARLY' }, '2027-04'), true)
  assert.equal(billedIn({ ...plan, frequency: 'YEARLY' }, '2027-05'), false)
  assert.equal(billedIn({ ...plan, frequency: 'ONCE' }, '2027-04'), false)
  assert.equal(billedIn({ ...plan, frequency: 'ONCE' }, '2026-04'), true)
  assert.equal(billedIn({ ...plan, months: ['07', 'May'] }, '2026-05'), true)
  assert.equal(billedIn({ ...plan, months: ['07', 'May'] }, '2026-06'), false)
})

test('apply school and matching class fees once and limit discounts to their plan', () => {
  const extra = { ...plan, id: 'extra', amount: 100, target_type: 'CLASS', target_class_id: 'c' }
  const bill = studentBill(student, '2026-04', [plan, extra, { ...extra, id: 'other', target_class_id: 'other' }], [
    { student_id: 'a', fee_structure_id: 'p', discount_amount: 100 },
    { student_id: 'a', fee_structure_id: 'extra', discount_amount: 200 },
  ], [payment])
  assert.equal(bill.items.length, 2)
  assert.equal(bill.scheduled, 90055)
  assert.equal(bill.balance, 40030)
  assert.equal(bill.status, 'Partial')
})

test('credit only the selected student and billing month, irrespective of payment date', () => {
  const payments = [payment, { ...payment, for_month: 'arrears' }, { ...payment, for_month: null }, { ...payment, student_id: 'b' }]
  assert.equal(studentBill(student, '2026-04', [plan], [], payments).balance, 50030)
  assert.equal(studentBill(student, '2026-05', [plan], [], payments).status, 'Unpaid')
  const paid = [...payments, { ...payment, amount: 500.30 }]
  assert.equal(studentBill(student, '2026-04', [plan], [], paid).status, 'Paid')
  assert.equal(studentBill(student, '2026-04', [plan], [], [...paid, payment]).status, 'Overpaid')
})

test('no automatic charges from a profile amount, before admission, or for inactive students', () => {
  assert.equal(studentBill(student, '2026-04', [], [], []).status, 'No fee set')
  assert.equal(studentBill(student, '2026-04', [], [], [payment]).status, 'Recorded')
  assert.equal(studentBill({ ...student, admission_date: '2026-05-01' }, '2026-04', [plan], [], []).scheduled, 0)
  assert.equal(studentBill({ ...student, status: 'INACTIVE' }, '2026-04', [plan], [], []).scheduled, 0)
})
