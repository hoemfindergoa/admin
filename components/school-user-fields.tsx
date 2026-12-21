import { Shield, User } from 'lucide-react'
import { SchoolFormSection, schoolForm } from '@/components/school-form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export const PERMISSIONS_LIST = [
  { id: 'manage_school', label: 'Manage School' },
  { id: 'students', label: 'Students' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'fees', label: 'Fees' },
  { id: 'communication', label: 'Communication' },
  { id: 'expenses', label: 'Expense Manager' },
  { id: 'payroll', label: 'Payroll' },
  { id: 'schedules', label: 'Schedules' },
  { id: 'transport', label: 'Transport' },
  { id: 'hostel', label: 'Hostel' },
  { id: 'settings', label: 'Settings' },
]

export function PermissionFields({ selected = [], onChange, disabled }: {
  selected?: string[]
  onChange?: (next: string[]) => void
  disabled?: boolean
}) {
  return (
    <SchoolFormSection title="Module access" icon={Shield} tone="green">
      <p className="text-[13px] text-slate-600">Choose the modules this staff member can access.</p>
      <div className="grid gap-2 min-[440px]:grid-cols-2">
        {PERMISSIONS_LIST.map(({ id, label }) => (
          <label key={id} className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-[9px] border border-slate-200 px-3 py-2 text-[13px] font-medium text-slate-700 hover:border-blue-200 has-checked:border-blue-200 has-checked:bg-blue-50/70 has-checked:text-[#10468f] has-focus-visible:ring-2 has-focus-visible:ring-blue-500">
            <input
              type="checkbox"
              name={`permission_${id}`}
              className="size-4 shrink-0 cursor-pointer accent-[#1556ad]"
              checked={onChange ? selected.includes(id) : undefined}
              onChange={e => onChange?.(e.target.checked ? [...selected, id] : selected.filter(item => item !== id))}
              disabled={disabled}
            />
            {label}
          </label>
        ))}
      </div>
    </SchoolFormSection>
  )
}

export function StaffInviteFields({ disabled }: { disabled?: boolean }) {
  return (
    <>
      <SchoolFormSection title="Staff details" icon={User} tone="blue">
        <div className={schoolForm.grid}>
          <div className={schoolForm.field}>
            <Label htmlFor="invite-name" className={schoolForm.label}>Full name <span className="text-rose-600">*</span></Label>
            <Input id="invite-name" name="name" className={schoolForm.control} required autoComplete="name" disabled={disabled} />
          </div>
          <div className={schoolForm.field}>
            <Label htmlFor="invite-phone" className={schoolForm.label}>Phone number</Label>
            <Input id="invite-phone" name="phone" type="tel" className={schoolForm.control} autoComplete="tel" placeholder="Optional" disabled={disabled} />
          </div>
        </div>
        <div className={schoolForm.field}>
          <Label htmlFor="invite-email" className={schoolForm.label}>Email address <span className="text-rose-600">*</span></Label>
          <Input id="invite-email" name="email" type="email" autoComplete="email" className={schoolForm.control} required placeholder="name@example.com" disabled={disabled} />
          <p className="text-xs text-slate-500">The invitation will be sent to this address.</p>
        </div>
      </SchoolFormSection>
      <PermissionFields disabled={disabled} />
    </>
  )
}
