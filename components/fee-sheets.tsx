'use client'

import { type ReactNode, type FormEvent, useState } from 'react'
import { Banknote, Calendar, FileText, Loader2, Printer, Receipt, Wallet } from 'lucide-react'
import { createFeePlan, endFeePlan, recordFeePayment } from '@/app/dashboard/[orgId]/finance/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetClose } from '@/components/ui/sheet'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { SchoolFormSection, SchoolSheetContent, SchoolSheetFooter, schoolForm } from '@/components/school-form'
import {
  firstMonth, frequencies, money, monthLabel, paise, paymentLabel, paymentMethods, studentBill,
  type FeeData, type FeePayment, type FeePlan, type FeeStudent,
} from '@/lib/school-fees'
import { cn } from '@/lib/utils'

const selectStyle = cn(schoolForm.control, 'w-full cursor-pointer border px-3')
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className={schoolForm.field}><span className={schoolForm.label}>{label}</span>{children}</label>
}

type FeeSheetProps = {
  title: string
  description: string
  children: ReactNode
  onClose: () => void
  onSubmit: (data: FormData) => Promise<void>
  action: string
  disabled?: boolean
}

function FeeSheet({ title, description, children, onClose, onSubmit, action, disabled }: FeeSheetProps) {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || disabled) return
    const data = new FormData(event.currentTarget)
    setPending(true)
    setError(null)
    try {
      await onSubmit(data)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this record. Check your connection and try again.')
      setPending(false)
    }
  }
  return (
    <Sheet open onOpenChange={open => { if (!open && !pending) onClose() }}>
      <SchoolSheetContent scene="savings" title={title} description={description}>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" onChange={() => setError(null)}>
          <div className={schoolForm.scrollBody}>
            <fieldset disabled={pending} className="min-w-0">{children}</fieldset>
          </div>
          <SchoolSheetFooter error={error}>
            <SheetClose asChild>
              <Button type="button" disabled={pending} variant="outline" className={schoolForm.secondary}>{disabled ? 'Close' : 'Cancel'}</Button>
            </SheetClose>
            {!disabled && (
              <Button type="submit" className={schoolForm.primary} disabled={pending}>
                {pending && <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />}{pending ? 'Saving…' : action}
              </Button>
            )}
          </SchoolSheetFooter>
        </form>
      </SchoolSheetContent>
    </Sheet>
  )
}

type PaymentProps = Pick<FeeData, 'mode' | 'plans' | 'assignments' | 'payments'> & {
  orgId: string
  student: FeeStudent
  className?: string
  month: string
  today: string
  supportsDrafts: boolean
  onClose: () => void
  onReceipt: (payment: FeePayment) => void
  onSaved: (payment: FeePayment) => void
}

export function PaymentSheet({ orgId, student, className, month, today, mode, plans, assignments, payments, supportsDrafts, onClose, onReceipt, onSaved }: PaymentProps) {
  const [period, setPeriod] = useState(month)
  const [arrears, setArrears] = useState(false)
  const [method, setMethod] = useState('CASH')
  const [paymentId] = useState(() => crypto.randomUUID())
  const legacy = mode === 'legacy'
  const target = legacy ? '' : arrears ? 'arrears' : period
  const bill = studentBill(student, target, plans, assignments, payments)
  const allocated = bill.items.length > 0
  const settled = allocated && bill.balance === 0
  const previous = payments.reduce((sum, payment) => (payment.for_month || '') === target ? sum + paise(payment.amount) : sum, 0)
  const total = payments.reduce((sum, payment) => sum + paise(payment.amount), 0)
  const [entered, setEntered] = useState<string | null>(null)
  const amount = entered ?? (bill.balance ? (bill.balance / 100).toFixed(2) : '')
  const remaining = bill.balance - paise(Number(amount))
  const draft = method === 'DEMAND_DRAFT'

  async function save(data: FormData) {
    data.set('student_id', student.id)
    data.set('payment_id', paymentId)
    data.set('for_month', target)
    data.set('previous', String(previous))
    data.set('scheduled', String(bill.scheduled))
    data.set('mode', mode)
    onSaved(await recordFeePayment(orgId, data))
  }

  return (
    <FeeSheet title="Collect fees" description={[className, student.admission_number && '#' + student.admission_number].filter(Boolean).join(' · ') || 'Student payment'}
      action="Save payment" disabled={settled} onSubmit={save} onClose={onClose}>
      <SchoolFormSection title={student.student_name} icon={Wallet} tone="blue">
        {!legacy && (
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1 basis-44">
              <Field label="Billing month">
                <Input type="month" value={period} required disabled={arrears} className={schoolForm.control}
                  onChange={e => { setPeriod(e.target.value); setEntered(null) }} />
              </Field>
            </div>
            <label className="flex h-10 cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-700">
              <input className="size-4 accent-[#1556ad]" type="checkbox" checked={arrears}
                onChange={e => { setArrears(e.target.checked); setEntered(null) }} />
              Earlier dues
            </label>
          </div>
        )}

        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-[13px] text-slate-600 tabular-nums">
          {bill.items.map(({ plan, amount: charge, discount }) => (
            <div key={plan.id} className="flex justify-between gap-3">
              <span className="wrap-anywhere">{plan.name}{discount > 0 && <span className="text-xs"> (discount {money(discount)})</span>}</span>
              <span className="font-medium text-slate-900">{money(charge)}</span>
            </div>
          ))}
          {!allocated && (
            <p className="leading-5">
              {legacy ? 'The basic ledger records the date received only.' : arrears
                ? 'Use this for older payments with no known billing month. It stays separate from monthly balances.'
                : 'No scheduled fee for this month. Enter the amount received to record a payment.'}
            </p>
          )}
          <div className="flex justify-between gap-3">
            <span>{legacy ? 'Paid to date' : 'Already paid'}</span>
            <span className="font-semibold text-emerald-700">{money(previous)}</span>
          </div>
          {allocated && (
            <div className="flex justify-between gap-3 border-t border-slate-200 pt-2 font-semibold text-slate-950">
              <span>{previous > bill.scheduled ? 'Paid above plan' : 'Balance due'}</span>
              <span>{money(Math.abs(bill.scheduled - previous))}</span>
            </div>
          )}
        </div>
        {!legacy && !arrears && payments.some(payment => !payment.for_month) && (
          <p className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">
            Some earlier payments have no billing month. Check the history below before collecting. Those payments are excluded from monthly balances.
          </p>
        )}
        {!allocated && !arrears && student.active_fee != null && (
          <p className="text-xs leading-5 text-slate-500">
            Student profile fee · {money(paise(student.active_fee))} (reference only)
          </p>
        )}
        {settled && <p role="status" className="text-[13px] font-medium text-emerald-700">This month is fully paid. Choose another billing month to record a payment.</p>}
      </SchoolFormSection>

      {!settled && (
        <SchoolFormSection title="Payment received" icon={Banknote} tone="green">
          <div className={schoolForm.grid}>
            <div className={schoolForm.field}>
              <Field label="Amount received (₹)">
                <Input className={schoolForm.control} required type="number" inputMode="decimal" name="amount" min="0.01" step="0.01"
                  max={allocated ? bill.balance / 100 : undefined} value={amount} placeholder="0.00" onChange={e => setEntered(e.target.value)} />
              </Field>
              {allocated && (
                <p aria-live="polite" className={cn('text-xs', remaining < 0 ? 'text-rose-700' : 'text-slate-500')}>
                  {remaining < 0 ? 'Amount exceeds the balance.' : `Balance after payment · ${money(remaining)}`}
                </p>
              )}
            </div>
            <Field label="Payment date">
              <Input name="payment_date" className={schoolForm.control} required type="date" defaultValue={today} max={today} />
            </Field>
            <Field label="Payment method">
              <select name="payment_method" className={selectStyle} value={method} onChange={e => setMethod(e.target.value)}>
                {Object.entries(paymentMethods).filter(([key]) => supportsDrafts || key !== 'DEMAND_DRAFT').map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </Field>
            <Field label={draft ? 'Demand draft number' : 'Reference number'}>
              <Input className={schoolForm.control} name="reference_number" placeholder={draft ? 'Required' : 'Optional'} required={draft} />
            </Field>
          </div>
          <Field label="Notes">
            <Input className={schoolForm.control} name="notes" placeholder="Optional payment details" />
          </Field>
        </SchoolFormSection>
      )}
      {payments.length > 0 && (
        <SchoolFormSection title="Payment history" icon={Receipt} tone="amber" badge={<span className="text-xs font-medium text-slate-500">{money(total)} total</span>}>
          <div className="divide-y divide-slate-100">
            {payments.map(payment => (
              <button key={payment.id} type="button" onClick={() => onReceipt(payment)} className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 rounded-lg py-2.5 text-left text-[13px] hover:bg-slate-50">
                <span className="min-w-0">
                  <span className="font-semibold tabular-nums">{money(paise(payment.amount))} · {paymentLabel(payment.payment_method)}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">{payment.payment_date} · {monthLabel(payment.for_month)}</span>
                </span>
                <span className="flex items-center gap-1.5 text-xs font-semibold text-[#1556ad]"><Receipt aria-hidden="true" className="size-4" />Receipt</span>
              </button>
            ))}
          </div>
        </SchoolFormSection>
      )}
    </FeeSheet>
  )
}

type PlanProps = {
  orgId: string
  plan: 'new' | FeePlan
  classes: FeeData['classes']
  initialClass: string
  month: string
  today: string
  onClose: () => void
  onSaved: (plan: FeePlan) => void
}

export function FeePlanSheet({ orgId, plan, classes, initialClass, month, today, onClose, onSaved }: PlanProps) {
  const [frequency, setFrequency] = useState('MONTHLY')
  const [start, setStart] = useState(month)
  if (plan !== 'new') {
    const current = today.slice(0, 7)
    return (
      <FeeSheet title="Set end month" description={plan.name} action="Confirm end month" onClose={onClose}
        onSubmit={async data => onSaved(await endFeePlan(orgId, plan.id, String(data.get('last_month'))))}>
        <SchoolFormSection title="Last billing month" icon={Calendar} tone="amber">
          <Field label="Include fees through">
            <Input type="month" name="last_month" className={schoolForm.control} defaultValue={current} min={current} required />
          </Field>
          <p className="text-[13px] leading-5 text-slate-600">
            The plan will stop after this month. Existing payments stay in the history. If the end month precedes the first charge, this plan will never be billed.
          </p>
        </SchoolFormSection>
      </FeeSheet>
    )
  }
  return (
    <FeeSheet title="Add fee plan" description="Set a fee for a class or the whole school." action="Save plan" onClose={onClose}
      onSubmit={async data => onSaved(await createFeePlan(orgId, data))}>
      <SchoolFormSection title="Fee details" icon={FileText} tone="blue">
        <Field label="Fee name">
          <Input name="name" className={schoolForm.control} required maxLength={100} placeholder="e.g. Tuition fee" />
        </Field>
        <div className={schoolForm.grid}>
          <Field label="Amount per student (₹)">
            <Input name="amount" className={schoolForm.control} type="number" required inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" />
          </Field>
          <Field label="Who pays">
            <select name="class_id" className={selectStyle} defaultValue={initialClass}>
              <option value="">All classes</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
        </div>
      </SchoolFormSection>
      <SchoolFormSection title="Billing schedule" icon={Calendar} tone="green">
        <div className={schoolForm.grid}>
          <Field label="Frequency">
            <select name="frequency" value={frequency} onChange={e => setFrequency(e.target.value)} className={selectStyle}>
              {Object.entries(frequencies).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          <Field label={frequency === 'ONCE' ? 'Billing month' : 'First billing month'}>
            <Input name="start_month" className={schoolForm.control} type="month" value={start} onChange={e => setStart(e.target.value)} required />
          </Field>
        </div>
        <p className="rounded-xl bg-blue-50/70 p-3 text-[13px] leading-5 text-[#10468f]">
          {frequency === 'ONCE' ? `Charged only in ${monthLabel(start)}.`
            : `Charged ${frequency === 'MONTHLY' ? 'every month' : 'once a year'} starting in ${monthLabel(start)}.`}
          {' '}This adds to other applicable plans for active students. Saving a plan does not record a payment.
        </p>
      </SchoolFormSection>
    </FeeSheet>
  )
}

export function ReceiptDialog({ payment, student, orgName, onClose }: {
  payment: FeePayment
  student?: FeeStudent
  orgName: string
  onClose: () => void
}) {
  const rows = [
    ['Student', student?.student_name ?? 'Student unavailable'],
    ['Admission number', student?.admission_number],
    ['Received on', payment.payment_date],
    ['Billing month', monthLabel(payment.for_month)],
    ['Method', paymentLabel(payment.payment_method)],
    ['Reference', payment.reference_number],
  ]
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent data-fee-receipt className="max-h-[90dvh] w-[calc(100%-2rem)] gap-4 overflow-y-auto rounded-2xl border-slate-200 bg-white p-5 text-slate-950 sm:rounded-2xl sm:p-6 [&>button]:cursor-pointer">
        <style>{`@media print {
          body > :not([data-fee-receipt]) { display: none !important; }
          body [data-fee-receipt] { position: static !important; transform: none !important; translate: none !important;
            max-height: none !important; width: 100% !important; max-width: none !important; box-shadow: none !important; overflow: visible !important; }
          [data-fee-receipt] button { display: none !important; }
        }`}</style>
        <div className="pr-6">
          <p className="text-[13px] font-semibold wrap-anywhere text-[#1556ad]">{orgName}</p>
          <DialogTitle className="mt-1 text-2xl font-semibold tracking-tight">Payment receipt</DialogTitle>
          <DialogDescription className="mt-1 text-xs wrap-anywhere text-slate-500">Receipt ID · {payment.id}</DialogDescription>
        </div>
        <dl className="divide-y divide-slate-100 border-y border-slate-200 text-[13px]">
          {rows.map(([label, value]) => value && (
            <div key={label} className="flex justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-slate-500">{label}</dt>
              <dd className="text-right font-medium wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-emerald-800">
          Amount received <span className="text-xl font-semibold tabular-nums">{money(paise(payment.amount))}</span>
        </p>
        {payment.notes && (
          <p className="rounded-xl bg-slate-50 p-3 text-xs wrap-anywhere text-slate-600 print:hidden">
            <span className="mb-1 block font-semibold">Internal notes · excluded from print</span>
            {payment.notes}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2 pt-1 print:hidden">
          <Button className={schoolForm.secondary} variant="outline" onClick={onClose}>Close</Button>
          <Button className={schoolForm.primary} onClick={() => window.print()}>
            <Printer aria-hidden="true" className="size-4" />Print / Save PDF
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
