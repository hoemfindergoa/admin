'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { Banknote, Loader2, Plus, Trash2 } from 'lucide-react'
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
    <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-900"><Banknote className="h-4 w-4 text-slate-500" />Franchise fee payments</h3>
          <p className="mt-1 text-xs leading-5 text-slate-500">Record each payment separately and keep its transaction details.</p>
        </div>
        <div className="text-right">
          <p className="text-xs font-medium text-slate-500">Total received</p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums tracking-tight text-slate-900">{formatPaymentAmount(totalPaid)}</p>
        </div>
      </div>

      {loadError && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm leading-5 text-amber-800">{loadError}</p>}

      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
        <form ref={formRef} onSubmit={handleAddPayment} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor={`fee-payment-date-${orgId}`} className="text-sm font-medium text-slate-700">Payment date</Label>
              <Input id={`fee-payment-date-${orgId}`} name="payment_date" type="date" required disabled={isPending} className="h-10 bg-white" />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor={`fee-payment-amount-${orgId}`} className="text-sm font-medium text-slate-700">Amount</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">₹</span>
                <Input id={`fee-payment-amount-${orgId}`} name="amount" type="number" min="0.01" step="0.01" required disabled={isPending} className="h-10 bg-white pl-7" />
              </div>
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor={`fee-payment-mode-${orgId}`} className="text-sm font-medium text-slate-700">Payment mode</Label>
              <Select name="payment_mode" value={paymentMode} onValueChange={setPaymentMode} disabled={isPending}>
                <SelectTrigger id={`fee-payment-mode-${orgId}`} className="h-10 bg-white"><SelectValue placeholder="Select payment mode" /></SelectTrigger>
                <SelectContent>
                  {FRANCHISE_PAYMENT_MODES.map((mode) => <SelectItem key={mode.value} value={mode.value}>{mode.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor={`fee-payment-transaction-${orgId}`} className="text-sm font-medium text-slate-700">Transaction ID <span className="font-normal text-slate-400">(optional)</span></Label>
              <Input id={`fee-payment-transaction-${orgId}`} name="transaction_id" maxLength={120} disabled={isPending} className="h-10 bg-white" />
            </div>
            <div className="min-w-0 space-y-1.5 sm:col-span-2">
              <Label htmlFor={`fee-payment-bank-${orgId}`} className="text-sm font-medium text-slate-700">Bank account <span className="font-normal text-slate-400">(optional)</span></Label>
              <Input id={`fee-payment-bank-${orgId}`} name="bank_account" maxLength={160} placeholder="Bank name or account reference" disabled={isPending} className="h-10 bg-white" />
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={isPending || !paymentMode} className="h-10 gap-2 rounded-lg bg-slate-900 px-4 text-white hover:bg-slate-800">
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add payment
            </Button>
          </div>
        </form>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-sm font-semibold text-slate-800">Payment history</h4>
          <span className="badge badge-sm badge-ghost">{payments.length} {payments.length === 1 ? 'payment' : 'payments'}</span>
        </div>
        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 py-6 text-sm text-slate-500"><span className="loading loading-spinner loading-sm text-slate-500" />Loading payments</div>
        ) : payments.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 px-3 py-6 text-center text-sm text-slate-500">No franchise fee payments recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {payments.map((payment) => (
              <div key={payment.id} className="flex items-start justify-between gap-3 p-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold tabular-nums text-slate-900">{formatPaymentAmount(payment.amount)}</p>
                    <span className="badge badge-sm badge-soft badge-primary">{formatPaymentMode(payment.payment_mode)}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{payment.payment_date}</p>
                  {payment.transaction_id && <p className="mt-1 break-all text-xs text-slate-600">Transaction: {payment.transaction_id}</p>}
                  {payment.bank_account && <p className="mt-1 break-words text-xs text-slate-600">Bank: {payment.bank_account}</p>}
                </div>
                <Button type="button" variant="ghost" size="icon" aria-label="Delete payment record" disabled={isPending} onClick={() => handleDeletePayment(payment.id)} className="h-9 w-9 shrink-0 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
