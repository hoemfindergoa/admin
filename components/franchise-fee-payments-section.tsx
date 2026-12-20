'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { Banknote, History, Loader2, Plus, Trash2, Wallet } from 'lucide-react'
import { schoolForm, SchoolFormSection } from '@/components/school-form'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { addFranchiseFeePayment, deleteFranchiseFeePayment, getFranchiseFeePayments } from '@/app/dashboard/actions'
import { FRANCHISE_PAYMENT_MODES } from '@/utils/franchise-options'

type FranchiseFeePayment = {
  id: string
  payment_date: string
  amount: number | string
  payment_mode: string
  transaction_id: string | null
  bank_account: string | null
  created_at: string
}

function formatPaymentAmount(value: number | string) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value) || 0)
}

function formatPaymentMode(value: string) {
  return FRANCHISE_PAYMENT_MODES.find((mode) => mode.value === value)?.label ?? value
}

export function FranchiseFeePaymentsSection({ orgId, open }: { orgId: string; open: boolean }) {
  const formRef = useRef<HTMLFormElement>(null)
  const [payments, setPayments] = useState<FranchiseFeePayment[]>([])
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [paymentMode, setPaymentMode] = useState('')
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoading(true)
    setLoadError('')
    getFranchiseFeePayments(orgId)
      .then((rows) => { if (!cancelled) setPayments(rows as FranchiseFeePayment[]) })
      .catch((error) => { if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Could not load franchise payments.') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [orgId, open])

  function handleAddPayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    startTransition(async () => {
      try {
        const payment = await addFranchiseFeePayment(orgId, formData) as FranchiseFeePayment
        setPayments((current) => [...current, payment].sort((a, b) => b.payment_date.localeCompare(a.payment_date)))
        setLoadError('')
        form.reset()
        setPaymentMode('')
        toast.success('Franchise fee payment recorded.')
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not record the franchise fee payment.'
        setLoadError(message)
        toast.error(message)
      }
    })
  }

  function handleDeletePayment(paymentId: string) {
    if (!confirm('Delete this franchise fee payment record?')) return
    startTransition(async () => {
      try {
        await deleteFranchiseFeePayment(orgId, paymentId)
        setPayments((current) => current.filter((payment) => payment.id !== paymentId))
        setLoadError('')
        toast.success('Payment record deleted.')
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not delete the payment record.'
        setLoadError(message)
        toast.error(message)
      }
    })
  }

  const totalPaid = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)

  return (
    <div className="pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50/65 px-4 py-3">
        <div className="flex items-center gap-2 text-[13px] font-medium text-emerald-900">
          <Banknote aria-hidden="true" className="size-5 text-emerald-700" />
          Total received
        </div>
        <p className="text-xl font-semibold tracking-tight wrap-anywhere text-emerald-900 tabular-nums">
          {loading ? '—' : formatPaymentAmount(totalPaid)}
        </p>
      </div>
      {loadError && <p role="alert" className="mt-3 rounded-[9px] border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] leading-5 text-amber-800">{loadError}</p>}

      <SchoolFormSection icon={Wallet} tone="blue" title="Record a payment">
        <form ref={formRef} onSubmit={handleAddPayment} className="space-y-3">
          <div className={schoolForm.grid}>
            <div className={schoolForm.field}>
              <Label htmlFor={`fee-payment-date-${orgId}`} className={schoolForm.label}>Payment date <span className="text-rose-600">*</span></Label>
              <Input id={`fee-payment-date-${orgId}`} name="payment_date" type="date" required disabled={isPending} className={schoolForm.control} />
            </div>
            <div className={schoolForm.field}>
              <Label htmlFor={`fee-payment-amount-${orgId}`} className={schoolForm.label}>Amount <span className="text-rose-600">*</span></Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">₹</span>
                <Input id={`fee-payment-amount-${orgId}`} name="amount" type="number" min="0.01" step="0.01" required disabled={isPending} className={cn(schoolForm.control, 'pl-7 tabular-nums')} />
              </div>
            </div>
            <div className={schoolForm.field}>
              <Label htmlFor={`fee-payment-mode-${orgId}`} className={schoolForm.label}>Payment mode <span className="text-rose-600">*</span></Label>
              <Select name="payment_mode" value={paymentMode} onValueChange={setPaymentMode} disabled={isPending}>
                <SelectTrigger id={`fee-payment-mode-${orgId}`} className={schoolForm.control}><SelectValue placeholder="Select payment mode" /></SelectTrigger>
                <SelectContent className={schoolForm.menu}>
                  {FRANCHISE_PAYMENT_MODES.map((mode) => <SelectItem key={mode.value} value={mode.value}>{mode.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className={schoolForm.field}>
              <Label htmlFor={`fee-payment-transaction-${orgId}`} className={schoolForm.label}>Transaction ID <span className="font-normal text-slate-500">(optional)</span></Label>
              <Input id={`fee-payment-transaction-${orgId}`} name="transaction_id" maxLength={120} disabled={isPending} className={schoolForm.control} />
            </div>
            <div className={cn(schoolForm.field, 'col-span-full')}>
              <Label htmlFor={`fee-payment-bank-${orgId}`} className={schoolForm.label}>Bank account <span className="font-normal text-slate-500">(optional)</span></Label>
              <Input id={`fee-payment-bank-${orgId}`} name="bank_account" maxLength={160} placeholder="Bank name or account reference" disabled={isPending} className={schoolForm.control} />
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={isPending || !paymentMode} className={cn(schoolForm.primary, 'max-[440px]:w-full')}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add payment
            </Button>
          </div>
        </form>
      </SchoolFormSection>

      <SchoolFormSection
        icon={History}
        tone="green"
        title="Payment history"
        badge={<span className="rounded-[6px] bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600 tabular-nums">{payments.length}</span>}
      >
        {loading ? (
          <div role="status" className="flex items-center justify-center gap-2 py-6 text-[13px] text-slate-500">
            <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" /> Loading payments
          </div>
        ) : payments.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-3 py-7 text-center text-[13px] text-slate-500">
            No franchise fee payments recorded yet.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {payments.map((payment) => (
              <li key={payment.id} className="flex items-start justify-between gap-3 p-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-950 tabular-nums">{formatPaymentAmount(payment.amount)}</p>
                    <span className="rounded-[6px] bg-blue-50 px-2 py-0.5 text-xs font-medium text-[#1556ad]">{formatPaymentMode(payment.payment_mode)}</span>
                  </div>
                  <p className="text-xs text-slate-500 tabular-nums">{payment.payment_date}</p>
                  {payment.transaction_id && <p className="text-xs wrap-anywhere text-slate-600">Transaction ID · {payment.transaction_id}</p>}
                  {payment.bank_account && <p className="text-xs wrap-anywhere text-slate-600">Bank · {payment.bank_account}</p>}
                </div>
                <Button type="button" variant="ghost" size="icon" aria-label="Delete payment record" disabled={isPending} onClick={() => handleDeletePayment(payment.id)} className="size-9 shrink-0 cursor-pointer rounded-[9px] text-slate-500 hover:bg-rose-50 hover:text-rose-600 focus-visible:ring-rose-500">
                  <Trash2 aria-hidden="true" className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </SchoolFormSection>
    </div>
  )
}
