"use client"

import { useState, useEffect } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Check, CheckCircle2, Copy, CreditCard, Package, Printer, Receipt, Store, Truck, Zap,
} from "lucide-react"
import { updateOrderStatus, acceptOrderWithPricing, updatePaymentDetails } from "@/app/dashboard/student-kits/actions"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { schoolForm } from "@/components/school-form"
import { schoolClassName } from "@/lib/school-classes"

export interface KitOrder {
  id: string
  status: string
  organizations: { name: string } | null
  created_at: string
  payment_status: string
  transaction_id: string | null
  total_amount: number
  items: {
    id: string
    class_name: string
    quantity: number
    unit_price: number
    total_price: number
  }[]
}

const steps = [
  { id: 'PENDING', label: 'Ordered', icon: Package },
  { id: 'ACCEPTED', label: 'Invoice sent', icon: Receipt },
  { id: 'DISPATCHING', label: 'Dispatching', icon: Truck },
  { id: 'DELIVERED', label: 'Delivered', icon: CheckCircle2 },
]

const statusStyles: Record<string, string> = {
  PENDING: 'bg-amber-50 text-amber-800 ring-amber-200',
  ACCEPTED: 'bg-blue-50 text-blue-800 ring-blue-200',
  DISPATCHING: 'bg-violet-50 text-violet-800 ring-violet-200',
  DELIVERED: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  CANCELLED: 'bg-rose-50 text-rose-700 ring-rose-200',
}

export function KitOrderStatus({ status }: { status: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 text-[11px] leading-3 font-medium ring-1 ring-inset', statusStyles[status])}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {status[0]}{status.slice(1).toLowerCase()}
    </span>
  )
}

function KitOrderTimeline({ status }: { status: string }) {
  const current = Math.max(0, steps.findIndex(step => step.id === status))
  return (
    <aside className="col-start-2 row-start-1 flex flex-col justify-center border-l border-slate-100 bg-[#F8FBFF] px-2 py-3 @min-[390px]:px-3 @min-[540px]:row-start-2 @min-[650px]:px-5">
      <h4 className="mb-3 hidden text-xs font-semibold text-slate-700 @min-[390px]:block">Order timeline</h4>
      <ol aria-label="Order timeline">
        {steps.map(({ id, label, icon: Icon }, index) => {
          const done = index < current || status === 'DELIVERED'
          const active = index === current
          return (
            <li key={id} aria-current={active ? 'step' : undefined} className="relative flex items-center gap-1.5 pb-3 last:pb-0 @min-[390px]:gap-2.5">
              {index !== steps.length - 1 && (
                <span aria-hidden="true" className={cn('absolute inset-y-0 left-2.5 w-px @min-[390px]:left-3', index < current ? 'bg-emerald-300' : 'bg-slate-200')} />
              )}
              <span aria-hidden="true" className={cn(
                'relative grid size-5 shrink-0 place-items-center rounded-full border @min-[390px]:size-6',
                done ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : active ? 'border-[#1556ad] bg-[#1556ad] text-white ring-[3px] ring-blue-100'
                  : 'border-slate-200 bg-white text-slate-400'
              )}>
                {done ? <Check className="size-3.5" strokeWidth={2.5} /> : <Icon className="size-3 @min-[390px]:size-3.5" />}
              </span>
              <span className={cn('text-[10px] leading-4 font-medium wrap-anywhere @min-[390px]:text-xs', done ? 'text-emerald-800' : active ? 'font-semibold text-[#1556ad]' : 'text-slate-500')}>
                {label}
                {done && <span className="sr-only"> completed</span>}
              </span>
            </li>
          )
        })}
      </ol>
    </aside>
  )
}

const formatMoney = (amount: number) => `₹${Number(amount || 0).toLocaleString('en-IN')}`

export function KitOrderCard({ order, isAdmin = true, active = true }: { order: KitOrder; isAdmin?: boolean; active?: boolean }) {
  const [isUpdating, setIsUpdating] = useState(false)
  const [prices, setPrices] = useState<Record<string, number>>(() =>
    Object.fromEntries((order.items ?? []).map(item => [item.id, item.unit_price || 1500]))
  )
  const [transactionId, setTransactionId] = useState(order.transaction_id || "")
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleUpdateStatus = async (newStatus: string) => {
    setIsUpdating(true)
    try {
      await updateOrderStatus(order.id, newStatus)
      toast.success(`Order marked as ${newStatus}`)
    } catch (error: any) {
      toast.error(error.message || "Failed to update status")
    } finally {
      setIsUpdating(false)
    }
  }

  const handleAcceptPricing = async () => {
    setIsUpdating(true)
    try {
      let totalAmount = 0
      const itemPrices = order.items.map((item) => {
        const unitPrice = prices[item.id] || 0
        const totalPrice = unitPrice * item.quantity
        totalAmount += totalPrice
        return { id: item.id, unit_price: unitPrice, total_price: totalPrice }
      })

      await acceptOrderWithPricing(order.id, itemPrices, totalAmount)
      toast.success("Order accepted and invoice generated.")
    } catch (error: any) {
      toast.error(error.message || "Failed to accept order")
    } finally {
      setIsUpdating(false)
    }
  }

  const handleSubmitPayment = async () => {
    if (!transactionId.trim()) {
      toast.error("Please enter a transaction ID")
      return
    }
    setIsUpdating(true)
    try {
      await updatePaymentDetails(order.id, transactionId)
      toast.success("Payment details updated")
    } catch (error: any) {
      toast.error(error.message || "Failed to update payment details")
    } finally {
      setIsUpdating(false)
    }
  }

  const quickSetPrices = (amount: number) => {
    const newPrices = { ...prices }
    order.items?.forEach((item) => {
      newPrices[item.id] = amount
    })
    setPrices(newPrices)
    toast.success(`All items set to ₹${amount.toLocaleString('en-IN')}`)
  }

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    toast.success(`${label} copied to clipboard`)
  }

  const handlePrint = () => {
    const printContent = document.getElementById(`invoice-${order.id}`)
    if (printContent) {
      const originalContents = document.body.innerHTML
      document.body.innerHTML = printContent.innerHTML
      window.print()
      document.body.innerHTML = originalContents
      window.location.reload() // Reload to restore event listeners after innerHTML swap
    }
  }

  if (!active) return null

  const pending = order.status === 'PENDING'
  const cancelled = order.status === 'CANCELLED'
  const invoiced = !pending && !cancelled
  const showPricing = isAdmin && pending
  const canCancel = pending || (isAdmin && !cancelled && order.status !== 'DELIVERED')
  const isPaid = order.payment_status === 'PAID'
  const totalAmount = order.total_amount || 0
  const totalKits = order.items?.reduce((sum, item) => sum + item.quantity, 0) || 0
  const draftTotal = order.items?.reduce((sum, item) => sum + (prices[item.id] || 0) * item.quantity, 0) || 0

  return (
    <article aria-label={`Order ${order.id}`} className="@container min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-xs">
      <div className={cn('grid', !cancelled && 'grid-cols-[minmax(0,1fr)_100px] @min-[390px]:grid-cols-[minmax(0,1fr)_132px] @min-[650px]:grid-cols-[minmax(0,1fr)_180px]')}>
        <header className="flex min-w-0 flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 p-3 @min-[540px]:col-span-full @min-[540px]:px-5 @min-[540px]:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="hidden size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#1556ad] @min-[620px]:grid">
              <Store aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] leading-5 font-semibold tracking-[-0.025em] wrap-anywhere text-slate-950 @min-[540px]:text-[17px]">
                {order.organizations?.name || 'Unknown franchise'}
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
                <button
                  type="button"
                  onClick={() => copyToClipboard(order.id, 'Order ID')}
                  title="Copy order ID"
                  className="inline-flex cursor-pointer items-center gap-1 rounded font-mono text-[11px] text-[#1556ad] hover:underline focus-visible:outline-blue-600"
                >
                  #{order.id.slice(0, 8).toUpperCase()} <Copy aria-hidden="true" className="size-3" />
                </button>
                <time dateTime={order.created_at}>
                  {mounted ? new Date(order.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '…'}
                </time>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <KitOrderStatus status={order.status} />
            {invoiced && (
              <span className={cn('text-[11px] font-medium', isPaid ? 'text-emerald-700' : 'text-rose-700')}>
                {isPaid ? 'Paid' : 'Payment pending'}
              </span>
            )}
            {invoiced && (
              <Dialog open={isInvoiceOpen} onOpenChange={setIsInvoiceOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className={cn(schoolForm.secondary, 'h-8 gap-1.5 px-2.5 text-xs')}>
                    <Receipt className="size-3.5" />
                    Invoice
                  </Button>
                </DialogTrigger>
                <DialogContent className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden rounded-2xl border-slate-200 bg-white p-0 sm:max-w-[640px]">
                  <div id={`invoice-${order.id}`} className="min-h-0 overflow-y-auto bg-white p-4 pt-10 text-slate-900 sm:p-8 sm:pt-11 print:overflow-visible">
                    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-2xl font-black text-[#1556ad] mb-1">DHEERAJ PLAYSCHOOL</h2>
                        <DialogTitle className="text-sm font-medium text-slate-500">Student Kits Invoice</DialogTitle>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-lg mb-1">{order.organizations?.name}</p>
                        <p className="text-xs text-zinc-500">Order ID: #{order.id.slice(0, 8).toUpperCase()}</p>
                        <p className="text-xs text-zinc-500">Date: {mounted ? new Date(order.created_at).toLocaleDateString() : '...'}</p>
                        <Badge variant="outline" className={cn("mt-2 text-[10px]", isPaid ? "border-emerald-200 text-emerald-700 bg-emerald-50" : "border-rose-200 text-rose-700 bg-rose-50")}>
                          {isPaid ? 'PAID' : 'PAYMENT PENDING'}
                        </Badge>
                      </div>
                    </div>

                    <div className="mb-5 overflow-x-auto rounded-xl border border-slate-200 print:overflow-visible">
                      <table className="w-full text-sm">
                        <thead className="bg-zinc-50 border-b border-zinc-200">
                          <tr>
                            <th className="text-left px-2 py-2.5 sm:px-4 font-bold text-zinc-600 uppercase text-[10px] tracking-wider">Item Details</th>
                            <th className="text-center px-2 py-2.5 sm:px-4 font-bold text-zinc-600 uppercase text-[10px] tracking-wider">Qty</th>
                            <th className="text-right px-2 py-2.5 sm:px-4 font-bold text-zinc-600 uppercase text-[10px] tracking-wider">Unit Price</th>
                            <th className="text-right px-2 py-2.5 sm:px-4 font-bold text-zinc-600 uppercase text-[10px] tracking-wider">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {order.items?.map((item) => (
                            <tr key={item.id}>
                              <td className="px-2 py-2.5 sm:px-4 font-medium">{schoolClassName(item.class_name) ?? 'Former class'} Student Kit</td>
                              <td className="px-2 py-2.5 sm:px-4 text-center">{item.quantity}</td>
                              <td className="px-2 py-2.5 sm:px-4 text-right">₹{Number(item.unit_price).toLocaleString('en-IN')}</td>
                              <td className="px-2 py-2.5 sm:px-4 text-right font-semibold text-zinc-900">₹{Number(item.total_price).toLocaleString('en-IN')}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex justify-end mb-8">
                      <div className="w-64">
                        <div className="flex justify-between py-2 border-b border-zinc-100">
                          <span className="text-sm font-medium text-zinc-500">Subtotal</span>
                          <span className="text-sm font-semibold">₹{Number(totalAmount).toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between py-3">
                          <span className="text-base font-bold text-zinc-900">Total Amount</span>
                          <span className="text-lg font-black text-[#1556ad]">₹{Number(totalAmount).toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                    </div>

                    {isPaid && order.transaction_id && (
                      <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-lg">
                        <p className="text-sm font-semibold text-emerald-800 mb-1 flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4" /> Payment Completed
                        </p>
                        <p className="text-xs text-emerald-600">Transaction ID: <span className="font-mono bg-emerald-100 px-1.5 py-0.5 rounded">{order.transaction_id}</span></p>
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-200 p-3">
                    <Button variant="outline" className={schoolForm.secondary} onClick={() => setIsInvoiceOpen(false)}>Close</Button>
                    <Button onClick={handlePrint} className={schoolForm.primary}>
                      <Printer className="h-4 w-4" /> Print / Download PDF
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </header>

        <div className="col-span-full min-w-0 p-3 @min-[540px]:col-span-1 @min-[540px]:p-5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
              Order items
              <span className="rounded-[6px] bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
                {totalKits} {totalKits === 1 ? 'kit' : 'kits'}
              </span>
            </h4>
            {showPricing && (
              <Button type="button" variant="ghost" size="sm" onClick={() => quickSetPrices(1500)} className="h-7 cursor-pointer gap-1.5 rounded-[7px] bg-blue-50 px-2 text-xs font-medium text-[#1556ad] hover:bg-blue-100 hover:text-blue-900 focus-visible:ring-blue-600">
                <Zap aria-hidden="true" className="size-3.5" /> Quick set ₹1,500
              </Button>
            )}
          </div>

          <div className="max-h-[max(10rem,calc(100dvh-37rem))] overflow-auto rounded-[10px] border border-slate-200 [scrollbar-color:#cbd5e1_transparent] [scrollbar-width:thin]">
            <table aria-label="Order items" className="w-full text-left text-xs tabular-nums @min-[650px]:text-[13px]">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] text-slate-600">
                <tr>
                  <th className="px-2.5 py-2 font-medium @min-[650px]:px-3">Class</th>
                  <th className="px-1.5 py-2 text-center font-medium">Qty</th>
                  {(showPricing || !pending) && (
                    <th className="hidden px-2.5 py-2 text-right font-medium @min-[450px]:table-cell">Unit price</th>
                  )}
                  <th className="px-2.5 py-2 text-right font-medium">
                    {showPricing ? <><span className="@min-[450px]:hidden">Unit price</span><span className="hidden @min-[450px]:inline">Subtotal</span></> : 'Subtotal'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items?.map(item => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="px-2.5 py-2.5 font-medium wrap-anywhere @min-[650px]:px-3">{schoolClassName(item.class_name) ?? 'Former class'}</td>
                    <td className="px-1.5 py-2 text-center text-slate-600">{item.quantity}</td>
                    {showPricing ? (
                      <td className="px-2 py-1.5 text-right">
                        <div className="relative ml-auto w-[90px] @min-[650px]:w-28">
                          <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-xs text-slate-500">₹</span>
                          <Input
                            type="number"
                            aria-label={`Unit price for ${schoolClassName(item.class_name) ?? 'former class'} in rupees`}
                            className={cn(schoolForm.control, 'h-8 rounded-[7px] py-1 pr-1 pl-5 text-sm font-medium tabular-nums')}
                            value={prices[item.id] || ''}
                            onChange={event => setPrices({ ...prices, [item.id]: parseFloat(event.target.value) || 0 })}
                          />
                        </div>
                      </td>
                    ) : !pending && (
                      <td className="hidden px-2.5 py-2 text-right text-slate-600 @min-[450px]:table-cell">{formatMoney(item.unit_price)}</td>
                    )}
                    <td className={cn('px-2.5 py-2 text-right font-medium wrap-anywhere', showPricing && 'hidden @min-[450px]:table-cell')}>
                      {showPricing ? formatMoney((prices[item.id] || 0) * item.quantity) : pending ? 'Pending' : formatMoney(item.total_price)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(showPricing || !pending) && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-1 text-xs font-medium text-slate-500">
              {showPricing ? 'Invoice total' : 'Total value'}
              <span className="text-[17px] font-semibold tracking-tight wrap-anywhere text-slate-950 tabular-nums">
                {formatMoney(showPricing ? draftTotal : totalAmount)}
              </span>
            </div>
          )}
        </div>
        {!cancelled && <KitOrderTimeline status={order.status} />}
      </div>

      {invoiced && (
        <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 px-3 py-3 @min-[540px]:px-5">
          {isPaid ? (
            <>
              <span className="flex items-center gap-2 text-[13px] font-medium text-emerald-700">
                <CheckCircle2 aria-hidden="true" className="size-4" /> Payment received
              </span>
              {order.transaction_id && (
                <button
                  type="button"
                  aria-label={`Copy transaction ID ${order.transaction_id}`}
                  title="Copy transaction ID"
                  onClick={() => copyToClipboard(order.transaction_id!, 'Transaction ID')}
                  className="flex max-w-full min-w-0 cursor-pointer items-center gap-2 rounded-[7px] bg-slate-50 px-2 py-1.5 font-mono text-xs wrap-anywhere text-slate-600 hover:bg-blue-50 hover:text-[#1556ad] focus-visible:outline-blue-600"
                >
                  {order.transaction_id} <Copy aria-hidden="true" className="size-3.5 shrink-0" />
                </button>
              )}
            </>
          ) : (
            <>
              <Label htmlFor={`transaction-${order.id}`} className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <CreditCard aria-hidden="true" className="size-4 text-slate-500" />
                Transaction ID
              </Label>
              <Input
                id={`transaction-${order.id}`}
                placeholder="e.g. UTR number"
                value={transactionId}
                onChange={event => setTransactionId(event.target.value)}
                className={cn(schoolForm.control, 'h-9 min-w-36 flex-1 @min-[540px]:max-w-[280px]')}
              />
              <Button
                className={cn(schoolForm.secondary, 'h-9 px-3 text-xs text-[#1556ad] hover:bg-blue-50 hover:text-blue-800')}
                disabled={isUpdating || !transactionId.trim()}
                onClick={handleSubmitPayment}
              >
                Submit payment
              </Button>
            </>
          )}
        </div>
      )}

      {canCancel && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-3 py-3 @min-[540px]:px-5">
          <Button
            type="button"
            onClick={() => handleUpdateStatus('CANCELLED')}
            disabled={isUpdating}
            variant="ghost"
            className="h-9 cursor-pointer rounded-[8px] px-2.5 text-xs text-rose-700 hover:bg-rose-50 hover:text-rose-800 focus-visible:ring-rose-600"
          >
            Cancel order
          </Button>
          {showPricing && (
            <Button type="button" onClick={handleAcceptPricing} disabled={isUpdating} className={cn(schoolForm.primary, 'h-auto min-h-9 max-w-full px-2 text-xs whitespace-normal @min-[360px]:px-3')}>
              <Receipt aria-hidden="true" className="size-4" /> Accept &amp; generate invoice
            </Button>
          )}
          {isAdmin && order.status === 'ACCEPTED' && (
            <Button type="button" onClick={() => handleUpdateStatus('DISPATCHING')} disabled={isUpdating} className={cn(schoolForm.primary, 'h-9 px-3 text-xs')}>
              <Truck aria-hidden="true" className="size-4" /> Mark as dispatching
            </Button>
          )}
          {isAdmin && order.status === 'DISPATCHING' && (
            <Button type="button" onClick={() => handleUpdateStatus('DELIVERED')} disabled={isUpdating} className={cn(schoolForm.primary, 'h-9 px-3 text-xs')}>
              <CheckCircle2 aria-hidden="true" className="size-4" /> Mark as delivered
            </Button>
          )}
        </div>
      )}
    </article>
  )
}
