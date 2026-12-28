'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarDays, Check, Copy, FileText, GraduationCap, ListChecks, Loader2, Plus, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { createAdmissionForm } from '@/app/dashboard/[orgId]/admission/actions'
import { SchoolDirectory, DirectorySearch, directory } from '@/components/school-directory'
import { SchoolFormSection, schoolForm, SchoolSheetContent, SchoolSheetFooter } from '@/components/school-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetClose } from '@/components/ui/sheet'
import { schoolDateLabel } from '@/lib/school-date'
import { defaultAdmissionClasses } from '@/lib/school-classes'
import { cn } from '@/lib/utils'

type ClassOption = { id: string; name: string }
type AdmissionForm = { id: string; name: string; deadline: string; classes: string[] }
type Props = { orgId: string; classes: ClassOption[]; forms: AdmissionForm[]; today: string; loadFailed?: boolean }
const grid = '@min-[860px]:grid-cols-[1.2fr_1.3fr_140px_108px_132px]'
const included = [
  ['Personal details', 'Student name, date of birth, gender, identity and contact details.'],
  ['Education', 'Class of admission, previous school, results and special educational needs.'],
  ['Parents', 'Names, qualifications, occupations, contact details and household income.'],
  ['Address & guardian', 'Home address, guardian information and emergency contacts.'],
]

export function AdmissionWorkspace({ orgId, classes, forms, today, loadFailed }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [copied, setCopied] = useState('')
  const names = new Map([...defaultAdmissionClasses, ...classes].map(c => [c.id, c.name]))
  function classNames(form: AdmissionForm) {
    return form.classes.map(id => names.get(id) ?? 'Former class')
  }
  const active = forms.filter(f => f.deadline >= today).length
  const term = query.trim().toLowerCase()
  const results = forms.filter(f => (status === 'all' || (status === 'open') === (f.deadline >= today))
    && [f.name, ...classNames(f)].some(value => value.toLowerCase().includes(term)))

  async function copyDetails(form: AdmissionForm) {
    try {
      await navigator.clipboard.writeText([form.name, classNames(form).join(', '), 'Apply by ' + schoolDateLabel(form.deadline)].join('\n'))
      setCopied(form.id)
      setTimeout(() => setCopied(id => id === form.id ? '' : id), 2200)
      toast.success('Form details copied.')
    } catch {
      toast.error('Clipboard access is unavailable. Select and copy the details from the list.')
    }
  }

  return (
    <SchoolDirectory scene="welcome" title="Admissions"
      summary={loadFailed ? 'Admission forms' : `${forms.length} ${forms.length === 1 ? 'form' : 'forms'} · ${active} open · ${forms.length - active} closed`}
      filters={forms.length ? <>
        <DirectorySearch label="Search by form name or class" placeholder="Search forms or classes" value={query} onChange={setQuery} />
        <select aria-label="Form status" className={directory.filter} value={status} onChange={e => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="open">Open</option>
          <option value="closed">Closed</option>
        </select>
      </> : <h2 className="text-sm font-semibold text-slate-900">Admission forms</h2>}
      actions={<>
        <Button asChild variant="outline" className={directory.secondary}>
          <a href={`/dashboard/${orgId}/admission/template`} target="_blank" rel="noopener noreferrer">
            <Printer className="size-4" aria-hidden="true" />Paper form
          </a>
        </Button>
        <Button className={directory.primary} onClick={() => setOpen(true)}><Plus className="size-4" />Create form</Button>
      </>}>
      {loadFailed ? (
        <div role="alert" className="space-y-3 p-8 text-center text-sm text-slate-600">
          <p>Could not load admission forms.</p>
          <Button className={directory.secondary} variant="outline" onClick={() => router.refresh()}>Try again</Button>
        </div>
      ) : !results.length ? (
        <div className="mx-auto flex max-w-md flex-col items-center px-5 py-12 text-center">
          <FileText aria-hidden="true" className="mb-4 size-12 rounded-2xl bg-blue-50 p-3 text-[#1556ad]" />
          <h2 className="text-base font-semibold tracking-tight text-slate-900">{forms.length ? 'No matching forms' : 'No admission forms yet'}</h2>
          <p className="mt-1 text-[13px] leading-5 text-slate-500">{forms.length
            ? 'Try another name, class or status.'
            : 'Create a form to choose eligible classes and set a deadline. For in-person admissions, open the paper form to print or save a PDF.'}</p>
          {forms.length > 0 && <Button variant="outline" className={cn(directory.secondary, 'mt-4')} onClick={() => { setQuery(''); setStatus('all') }}>Clear filters</Button>}
        </div>
      ) : <>
        <div className={cn(directory.heading, grid)}>
          <span>Form name</span><span>Eligible classes</span><span>Deadline</span><span>Status</span>
          <span className="text-right">Actions</span>
        </div>
        {results.map(f => {
          const closed = f.deadline < today
          const ending = f.deadline === today
          return (
            <div key={f.id} className={cn(directory.row, grid, 'grid-cols-[1fr_auto]')}>
              <div className="col-span-full flex min-w-0 items-center gap-2.5 @min-[860px]:col-span-1">
                <FileText className="size-9 shrink-0 rounded-xl bg-blue-50 p-2 text-[#1556ad]" aria-hidden="true" />
                <h2 className="font-semibold wrap-anywhere text-slate-900">{f.name}</h2>
              </div>
              <div className="col-span-full flex min-w-0 flex-wrap gap-1 @min-[860px]:col-span-1">
                {classNames(f).map((label, i) => <span key={f.classes[i]} className={directory.tag}>{label}</span>)}
              </div>
              <time className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-600 tabular-nums" dateTime={f.deadline}>
                <CalendarDays aria-hidden="true" className="size-3.5" />{schoolDateLabel(f.deadline)}
              </time>
              <span className={cn('w-fit rounded-full px-2.5 py-1 text-xs font-medium', closed ? 'bg-slate-100 text-slate-600' :
                ending ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800')}>
                {closed ? 'Closed' : ending ? 'Closes today' : 'Open'}
              </span>
              <Button variant="outline" aria-label={`Copy details for ${f.name}`} onClick={() => copyDetails(f)}
                className={cn(directory.secondary, 'col-span-full h-8 justify-self-start text-xs @min-[860px]:col-span-1 @min-[860px]:justify-self-end')}>
                {copied === f.id ? <><Check className="size-3.5" />Copied</> : <><Copy className="size-3.5" />Copy details</>}
              </Button>
            </div>
          )
        })}
      </>}
      <CreateAdmissionSheet orgId={orgId} classes={classes} today={today} open={open} setOpen={setOpen}
        onCreated={() => { setQuery(''); setStatus('all'); router.refresh() }} />
    </SchoolDirectory>
  )
}

function CreateAdmissionSheet({ orgId, classes, today, open, setOpen, onCreated }: Pick<Props, 'orgId' | 'classes' | 'today'> & {
  open: boolean; setOpen: (open: boolean) => void; onCreated: () => void
}) {
  const [name, setName] = useState('')
  const [deadline, setDeadline] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || !name.trim() || !deadline || !selected.length) return
    setError('')
    setPending(true)
    const payload = new FormData(event.currentTarget)
    payload.set('classes', JSON.stringify(selected))
    try {
      await createAdmissionForm(orgId, payload)
      setName('')
      setDeadline('')
      setSelected([])
      setOpen(false)
      onCreated()
      toast.success('Admission form created.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create the form. Please retry.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={value => { if (!pending) { setOpen(value); setError('') } }}>
      <SchoolSheetContent scene="discovery" title="Create admission form" description="Choose classes and a deadline.">
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <fieldset disabled={pending} className={cn(schoolForm.scrollBody, 'min-w-0 flex-1')}>
            <SchoolFormSection title="Form details" icon={FileText} tone="blue">
              <div className={schoolForm.field}>
                <Label htmlFor="admission-name" className={schoolForm.label}>Form name <span className="text-rose-600">*</span></Label>
                <Input id="admission-name" name="name" required placeholder="e.g. Nursery admissions 2027–28"
                  value={name} onChange={e => setName(e.target.value)} className={schoolForm.control} />
              </div>
              <div className={schoolForm.field}>
                <Label htmlFor="admission-deadline" className={schoolForm.label}>Application deadline <span className="text-rose-600">*</span></Label>
                <Input id="admission-deadline" name="deadline" required type="date" value={deadline}
                  onChange={e => setDeadline(e.target.value)} className={schoolForm.control} />
                {deadline && deadline < today && <p className="text-xs text-amber-800">This date has passed. The form will appear as closed.</p>}
              </div>
            </SchoolFormSection>
            <SchoolFormSection title="Eligible classes" icon={GraduationCap} tone="green"
              badge={<span className={directory.tag}>{selected.length} selected</span>}
              action={<button type="button" className="cursor-pointer text-xs font-semibold text-[#1556ad] hover:underline"
                onClick={() => setSelected(selected.length === classes.length ? [] : classes.map(c => c.id))}>
                {selected.length === classes.length ? 'Clear selection' : 'Select all'}
              </button>}>
              <div className="grid gap-2 min-[420px]:grid-cols-2">
                {classes.map(c => (
                  <label key={c.id} className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-[9px] border border-slate-200 px-3 py-2 text-[13px] font-medium wrap-anywhere text-slate-700 hover:border-blue-200 has-checked:border-blue-200 has-checked:bg-blue-50 has-checked:text-[#10468f] has-focus-visible:ring-2 has-focus-visible:ring-blue-500">
                    <input type="checkbox" className="size-4 shrink-0 cursor-pointer accent-[#1556ad]" checked={selected.includes(c.id)}
                      onChange={e => setSelected(e.target.checked ? [...selected, c.id] : selected.filter(id => id !== c.id))} />
                    {c.name}
                  </label>
                ))}
              </div>
            </SchoolFormSection>
            <SchoolFormSection title="Included fields" icon={ListChecks} tone="violet">
              {included.map(([title, text]) => (
                <div key={title}>
                  <p className="text-[13px] font-medium text-slate-800">{title}</p>
                  <p className="mt-0.5 text-xs leading-5 text-slate-500">{text}</p>
                </div>
              ))}
            </SchoolFormSection>
          </fieldset>
          <SchoolSheetFooter error={error}>
            <SheetClose asChild><Button type="button" variant="outline" disabled={pending} className={schoolForm.secondary}>Cancel</Button></SheetClose>
            <Button type="submit" disabled={!name.trim() || !deadline || !selected.length || pending} className={schoolForm.primary}>
              {pending && <Loader2 className="size-4 motion-safe:animate-spin" />}{pending ? 'Creating…' : 'Create form'}
            </Button>
          </SchoolSheetFooter>
        </form>
      </SchoolSheetContent>
    </Sheet>
  )
}
