import type { FormEvent, ReactNode } from 'react'
import {
  BellPlus, CalendarClock, Check, History, Home, MapPin, MessageSquare, Send, User, Wallet,
} from 'lucide-react'
import { SheetClose } from '@/components/ui/sheet'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { compactStatusLabel, statusDotColors, statusLabel } from '@/components/crm-lead-display'

const PRESET_REMARKS = [
  { text: 'Follow-up taken - discussed details', label: 'Follow-up taken', dot: 'bg-blue-500' },
  { text: 'Call not picked / Unreachable', label: 'Call not picked', dot: 'bg-amber-500' },
  { text: 'No response to call/message', label: 'No response', dot: 'bg-neutral-400' },
  { text: 'Busy - requested call back later', label: 'Call later', dot: 'bg-violet-500' },
  { text: 'WhatsApp message sent with details', label: 'WhatsApp sent', dot: 'bg-emerald-500' },
  { text: 'Interested - demo / meeting requested', label: 'Interested / demo', dot: 'bg-green-600' },
  { text: 'Not interested / Not relevant now', label: 'Not interested', dot: 'bg-rose-500' },
]

const inputStyle = 'block h-9 w-full min-w-0 rounded-lg border border-[#EAEAEA] bg-white px-3 text-[13px] text-neutral-900 placeholder:text-neutral-400 transition-colors focus:border-neutral-300'
const labelStyle = 'mb-1.5 block text-xs font-medium text-neutral-600'
const saveStyle = 'inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#171717] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-50'

type DrawerLead = {
  id: string
  company_name: string
  contact_name: string
  status: string
  city_location?: string | null
  investment_budget?: string | null
  owns_property?: string | null
}

type Remark = {
  id?: string
  body: string
  created_at?: string | null
  created_by_email?: string | null
}

type LeadDrawerProps = {
  lead: DrawerLead
  assignee: ReactNode
  statuses: string[]
  newStatus: string
  onStatusChange: (value: string) => void
  remarks: Remark[]
  customRemark: string
  onRemarkChange: (value: string) => void
  onSaveRemark: (preset?: string) => void
  remarkLoading: boolean
  nextFollowUp: ReactNode
  onCreateReminder: (event: FormEvent<HTMLFormElement>) => void
  reminderLoading: boolean
  reminderError: string
}

function LeadProperties({ lead }: { lead: DrawerLead }) {
  const fields = [
    { label: 'Location', value: lead.city_location, icon: MapPin },
    { label: 'Budget', value: lead.investment_budget, icon: Wallet },
    { label: 'Property', value: lead.owns_property, icon: Home },
  ].filter(field => field.value)
  if (!fields.length) return null
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-2 rounded-lg bg-[#FAFAFA] px-3 py-2.5">
      {fields.map(({ label, value, icon: Icon }) => (
        <div key={label} className="min-w-0 flex-[1_1_120px]">
          <dt className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-500">
            <Icon aria-hidden="true" className="size-3.5" />{label}
          </dt>
          <dd className="mt-0.5 break-words text-[13px] font-medium text-neutral-800">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function NoteHistory({ remarks }: { remarks: Remark[] }) {
  return (
    <section className="px-4 py-4 sm:px-6">
      <h3 className="flex items-center gap-2 text-sm font-semibold tracking-tight">
        <History className="size-4 text-neutral-500" aria-hidden="true" />
        Recent notes
        <span className="rounded-md bg-neutral-100 px-1.5 font-mono text-[11px] leading-5 text-neutral-600">{remarks.length}</span>
      </h3>
      {remarks.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-neutral-200 bg-[#FAFAFA] px-3 py-5 text-center text-xs text-neutral-500">
          No notes yet. Saved notes will appear here.
        </p>
      ) : (
        <ol className="mt-4">
          {remarks.map((item, index) => (
            <li key={item.id ?? index} className="relative ml-2 border-l border-neutral-200 pb-5 pl-4 last:border-transparent last:pb-0">
              <span className={`absolute -left-1 top-1 size-[7px] rounded-full ring-4 ring-white ${index === 0 ? 'bg-[#245BB5]' : 'bg-neutral-300'}`} aria-hidden="true" />
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                {item.created_by_email && <span className="break-all font-medium text-[#245BB5]">{item.created_by_email}</span>}
                {item.created_at ? (
                  <time className="font-mono text-neutral-500" dateTime={item.created_at}>
                    {new Date(item.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                  </time>
                ) : <span className="text-neutral-500">Initial note</span>}
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-5 text-neutral-800">{item.body}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export default function LeadDrawerDetails({
  lead, assignee, statuses, newStatus, onStatusChange, remarks, customRemark,
  onRemarkChange, onSaveRemark, remarkLoading, nextFollowUp, onCreateReminder,
  reminderLoading, reminderError,
}: LeadDrawerProps) {
  const statusChanged = newStatus !== lead.status
  const hasNote = Boolean(customRemark.trim())
  const saveLabel = statusChanged ? (hasNote ? 'Save note & status' : 'Update status') : 'Save note'

  return (
    <div className="divide-y divide-[#EAEAEA]">
      <section aria-label="Lead information" className="space-y-3 px-4 py-4 sm:px-6">
        <LeadProperties lead={lead} />
        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-neutral-600">
              <User className="size-3.5" aria-hidden="true" />Assignee
            </p>
            <div className="flex h-9 min-w-0 items-center [&>button]:h-9 [&>button]:rounded-lg [&>button]:px-3 [&>button]:text-[13px] [&>span]:truncate">
              {assignee}
            </div>
          </div>
          <div className="min-w-0">
            <label htmlFor="lead-drawer-status" className={labelStyle}>Lead status</label>
            <Select value={newStatus} onValueChange={onStatusChange}>
              <SelectTrigger id="lead-drawer-status" className="h-9 gap-1 rounded-lg border-[#EAEAEA] bg-white text-[13px] shadow-none hover:border-[#D4D4D4] focus:ring-0">
                <SelectValue>
                  <span className="flex min-w-0 items-center gap-2">
                    <span className={`size-2 shrink-0 rounded-full ${statusDotColors[newStatus] ?? 'bg-neutral-400'}`} />
                    {compactStatusLabel(newStatus)}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="max-h-72 border-[#EAEAEA] bg-white text-neutral-800">
                {!statuses.includes(lead.status) && (
                  <SelectItem value={lead.status} disabled>{compactStatusLabel(lead.status)}</SelectItem>
                )}
                {statuses.map(status => (
                  <SelectItem key={status} value={status} className="cursor-pointer text-[13px] focus:bg-neutral-100">
                    <span className="flex items-center gap-2">
                      <span className={`size-1.5 rounded-full ${statusDotColors[status]}`} />
                      {status === 'RNR' ? statusLabel(status) : compactStatusLabel(status)}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      <section className="space-y-3 px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight">
            <span className="grid size-6 place-items-center rounded-md bg-blue-50 text-[#245BB5]">
              <MessageSquare className="size-3.5" aria-hidden="true" />
            </span>
            Quick notes
          </h3>
          <span className="text-[11px] text-neutral-500">
            {statusChanged ? 'Saves the note and status immediately' : 'Saves immediately'}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESET_REMARKS.map(preset => (
            <button
              key={preset.label}
              type="button"
              disabled={remarkLoading}
              onClick={() => onSaveRemark(preset.text)}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:border-[#D4D4D4] hover:bg-neutral-50 hover:text-neutral-950 disabled:cursor-wait disabled:opacity-50"
            >
              <span className={`size-1.5 shrink-0 rounded-full ${preset.dot}`} aria-hidden="true" />
              {preset.label}
            </button>
          ))}
        </div>
        <div>
          <label htmlFor="lead-remark" className={labelStyle}>Add a note</label>
          <textarea
            id="lead-remark"
            value={customRemark}
            onChange={event => onRemarkChange(event.target.value)}
            placeholder="Call summary, client request or next step…"
            rows={3}
            className="block w-full resize-y rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-[13px] leading-5 placeholder:text-neutral-400"
          />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <SheetClose className="h-9 rounded-lg border border-[#EAEAEA] bg-white px-4 text-[13px] font-medium text-neutral-600 hover:border-[#D4D4D4] hover:bg-neutral-50">Close</SheetClose>
          <button type="button" disabled={remarkLoading || (!hasNote && !statusChanged)} onClick={() => onSaveRemark()} className={saveStyle}>
            {statusChanged && !hasNote ? <Check className="size-3.5" /> : <Send className="size-3.5" />}
            {remarkLoading ? 'Saving…' : saveLabel}
          </button>
        </div>
      </section>

      <form key={lead.id} onSubmit={onCreateReminder} className="space-y-3 px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <span className="grid size-6 place-items-center rounded-md bg-amber-50 text-amber-700">
              <BellPlus className="size-3.5" aria-hidden="true" />
            </span>
            Next follow-up
          </h3>
          {nextFollowUp}
        </div>
        {reminderError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{reminderError}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="reminder-subject" className={labelStyle}>Reminder</label>
            <input
              id="reminder-subject"
              name="subject"
              required
              maxLength={120}
              defaultValue={`Call ${lead.contact_name || lead.company_name}`}
              placeholder="Call the client"
              className={inputStyle}
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="reminder-date" className={labelStyle}>Date and time</label>
            <input id="reminder-date" name="due_at" type="datetime-local" required className={`${inputStyle} font-mono`} />
          </div>
        </div>
        <div>
          <label htmlFor="reminder-details" className={labelStyle}>Call notes <span className="font-normal text-neutral-500">(optional)</span></label>
          <input id="reminder-details" name="details" maxLength={2000} placeholder="Ask about the demo" className={inputStyle} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 flex-[1_1_180px] text-xs leading-5 text-neutral-500">Appears on the assignee’s dashboard.</p>
          <button type="submit" disabled={reminderLoading} className={saveStyle}>
            <CalendarClock className="size-4" />
            {reminderLoading ? 'Scheduling…' : 'Set reminder'}
          </button>
        </div>
      </form>

      <NoteHistory remarks={remarks} />
    </div>
  )
}
