'use client'

import { useState, useTransition } from 'react'
import {
  Banknote, CalendarDays, Clock, Download, FileText, History, Landmark,
  LayoutDashboard, Pencil, Settings, Users, Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { type getPayrollData, updateStaffCompensation, updatePayrollSettings, runPayroll } from '@/app/dashboard/[orgId]/payroll/actions'
import { SchoolDashboardSurface } from '@/components/school-dashboard-surface'
import { directory, PersonAvatar } from '@/components/school-directory'
import { schoolForm, SchoolFormSection, SchoolSheetContent, SchoolSheetFooter } from '@/components/school-form'
import { OperationsEmpty, OperationsHeader, OperationsMetrics, operationsPanel, PanelHeading } from '@/components/school-operations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Sheet, SheetClose } from '@/components/ui/sheet'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { schoolDateLabel } from '@/lib/school-date'
import { cn } from '@/lib/utils'

type Payroll = Awaited<ReturnType<typeof getPayrollData>>
type Employee = Payroll['staff'][number]
const tabs = [
  { value: 'overview', label: 'Overview', icon: LayoutDashboard },
  { value: 'staff', label: 'Staff salaries', icon: Users },
  { value: 'runs', label: 'Pay runs', icon: History },
  { value: 'taxes', label: 'Taxes & settings', icon: Settings },
]

const salaryGrid = '@min-[900px]:grid-cols-[minmax(160px,1.5fr)_repeat(4,minmax(90px,1fr))_74px]'
const ruleOptions = [['state', 'State default (auto)'], ['fixed', 'Fixed amount'], ['none', 'Not applicable']] as const
const taxRegimes = [['new', 'New tax regime'], ['old', 'Old tax regime']] as const

export function PayrollWorkspace({ orgId, data }: { orgId: string; data: Payroll }) {
  const [activeTab, setActiveTab] = useState('overview')
  const [selectedStaff, setSelectedStaff] = useState<Employee | null>(null)
  const [isStaffSheetOpen, setIsStaffSheetOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  const handleRunPayroll = () => {
    startTransition(async () => {
      try {
        await runPayroll(orgId)
        toast.success('Payroll run completed successfully. Slips have been generated.')
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Could not run payroll.')
      }
    })
  }

  const handleSyncBank = () => {
    toast.success('Bank sync preview complete. No bank data was transferred.')
  }

  function saveSettings(formData: FormData) {
    const pfPercentage = Number(formData.get('pfPercentage')) || 12
    const ptRule = String(formData.get('ptRule') || 'state')
    startTransition(async () => {
      try {
        await updatePayrollSettings(orgId, { pfPercentage, ptRule })
        toast.success('Settings saved successfully.')
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Could not save settings.')
      }
    })
  }

  function saveCompensation(formData: FormData) {
    if (!selectedStaff) return
    const baseSalary = Number(formData.get('baseSalary')) || 0
    const allowances = Number(formData.get('allowances')) || 0
    const deductions = Number(formData.get('deductions')) || 0
    const bankAccount = String(formData.get('bankAccount') || '')
    const taxRegime = String(formData.get('taxRegime') || 'new')
    startTransition(async () => {
      try {
        await updateStaffCompensation(orgId, selectedStaff.id, { baseSalary, allowances, deductions, bankAccount, taxRegime })
        toast.success('Compensation updated successfully.')
        setIsStaffSheetOpen(false)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Could not update compensation.')
      }
    })
  }

  return (
    <SchoolDashboardSurface compact franchise>
      <OperationsHeader scene="payroll" title="Payroll">Staff salaries, pay runs and tax settings</OperationsHeader>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="min-w-0 space-y-4">
        <div className={operationsPanel}>
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 @min-[660px]:px-4">
            <TabsList aria-label="Payroll views" className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 @min-[540px]:flex @min-[540px]:w-auto">
              {tabs.map(({ value, label, icon: Icon }) => (
                <TabsTrigger key={value} value={value}
                  className="h-8 cursor-pointer gap-1.5 rounded-lg px-2 text-xs text-slate-600 hover:text-slate-900 focus-visible:ring-blue-500 aria-selected:text-[#1556ad] data-[state=active]:bg-card data-[state=active]:shadow-xs @min-[540px]:px-3 @min-[540px]:text-[13px]">
                  <Icon aria-hidden="true" className="hidden size-4 @min-[440px]:block" />{label}
                </TabsTrigger>
              ))}
            </TabsList>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={handleSyncBank} disabled={isPending} className={cn(directory.secondary, 'px-2 text-xs @min-[380px]:px-3 @min-[380px]:text-[13px]')}
                title="Preview only. Bank integration is not connected.">
                <Landmark className="hidden size-4 @min-[380px]:block" />Sync bank <span className="text-[11px] text-slate-500">(preview)</span>
              </Button>
              <Button onClick={handleRunPayroll} disabled={isPending} className={cn(directory.primary, 'px-2 text-xs @min-[380px]:px-3 @min-[380px]:text-[13px]')}>
                <Banknote className="size-4" />Run payroll
              </Button>
            </div>
          </div>
          {activeTab === 'overview' && (
            <OperationsMetrics metrics={[
              { label: 'Total payroll (Oct)', value: '₹1,16,500', detail: '+2.1% from last month', icon: Banknote, tone: 'blue', sample: true },
              { label: 'Next run date', value: '31 Oct 2026', detail: 'Draft mode', icon: CalendarDays, tone: 'violet', sample: true },
              { label: 'Pending payouts', value: '0', detail: 'All clear', icon: Clock, tone: 'amber', sample: true },
              { label: 'Staff', value: data.staff.length, detail: 'Registered on payroll', icon: Users, tone: 'green' },
            ]} />
          )}
        </div>
        <TabsContent value="overview">
          <RunList data={data} />
        </TabsContent>

        <TabsContent value="staff" className={operationsPanel}>
          <PanelHeading title="Staff salaries" icon={Users} tone="green" trailing={<span className={directory.tag}>{data.staff.length} staff</span>} />
          {!data.staff.length ? (
            <OperationsEmpty icon={Users} title="No staff on payroll">Staff profiles will appear here when available.</OperationsEmpty>
          ) : (
            <div className={cn(directory.heading, salaryGrid)}>
              <span>Employee</span>
              {['Base salary', 'Allowances', 'Deductions', 'Net salary', 'Actions'].map(label => (
                <span key={label} className="text-right">{label}</span>
              ))}
            </div>
          )}
          {data.staff.map(employee => (
            <div key={employee.id} className={cn(directory.row, salaryGrid, 'grid-cols-2 @min-[570px]:grid-cols-4')}>
              <div className="col-span-full flex min-w-0 items-center gap-2.5 @min-[900px]:col-span-1">
                <PersonAvatar name={employee.name} />
                <div className="min-w-0">
                  <h3 className="font-semibold wrap-anywhere text-slate-900">{employee.name}</h3>
                  <p className="text-xs text-slate-500 capitalize">{employee.role.toLowerCase().replaceAll('_', ' ')}</p>
                </div>
              </div>
              <SalaryValue label="Base salary" amount={employee.baseSalary} />
              <SalaryValue label="Allowances" amount={employee.allowances} sign="+" />
              <SalaryValue label="Deductions" amount={employee.deductions} sign="-" />
              <SalaryValue label="Net salary" amount={employee.netSalary} net />
              <Button type="button" variant="outline" aria-label={`Edit compensation for ${employee.name}`}
                className={cn(directory.secondary, 'col-span-full h-8 justify-self-start px-2.5 text-xs text-[#1556ad] @min-[900px]:col-span-1 @min-[900px]:justify-self-end')}
                onClick={() => { setSelectedStaff(employee); setIsStaffSheetOpen(true) }}>
                <Pencil className="size-3.5" />Edit
              </Button>
            </div>
          ))}
        </TabsContent>

        <TabsContent value="runs">
          <RunList data={data} history />
        </TabsContent>

        <TabsContent value="taxes" className={operationsPanel}>
          <PanelHeading title="Tax & statutory settings" icon={Settings} tone="violet" />
          <form action={saveSettings}>
            <div className="grid min-w-0 gap-4 px-4 py-5 @min-[540px]:grid-cols-2 @min-[660px]:px-5">
              <div className={schoolForm.field}>
                <Label htmlFor="pfPercentage" className={schoolForm.label}>PF deduction (%)</Label>
                <Input id="pfPercentage" name="pfPercentage" type="number" step="0.01"
                  className={schoolForm.control} defaultValue={data.settings?.pf_percentage || '12'} />
              </div>
              <PayrollSelect label="Professional tax setup" name="ptRule" value={data.settings?.pt_rule || 'state'} options={ruleOptions} />
            </div>
            <section className="mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 py-5 @min-[660px]:mx-5">
              <div className="flex items-start gap-3">
                <Landmark aria-hidden="true" className="size-8 shrink-0 rounded-lg bg-blue-50 p-2 text-[#1556ad]" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Bank integration</h3>
                  <p className="mt-1 text-[13px] text-slate-500">Bank connection and automatic payouts are unavailable.</p>
                </div>
              </div>
              <Button variant="outline" type="button" aria-disabled="true" className={cn(directory.secondary, 'cursor-not-allowed opacity-60')}>Connect bank account</Button>
            </section>
            <div className="flex justify-end border-t border-slate-100 p-4 @min-[660px]:px-5">
              <Button type="submit" disabled={isPending} className={directory.primary}>Save settings</Button>
            </div>
          </form>
        </TabsContent>
      </Tabs>

      <Sheet open={isStaffSheetOpen} onOpenChange={setIsStaffSheetOpen}>
        <SchoolSheetContent scene="accounts" title="Edit compensation" description={selectedStaff?.name ?? 'Staff salary details'}>
          {selectedStaff && (
            <form action={saveCompensation} className="flex min-h-0 flex-1 flex-col">
              <div className={schoolForm.scrollBody}>
                <SchoolFormSection title="Monthly salary" icon={Wallet} tone="blue">
                  <div className={schoolForm.field}>
                    <Label htmlFor="baseSalary" className={schoolForm.label}>Base salary (₹)</Label>
                    <Input id="baseSalary" name="baseSalary" type="number" defaultValue={selectedStaff.baseSalary} className={schoolForm.control} />
                  </div>
                  <div className={schoolForm.grid}>
                    <div className={schoolForm.field}>
                      <Label htmlFor="allowances" className={schoolForm.label}>Allowances (₹)</Label>
                      <Input id="allowances" name="allowances" type="number" defaultValue={selectedStaff.allowances} className={schoolForm.control} />
                      <p className="text-xs text-slate-500">HRA, travel and other allowances</p>
                    </div>
                    <div className={schoolForm.field}>
                      <Label htmlFor="deductions" className={schoolForm.label}>Deductions (₹)</Label>
                      <Input id="deductions" name="deductions" type="number" defaultValue={selectedStaff.deductions} className={schoolForm.control} />
                      <p className="text-xs text-slate-500">PF, TDS and other deductions</p>
                    </div>
                  </div>
                </SchoolFormSection>
                <SchoolFormSection title="Bank & tax details" icon={Landmark} tone="green">
                  <div className={schoolForm.field}>
                    <Label htmlFor="bankAccount" className={schoolForm.label}>Bank account number</Label>
                    <Input id="bankAccount" name="bankAccount" type="text" defaultValue={selectedStaff.bankAccount} className={schoolForm.control} />
                  </div>
                  <PayrollSelect label="Tax regime" name="taxRegime" value={selectedStaff.taxRegime} options={taxRegimes} />
                </SchoolFormSection>
              </div>
              <SchoolSheetFooter error={null}>
                <SheetClose asChild><Button type="button" variant="outline" className={schoolForm.secondary}>Cancel</Button></SheetClose>
                <Button type="submit" disabled={isPending} className={schoolForm.primary}>Save changes</Button>
              </SchoolSheetFooter>
            </form>
          )}
        </SchoolSheetContent>
      </Sheet>
    </SchoolDashboardSurface>
  )
}

function SalaryValue({ label, amount, sign = '', net }: {
  label: string; amount: number; sign?: string; net?: boolean
}) {
  return (
    <div className="min-w-0 wrap-anywhere tabular-nums @min-[900px]:text-right">
      <span className="mb-1 block text-xs text-slate-500 @min-[900px]:hidden">{label}</span>
      <span className={cn('font-medium', sign === '+' && 'text-emerald-700', sign === '-' && 'text-rose-700', net && 'font-semibold text-slate-950')}>
        {sign}₹{amount.toLocaleString()}
      </span>
    </div>
  )
}

function PayrollSelect({ label, name, value, options }: {
  label: string; name: string; value: string; options: readonly (readonly [string, string])[]
}) {
  return (
    <div className={schoolForm.field}>
      <Label htmlFor={name} className={schoolForm.label}>{label}</Label>
      <Select defaultValue={value} name={name}>
        <SelectTrigger id={name} className={schoolForm.control}><SelectValue placeholder="Select an option" /></SelectTrigger>
        <SelectContent className={schoolForm.menu}>
          {options.map(([id, text]) => <SelectItem key={id} value={id}>{text}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )
}

function RunList({ data, history = false }: { data: Payroll; history?: boolean }) {
  return (
    <section className={operationsPanel}>
      <PanelHeading title={history ? 'Payroll history' : 'Recent pay runs'} icon={History} tone="blue"
        trailing={<span className={directory.tag}>{data.payRuns.length} {data.payRuns.length === 1 ? 'run' : 'runs'}</span>} />
      {!data.payRuns.length && (
        <OperationsEmpty icon={FileText} title="No pay runs yet">Your first payroll run will appear here with its date, status and total.</OperationsEmpty>
      )}
      {data.payRuns.map(run => (
        <div key={run.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 last:border-0 hover:bg-blue-50/35 @min-[660px]:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <FileText aria-hidden="true" className="hidden size-9 shrink-0 rounded-lg bg-blue-50 p-2 text-[#1556ad] @min-[480px]:block" />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold wrap-anywhere text-slate-900">{run.month}{history && ' payroll'}</h3>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {history && 'Processed on '}<time dateTime={run.date}>{schoolDateLabel(run.date.slice(0, 10))}</time>
                {history && ` · ${data.staff.length} ${data.staff.length === 1 ? 'employee' : 'employees'}`}
              </p>
            </div>
          </div>
          <div className={cn('ml-auto flex justify-end @min-[440px]:flex-row @min-[440px]:items-center @min-[440px]:gap-3 @min-[660px]:gap-6',
            history ? 'basis-full items-center gap-3 @min-[440px]:basis-auto' : 'flex-col-reverse items-end gap-1')}>
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
              run.status === 'Paid' ? 'bg-emerald-50 text-emerald-800' : run.status === 'Failed' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-800')}>
              <span className="size-1.5 rounded-full bg-current" />{run.status}
            </span>
            <span className="min-w-20 text-right text-sm font-semibold text-slate-950 tabular-nums">₹{run.totalAmount.toLocaleString()}</span>
            {history && (
              <Button variant="outline" type="button" size="icon" aria-disabled="true" title="Report downloads are unavailable"
                aria-label={`Download reports for ${run.month} (unavailable)`}
                className={cn(directory.secondary, 'size-8 cursor-not-allowed p-0 opacity-60')}>
                <Download className="size-4" />
              </Button>
            )}
          </div>
        </div>
      ))}
    </section>
  )
}
