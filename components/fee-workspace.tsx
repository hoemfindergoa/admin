'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Banknote, Calendar, ChevronRight, FileText, IndianRupee, Plus, Receipt, Search, Users, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SchoolDashboardSurface, SchoolPageHeader } from '@/components/school-dashboard-surface'
import { schoolForm } from '@/components/school-form'
import { FeePlanSheet, PaymentSheet, ReceiptDialog } from '@/components/fee-sheets'
import {
  firstMonth, frequencies, money, monthLabel, paise, paymentLabel, paymentMethods,
  paymentsByStudent, studentBill, type FeeData, type FeePayment, type FeePlan, type FeeStudent,
} from '@/lib/school-fees'
import { cn } from '@/lib/utils'

const tabs = [
  { id: 'collect', title: 'Collect fees', icon: Users },
  { id: 'history', title: 'Payment history', icon: Receipt },
  { id: 'plans', title: 'Fee plans', icon: FileText },
] as const
type Tab = typeof tabs[number]['id']
type Props = FeeData & { orgId: string; orgName: string; today: string }

const panel = 'min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs'
const toolbar = 'flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/60 p-3 @min-[660px]:px-5'
const filter = cn(schoolForm.control, 'max-w-full flex-1 cursor-pointer border px-2 text-[13px] @min-[660px]:flex-none @min-[660px]:px-3')
const row = 'grid w-full cursor-pointer items-center gap-x-4 gap-y-2 border-b border-slate-100 px-4 py-3 text-left text-[13px] transition-colors last:border-0 hover:bg-blue-50/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 @min-[660px]:px-5'
const studentGrid = 'grid-cols-3 @min-[800px]:grid-cols-[minmax(180px,2fr)_1fr_1fr_1fr_100px_110px]'
const historyGrid = 'grid-cols-2 @min-[800px]:grid-cols-[minmax(200px,2fr)_1.25fr_1.25fr_1fr_1fr_92px]'
const heading = 'hidden items-center gap-x-4 border-b border-slate-100 px-5 py-2.5 text-xs font-medium text-slate-500 @min-[800px]:grid'
const tones = {
  Paid: 'bg-emerald-50 text-emerald-800', Partial: 'bg-amber-50 text-amber-800', Unpaid: 'bg-rose-50 text-rose-700',
  'No fee set': 'bg-slate-100 text-slate-600', Recorded: 'bg-blue-50 text-[#1556ad]', Overpaid: 'bg-violet-50 text-violet-800',
}
const notices = {
  unavailable: 'The payment ledger is unavailable. Set up the financial ledger in schema_school_management.sql, then apply schema_fees_update.sql.',
  legacy: 'This school has a basic payment ledger. You can record payments and print receipts. Apply schema_fees_update.sql to track billing months and balances.',
  payments: 'You can record payments by month. Apply the latest schema_fees_update.sql to set up fee plans and calculate balances.',
  full: '',
}

export function FeeWorkspace({ orgId, orgName, today, students, classes, assignments, mode, canEndPlans, payments, plans }: Props) {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('collect')
  const [month, setMonth] = useState(today.slice(0, 7))
  const [query, setQuery] = useState('')
  const [classId, setClassId] = useState('')
  const [status, setStatus] = useState('')
  const [method, setMethod] = useState('')
  const [historyMonth, setHistoryMonth] = useState('')
  const [student, setStudent] = useState<FeeStudent | null>(null)
  const [plan, setPlan] = useState<'new' | FeePlan | null>(null)
  const [receipt, setReceipt] = useState<FeePayment | null>(null)

  const legacy = mode === 'legacy'
  const ready = mode !== 'unavailable'
  const plansEnabled = mode === 'full'
  const classNames = useMemo(() => new Map(classes.map(item => [item.id, item.name])), [classes])
  const byStudent = useMemo(() => new Map(students.map(item => [item.id, item])), [students])
  const grouped = useMemo(() => paymentsByStudent(payments), [payments])
  const bills = useMemo(() => students.map(item => ({
    student: item,
    bill: studentBill(item, month, plans, assignments, grouped.get(item.id) ?? []),
  })), [students, month, plans, assignments, grouped])

  const term = query.trim().toLowerCase()
  const matches = (item?: FeeStudent) => !term || [item?.student_name, item?.admission_number]
    .some(value => value?.toLowerCase().includes(term))
  const results = bills.filter(({ student: item, bill }) =>
    matches(item) && (!classId || item.class_id === classId) && (!status || bill.status === status))
  const history = payments.filter(item =>
    (!method || item.payment_method === method) &&
    (!historyMonth || (item.for_month || 'none') === historyMonth) &&
    (matches(byStudent.get(item.student_id)) || item.reference_number?.toLowerCase().includes(term) || item.id.includes(term)))
  const totals = results.reduce((sum, { bill }) => ({
    scheduled: sum.scheduled + bill.scheduled, paid: sum.paid + bill.paid, balance: sum.balance + bill.balance,
  }), { scheduled: 0, paid: 0, balance: 0 })
  const hasCharges = results.some(r => r.bill.items.length)
  const metrics = [
    { label: 'Students', value: results.length, icon: Users, tone: 'bg-blue-50 text-[#1556ad]' },
    { label: 'Fees scheduled', value: hasCharges ? money(totals.scheduled) : '—', icon: Calendar, tone: 'bg-violet-50 text-violet-700' },
    { label: legacy ? 'Received · all time' : 'Paid for month', value: legacy ? money(results.reduce((sum, entry) => sum + (grouped.get(entry.student.id) ?? []).reduce((acc, p) => acc + paise(p.amount), 0), 0)) : money(totals.paid), icon: Banknote, tone: 'bg-emerald-50 text-emerald-700' },
    { label: 'Outstanding', value: hasCharges ? money(totals.balance) : '—', icon: Wallet, tone: 'bg-amber-50 text-amber-800' },
  ]

  const newPlan = (
    <Button className={cn(schoolForm.primary, 'h-9 shrink-0 px-3 text-xs')} onClick={() => setPlan('new')}>
      <Plus className="size-4" aria-hidden="true" /> Add fee plan
    </Button>
  )
  const search = (
    <div className="relative min-w-0 basis-full @min-[660px]:flex-1">
      <Search aria-hidden="true" className="pointer-events-none absolute top-3 left-3 size-4 text-slate-400" />
      <Input aria-label="Search fees" type="search" value={query} onChange={e => setQuery(e.target.value)}
        placeholder={tab === 'history' ? 'Student, admission no. or reference' : 'Name or admission number'}
        className={cn(schoolForm.control, 'pl-9')} />
    </div>
  )
  function identity(item?: FeeStudent) {
    return (
      <span className="col-span-full min-w-0 @min-[800px]:col-span-1">
        <span className="block truncate font-semibold text-slate-900">{item?.student_name ?? 'Student unavailable'}</span>
        <span className="mt-0.5 block truncate text-xs text-slate-500">
          {item && [classNames.get(item.class_id), item.admission_number && '#' + item.admission_number, item.status !== 'ACTIVE' && item.status].filter(Boolean).join(' · ')}
        </span>
      </span>
    )
  }

  return (
    <SchoolDashboardSurface compact franchise>
      <div className={panel}>
        <SchoolPageHeader scene="savings" title="Fees">
          {tab === 'collect' ? (legacy ? 'All recorded payments' : `Student balances for ${monthLabel(month)}`)
            : tab === 'history' ? 'Find payments and print receipts.' : 'Set monthly, yearly or one-time fees.'}
        </SchoolPageHeader>
        {tab === 'collect' && ready && (
          <dl className="grid grid-cols-2 gap-px border-t border-slate-200 bg-slate-100 @min-[700px]:grid-cols-4">
            {metrics.map(({ label, value, icon: Icon, tone }) => (
              <div key={label} className="min-w-0 bg-white px-4 py-3 @min-[660px]:px-5">
                <dt className="flex items-center gap-2 text-xs font-medium text-slate-600">
                  <Icon aria-hidden="true" className={cn('hidden size-6 shrink-0 rounded-lg p-1 @min-[410px]:block', tone)} />{label}
                </dt>
                <dd className="mt-1.5 text-xl font-semibold tracking-tight wrap-anywhere tabular-nums @min-[660px]:text-2xl">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {notices[mode] && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-[13px] leading-5 text-amber-900">{notices[mode]}</p>}
      {ready && (
        <div className={cn(panel, 'text-slate-700 tabular-nums')}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 @min-[660px]:px-5">
            <div role="group" aria-label="Fee views" className="flex flex-wrap items-center gap-1">
              {tabs.filter(t => t.id !== 'plans' || plansEnabled).map(({ id, title, icon: Icon }) => (
                <button key={id} type="button" aria-pressed={tab === id} onClick={() => { setTab(id); setQuery('') }}
                  aria-label={title}
                  className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[9px] px-2 text-[13px] font-medium transition-colors hover:bg-slate-50 focus-visible:outline-blue-600 aria-pressed:bg-[#eaf2ff] aria-pressed:font-semibold aria-pressed:text-[#114f9e] @min-[420px]:px-3">
                  <Icon className="hidden size-4 @min-[460px]:block" aria-hidden="true" />
                  <span className="hidden @min-[360px]:inline">{title}</span>
                  <span className="@min-[360px]:hidden">{id === 'collect' ? 'Collect' : id === 'history' ? 'History' : 'Fee plans'}</span>
                </button>
              ))}
            </div>
            {tab === 'collect' && !legacy && (
              <label className="flex max-w-full flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
                Billing month
                <Input aria-label="Billing month" className={cn(schoolForm.control, 'h-9 w-auto max-w-full text-[13px]')} type="month" value={month}
                  onChange={e => { if (e.target.value) setMonth(e.target.value) }} />
              </label>
            )}
            {tab === 'plans' && newPlan}
          </div>

          {tab === 'collect' && (
            <>
              {plansEnabled && plans.length === 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100 bg-blue-50/50 px-5 py-3 text-[13px] leading-5">
                  <div>
                    <p className="font-semibold text-[#10468f]">Set up a fee to see outstanding balances.</p>
                    <p>You can also select a student below to record a payment without a plan.</p>
                  </div>
                  {newPlan}
                </div>
              )}
              <div className={toolbar}>
                {search}
                <select aria-label="Filter by class" value={classId} onChange={e => setClassId(e.target.value)} className={filter}>
                  <option value="">All classes</option>
                  {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                {plansEnabled && (
                  <select aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)} className={filter}>
                    <option value="">All statuses</option>
                    {Object.keys(tones).map(s => <option key={s}>{s}</option>)}
                  </select>
                )}
                {(query || classId || status) && (
                  <button className="cursor-pointer px-2 py-2 text-xs font-semibold text-[#1556ad]" onClick={() => { setQuery(''); setClassId(''); setStatus('') }}>Clear filters</button>
                )}
              </div>
              <div className={cn(heading, studentGrid)}>
                <span>Student / Class</span><span>Scheduled</span><span>{legacy ? 'Paid · all time' : 'Paid'}</span><span>Balance</span><span>Status</span><span />
              </div>
              {results.map(({ student: item, bill }) => {
                const scheduled = bill.items.length > 0
                const paid = legacy ? (grouped.get(item.id) ?? []).reduce((sum, p) => sum + paise(p.amount), 0) : bill.paid
                const badge = legacy ? (paid ? 'Recorded' : 'No fee set') : bill.status
                return (
                  <button key={item.id} type="button" aria-haspopup="dialog" onClick={() => setStudent(item)} className={cn(row, studentGrid)}>
                    {identity(item)}
                    <span><span className="block text-xs text-slate-500 @min-[800px]:hidden">Scheduled</span>{scheduled ? money(bill.scheduled) : '—'}</span>
                    <span className="text-emerald-700"><span className="block text-xs text-slate-500 @min-[800px]:hidden">Paid</span>{money(paid)}</span>
                    <span className={cn('font-semibold', bill.balance && 'text-amber-800')}><span className="block text-xs font-normal text-slate-500 @min-[800px]:hidden">Balance</span>{scheduled ? money(bill.balance) : '—'}</span>
                    <span className={cn('w-fit rounded-full px-2.5 py-1 text-xs font-medium', tones[badge])}>{badge}</span>
                    <span className="col-span-2 inline-flex items-center justify-end gap-1 text-xs font-semibold text-[#1556ad] @min-[800px]:col-span-1">
                      {scheduled && !bill.balance ? 'View details' : 'Collect fee'} <ChevronRight aria-hidden="true" className="size-4" />
                    </span>
                  </button>
                )
              })}
              {!results.length && <Empty message={students.length ? 'No students match these filters.' : 'Add students to this school to start recording fees.'} />}
            </>
          )}

          {tab === 'history' && (
            <>
              <div className={toolbar}>
                {search}
                <select aria-label="Payment method" className={filter} value={method} onChange={e => setMethod(e.target.value)}>
                  <option value="">All methods</option>
                  {Object.entries(paymentMethods).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                {!legacy && (
                  <select aria-label="History billing month" className={filter} value={historyMonth} onChange={e => setHistoryMonth(e.target.value)}>
                    <option value="">All billing months</option>
                    {Array.from(new Set(payments.map(p => p.for_month || 'none'))).sort().reverse().map(m => (
                      <option key={m} value={m}>{monthLabel(m)}</option>
                    ))}
                  </select>
                )}
              </div>
              <p className="border-b border-slate-100 px-5 py-3 text-[13px]">
                {history.length} {history.length === 1 ? 'payment' : 'payments'} · <strong className="font-semibold text-emerald-700">{money(history.reduce((sum, p) => sum + paise(p.amount), 0))} received</strong>
              </p>
              <div className={cn(heading, historyGrid)}>
                <span>Student / Class</span><span>Received on</span><span>For</span><span>Method</span><span>Amount</span><span />
              </div>
              {history.map(payment => (
                <button key={payment.id} type="button" aria-haspopup="dialog" className={cn(row, historyGrid)} onClick={() => setReceipt(payment)}>
                  {identity(byStudent.get(payment.student_id))}
                  <span>{payment.payment_date}</span>
                  <span>{monthLabel(payment.for_month)}</span>
                  <span>{paymentLabel(payment.payment_method)}<span className="block truncate text-xs text-slate-500">{payment.reference_number}</span></span>
                  <span className="font-semibold text-emerald-700">{money(paise(payment.amount))}</span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1556ad]"><Receipt aria-hidden="true" className="size-4" /> Receipt</span>
                </button>
              ))}
              {!history.length && <Empty message={payments.length ? 'No payments match these filters.' : 'Your saved payments will appear here.'} />}
            </>
          )}

          {tab === 'plans' && (
            <>
              <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3 text-[13px] leading-5">
                Balances use each active student’s current class and admission month. School and class fees add up. Each payment reduces the total for its billing month.
                {!canEndPlans && <p className="mt-1 text-amber-800">Apply the latest schema_fees_update.sql to set end dates and enable demand drafts.</p>}
              </div>
              {plans.map(item => (
                <div key={item.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-slate-100 px-5 py-4 text-[13px] last:border-0">
                  <div className="min-w-0 flex-1 basis-48">
                    <h3 className="font-semibold wrap-anywhere text-slate-900">{item.name}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.target_type === 'ALL' ? 'All classes' : item.target_type === 'CLASS' ? classNames.get(item.target_class_id ?? '') ?? 'Former class' : 'Assigned students'}
                      {' · '}{frequencies[item.frequency as keyof typeof frequencies] ?? item.frequency}
                    </p>
                  </div>
                  <div className="min-w-40">
                    <p className="font-semibold text-slate-900">{money(paise(item.amount))}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.frequency !== 'ONCE' && 'From '}{monthLabel(firstMonth(item))}
                      {item.end_date && ` through ${monthLabel(item.end_date.slice(0, 7))}`}
                    </p>
                  </div>
                  {canEndPlans && !item.end_date && item.frequency !== 'ONCE' && (
                    <Button size="sm" variant="outline" className={cn(schoolForm.secondary, 'h-8 text-xs')} onClick={() => setPlan(item)}>Set end month</Button>
                  )}
                </div>
              ))}
              {!plans.length && <Empty message="Add your first fee plan for a class or the entire school." />}
            </>
          )}
        </div>
      )}
      {student && (
        <PaymentSheet orgId={orgId} student={student} className={classNames.get(student.class_id)} today={today} supportsDrafts={canEndPlans}
          month={month} mode={mode} plans={plans} assignments={assignments} payments={grouped.get(student.id) ?? []}
          onClose={() => setStudent(null)} onReceipt={setReceipt}
          onSaved={saved => {
            setStudent(null)
            if (saved.for_month && saved.for_month !== 'arrears') setMonth(saved.for_month)
            setStatus('')
            setReceipt(saved)
            router.refresh()
          }} />
      )}
      {plan && (
        <FeePlanSheet orgId={orgId} plan={plan} classes={classes} month={month} today={today} initialClass={classId}
          onClose={() => setPlan(null)}
          onSaved={saved => {
            if (plan === 'new') {
              setMonth(firstMonth(saved))
              setClassId(saved.target_class_id ?? '')
              setQuery('')
              setStatus('')
              setTab('collect')
            }
            toast.success(plan === 'new' ? 'Fee plan saved.' : 'End month saved.')
            setPlan(null)
            router.refresh()
          }} />
      )}
      {receipt && <ReceiptDialog orgName={orgName} student={byStudent.get(receipt.student_id)} payment={receipt} onClose={() => setReceipt(null)} />}
    </SchoolDashboardSurface>
  )
}

function Empty({ message }: { message: string }) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-3 p-6 text-center text-[13px] text-slate-500">
      <IndianRupee aria-hidden="true" className="size-10 rounded-xl bg-blue-50 p-2 text-[#4375b6]" />
      {message}
    </div>
  )
}
