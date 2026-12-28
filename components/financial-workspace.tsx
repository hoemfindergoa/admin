'use client'

import { FormEvent, type ReactNode, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Banknote, CalendarDays, History, Loader2, Receipt, Save } from 'lucide-react'
import { recordExpense, recordFeePayment } from '@/app/dashboard/[orgId]/finance/actions'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { SchoolDashboardSurface } from '@/components/school-dashboard-surface'
import { directory } from '@/components/school-directory'
import { schoolForm } from '@/components/school-form'
import { OperationsEmpty, OperationsHeader, operationsPanel, PanelHeading } from '@/components/school-operations'
import { schoolDateLabel } from '@/lib/school-date'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type Student = { id: string; student_name: string; admission_number: string | null; class_id: string; section_id: string }
type Payment = { id: string; student_id: string; amount: number; payment_date: string; payment_method: string; reference_number: string | null; notes: string | null; recorded_by_email: string | null }
type Expense = { id: string; title: string; category: string; amount: number; expense_date: string; payment_method: string; vendor: string | null; reference_number: string | null; notes: string | null; recorded_by_email: string | null }

const money = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amount)
const paymentMethods = [['CASH', 'Cash'], ['UPI', 'UPI'], ['BANK_TRANSFER', 'Bank transfer'], ['CARD', 'Card'], ['CHEQUE', 'Cheque'], ['OTHER', 'Other']]
function today() { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` }

export function FinancialWorkspace({ orgId, kind, students = [], payments = [], expenses = [], ledgerReady = true }: { orgId: string; kind: 'fees' | 'expenses'; students?: Student[]; payments?: Payment[]; expenses?: Expense[]; ledgerReady?: boolean }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [studentId, setStudentId] = useState('')
  const isFees = kind === 'fees'
  const studentById = useMemo(() => new Map(students.map((student) => [student.id, student])), [students])
  const paymentTotal = payments.reduce((sum, item) => sum + Number(item.amount), 0)
  const expenseTotal = expenses.reduce((sum, item) => sum + Number(item.amount), 0)
  const monthStart = today().slice(0, 7)
  const monthTotal = isFees
    ? payments.filter((item) => item.payment_date.startsWith(monthStart)).reduce((sum, item) => sum + Number(item.amount), 0)
    : expenses.filter((item) => item.expense_date.startsWith(monthStart)).reduce((sum, item) => sum + Number(item.amount), 0)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)

    if (isFees && !studentId) {
      toast.error('Please select a valid student from the list.')
      return
    }

    startTransition(async () => {
      try {
        if (isFees) await recordFeePayment(orgId, formData)
        else await recordExpense(orgId, formData)
        form.reset()
        if (isFees) setStudentId('')
        toast.success(isFees ? 'Payment recorded successfully.' : 'Expense recorded successfully.')
        router.refresh()
      } catch (cause) {
        toast.error(cause instanceof Error ? cause.message : 'Could not save this record.')
      }
    })
  }

  const dateField = isFees ? 'payment_date' : 'expense_date'
  const count = isFees ? payments.length : expenses.length
  const subject = isFees ? 'payments' : 'expenses'
  const select = cn(schoolForm.control, 'w-full cursor-pointer border px-2.5')
  const columns = 'grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 @min-[490px]/ledger:grid-cols-[minmax(0,1.3fr)_minmax(110px,1fr)_auto]'

  return (
    <SchoolDashboardSurface compact franchise>
      <OperationsHeader scene={isFees ? 'savings' : 'accounts'} title={isFees ? 'Fee Manager' : 'Expenses'} metrics={[
        { label: isFees ? 'Collected all time' : 'Total expenses', value: money(isFees ? paymentTotal : expenseTotal), icon: Banknote, tone: 'blue' },
        { label: isFees ? 'Collected this month' : 'Spent this month', value: money(monthTotal), icon: CalendarDays, tone: 'green' },
      ]}>
        {isFees ? 'Record student payments and review collections.' : 'Track school spending by date and category.'}
      </OperationsHeader>

      {!ledgerReady && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-[13px] text-amber-800">
          Apply the financial ledger section in schema_school_management.sql before recording payments or expenses.
        </p>
      )}

      <div className="grid min-w-0 items-start gap-4 @min-[890px]:grid-cols-[minmax(385px,0.95fr)_minmax(0,1.3fr)]">
        <section className={cn(operationsPanel, '@container/entry')}>
          <PanelHeading title={isFees ? 'Record payment' : 'Add expense'} icon={isFees ? Banknote : Receipt} tone={isFees ? 'green' : 'blue'} />
          <form onSubmit={submit}>
            <div className="grid min-w-0 gap-x-3 gap-y-3.5 p-4 @min-[370px]/entry:grid-cols-2 @min-[420px]/entry:p-5">
              {isFees ? (
                <Field id="student_search" label="Search student" required wide>
                  <Input id="student_search" list="student_list" placeholder="Search by name or admission no." required
                    className={schoolForm.control} onChange={e => {
                      const matched = students.find(s => `${s.student_name} (${s.admission_number || 'N/A'})` === e.target.value)
                      setStudentId(matched?.id || '')
                    }} />
                  <datalist id="student_list">
                    {students.map(student => (
                      <option key={student.id} value={`${student.student_name} (${student.admission_number || 'N/A'})`} />
                    ))}
                  </datalist>
                  <input type="hidden" name="student_id" value={studentId} />
                </Field>
              ) : (
                <Field id="title" label="Expense name" required wide>
                  <Input id="title" name="title" required placeholder="e.g. Classroom supplies" className={schoolForm.control} />
                </Field>
              )}
              {!isFees && (
                <Field id="category" label="Category" required>
                  <select id="category" name="category" required className={select}>
                    <option value="">Select category…</option>
                    {['Salary', 'Rent', 'Utilities', 'Supplies', 'Maintenance', 'Transport', 'Food', 'Other'].map(name => <option key={name}>{name}</option>)}
                  </select>
                </Field>
              )}
              <Field id="amount" label="Amount (₹)" required>
                <Input id="amount" name="amount" type="number" min="0.01" step="0.01" required placeholder="0.00"
                  className={cn(schoolForm.control, 'tabular-nums')} />
              </Field>
              <Field id={dateField} label={isFees ? 'Payment date' : 'Expense date'} required>
                <Input id={dateField} name={dateField} type="date" required defaultValue={today()} className={cn(schoolForm.control, 'px-2.5 tabular-nums')} />
              </Field>
              <Field id="payment_method" label="Payment method">
                <select id="payment_method" name="payment_method" className={select}>
                  {paymentMethods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </Field>
              {!isFees && (
                <Field id="vendor" label="Vendor / paid to">
                  <Input id="vendor" name="vendor" placeholder="Optional" className={schoolForm.control} />
                </Field>
              )}
              <Field id="reference_number" label="Reference number">
                <Input id="reference_number" name="reference_number" placeholder="Receipt or payment ID" className={schoolForm.control} />
              </Field>
              <Field id="notes" label="Notes" wide>
                <Input id="notes" name="notes" placeholder="Optional details" className={schoolForm.control} />
              </Field>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 p-4 @min-[420px]/entry:px-5">
              <p className="text-xs text-slate-500">{isFees && !students.length ? 'Add students before recording payments.' : '* Required fields'}</p>
              <Button type="submit" disabled={!ledgerReady || pending || (isFees && students.length === 0)} className={directory.primary}>
                {pending ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <Save className="size-4" />}
                {pending ? 'Saving…' : isFees ? 'Record payment' : 'Save expense'}
              </Button>
            </div>
          </form>
        </section>

        <section aria-label={`Recent ${subject}`} className={cn(operationsPanel, '@container/ledger')}>
          <PanelHeading title={`Recent ${subject}`} icon={History} tone="violet" trailing={<span className={directory.tag}>{count} recorded</span>} />
          {!count ? (
            <OperationsEmpty icon={Receipt} title={`No ${subject} recorded yet`}>
              {isFees ? 'Saved payments will appear here.' : 'Your first saved expense will appear here with its date and category.'}
            </OperationsEmpty>
          ) : (
            <div className="max-h-[600px] overflow-auto overscroll-contain">
              <div className={cn(columns, 'sticky top-0 z-10 hidden border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-xs font-medium text-slate-500 @min-[490px]/ledger:grid')}>
                <span>{isFees ? 'Student / Date' : 'Expense'}</span><span>{isFees ? 'Method' : 'Date / Category'}</span>
                <span className="text-right">Amount</span>
              </div>
              <ul>
                {(isFees ? payments : expenses).map(item => {
                  const payment = 'student_id' in item
                  return (
                    <li key={item.id} className={cn(columns, 'items-center border-b border-slate-100 px-4 py-3 text-[13px] last:border-0 hover:bg-blue-50/35 @min-[490px]/ledger:px-5')}>
                      <div className="min-w-0">
                        <h3 className="font-semibold wrap-anywhere text-slate-900">
                          {payment ? studentById.get(item.student_id)?.student_name ?? 'Student' : item.title}
                        </h3>
                        <p className="mt-0.5 text-xs leading-5 wrap-anywhere text-slate-500">
                          {payment ? [item.payment_date, item.reference_number].filter(Boolean).join(' · ') : item.vendor || item.recorded_by_email || '—'}
                        </p>
                      </div>
                      <div className="col-span-full flex flex-wrap items-center gap-2 @min-[490px]/ledger:col-span-1 @min-[490px]/ledger:flex-col @min-[490px]/ledger:items-start @min-[490px]/ledger:gap-1">
                        {!payment && <time dateTime={item.expense_date} className="text-xs text-slate-600 tabular-nums">{schoolDateLabel(item.expense_date)}</time>}
                        <span className={cn(directory.tag, 'py-0.5', !payment && 'bg-violet-50 text-violet-700')}>
                          {payment ? item.payment_method.replace('_', ' ') : item.category}
                        </span>
                      </div>
                      <span className={cn('col-start-2 row-start-1 self-start text-right font-semibold tabular-nums @min-[490px]/ledger:col-start-3 @min-[490px]/ledger:self-center',
                        payment ? 'text-emerald-700' : 'text-slate-950')}>{money(Number(item.amount))}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </section>
      </div>
    </SchoolDashboardSurface>
  )
}

function Field({ id, label, required, wide, children }: {
  id: string; label: string; required?: boolean; wide?: boolean; children: ReactNode
}) {
  return (
    <div className={cn(schoolForm.field, wide && 'col-span-full')}>
      <Label htmlFor={id} className={schoolForm.label}>{label}{required && <span aria-hidden="true" className="text-rose-600">*</span>}</Label>
      {children}
    </div>
  )
}
