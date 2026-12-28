'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Check, CheckCircle2, ChevronLeft, ChevronRight, Circle, Clock, GraduationCap,
  Loader2, MessageSquare, RotateCcw, Save, School, Sun, X, type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { saveAttendance, saveTeacherAttendance } from '@/app/dashboard/[orgId]/attendance/actions'
import { directory, DirectoryEmpty, DirectorySearch, PersonAvatar } from '@/components/school-directory'
import { SchoolDashboardSurface, SchoolPageHeader } from '@/components/school-dashboard-surface'
import { schoolForm } from '@/components/school-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { attendanceStatuses, type AttendanceRegister, type AttendanceStatus, type RegisterEntry } from '@/lib/school-attendance'
import { schoolDateLabel, validSchoolDate } from '@/lib/school-date'
import { cn } from '@/lib/utils'

type Props = { orgId: string; data: AttendanceRegister; teacherPortal?: boolean }
type Filter = AttendanceStatus | 'UNMARKED' | 'ALL'
type Draft = { status?: AttendanceStatus; notes: string }
const options: Record<AttendanceStatus | 'UNMARKED', { label: string; icon: LucideIcon; tone: string; dot: string }> = {
  PRESENT: { label: 'Present', icon: Check, tone: 'bg-emerald-50 text-emerald-800 border-emerald-200', dot: 'bg-emerald-500' },
  ABSENT: { label: 'Absent', icon: X, tone: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500' },
  LATE: { label: 'Late', icon: Clock, tone: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500' },
  HALF_DAY: { label: 'Half day', icon: Sun, tone: 'bg-blue-50 text-[#1556ad] border-blue-200', dot: 'bg-blue-500' },
  UNMARKED: { label: 'Unmarked', icon: Circle, tone: 'bg-slate-100 text-slate-700 border-slate-200', dot: 'bg-slate-400' },
}
const filters: Filter[] = ['ALL', ...attendanceStatuses, 'UNMARKED']
const grid = '@min-[860px]:grid-cols-[minmax(160px,1.1fr)_minmax(365px,1.6fr)_minmax(140px,1fr)]'
const field = cn(schoolForm.control, 'w-full border px-2.5')
const panel = 'rounded-2xl border border-slate-200 bg-white shadow-xs'
const tab = 'flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-slate-600 hover:text-slate-900 focus-visible:outline-blue-500 aria-pressed:bg-white aria-pressed:text-[#1556ad] aria-pressed:shadow-xs'

export function AttendanceWorkspace(props: Props) {
  const { orgId, data: { date, register, classId, sectionId } } = props
  return <Register key={[orgId, register, classId, sectionId, date].join(':')} {...props} />
}

function Register({ orgId, data, teacherPortal }: Props) {
  const router = useRouter()
  const { register, date, today, classes, sections, people, classId, sectionId } = data
  const teachers = register === 'teachers'
  const available = sections.filter(s => s.class_id === classId)
  const [moving, navigate] = useTransition()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('ALL')
  const [noteId, setNoteId] = useState('')
  const [saved, setSaved] = useState(data.marks)
  const [revision, setRevision] = useState(data.revision)
  const [edits, setEdits] = useState<Record<string, Draft>>({})
  const busy = moving || saving

  const markFor = (id: string): Draft => edits[id] ?? saved[id] ?? { notes: '' }
  const counts: Record<Filter, number> = { ALL: people.length, PRESENT: 0, ABSENT: 0, LATE: 0, HALF_DAY: 0, UNMARKED: 0 }
  for (const person of people) counts[markFor(person.id).status ?? 'UNMARKED']++
  const term = query.toLowerCase().trim()
  const shown = people.filter(p => (filter === 'ALL' || (markFor(p.id).status ?? 'UNMARKED') === filter)
    && (!term || p.name.toLowerCase().includes(term) || p.reference?.toLowerCase().includes(term)))
  const changes = Object.entries(edits).filter(([id, draft]) =>
    draft.status !== saved[id]?.status || draft.notes !== (saved[id]?.notes ?? ''))
  const dirty = changes.length > 0
  const missingStatus = changes.some(([, draft]) => !draft.status)
  const marked = people.length - counts.UNMARKED
  const filtered = filter !== 'ALL' || Boolean(term)

  useEffect(() => {
    if (!dirty) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function open(next: Partial<Pick<AttendanceRegister, 'date' | 'classId' | 'sectionId' | 'register'>>) {
    if (busy || (next.date !== undefined && !validSchoolDate(next.date))) return
    if (dirty && !window.confirm('Discard unsaved attendance changes and open another register?')) return
    const target = { ...data, ...next }
    const params = new URLSearchParams({ date: target.date })
    if (target.register === 'teachers') params.set('register', 'teachers')
    if (target.classId) params.set('classId', target.classId)
    if (target.sectionId) params.set('sectionId', target.sectionId)
    navigate(() => router.replace(`/${teacherPortal ? 'teacher' : 'dashboard'}/${orgId}/attendance?${params}`, { scroll: false }))
  }

  function shiftDate(days: number) {
    const value = new Date(date + 'T00:00:00Z')
    value.setUTCDate(value.getUTCDate() + days)
    open({ date: value.toISOString().slice(0, 10) })
  }

  function update(id: string, change: Partial<Draft>) {
    setError('')
    setEdits(prev => ({ ...prev, [id]: { notes: '', ...saved[id], ...prev[id], ...change } }))
  }

  function markShown(status: AttendanceStatus) {
    setError('')
    const next = { ...edits }
    for (const { id } of shown) next[id] = { ...markFor(id), status }
    setEdits(next)
  }

  async function save() {
    if (busy || !dirty || missingStatus) return
    const rows: RegisterEntry[] = changes.map(([id, mark]) => ({ id, status: mark.status!, notes: mark.notes }))
    setSaving(true)
    setError('')
    try {
      if (teachers) setRevision(await saveTeacherAttendance(orgId, date, revision, rows))
      else await saveAttendance(orgId, classId, sectionId, date, rows)
      const next = { ...saved }
      for (const { id, status, notes } of rows) next[id] = { status, notes }
      setSaved(next)
      setEdits({})
      toast.success(`${teachers ? 'Teacher' : 'Student'} attendance saved for ${schoolDateLabel(date)}.`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save attendance. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <SchoolDashboardSurface compact franchise>
      <div className={panel + ' overflow-hidden'}>
        <SchoolPageHeader scene="attendance" title="Attendance">
          <span className="hidden @min-[480px]:inline">{date === today && 'Today · '}{schoolDateLabel(date, true)}</span>
          <span className="@min-[480px]:hidden">{date === today && 'Today · '}{schoolDateLabel(date)}</span>
          <span className="mx-2 text-slate-400">·</span>
          <span className="font-medium text-[#1556ad] tabular-nums">{marked} of {people.length} marked</span>
        </SchoolPageHeader>
      </div>
      <section className={panel} aria-label="Attendance register" aria-busy={busy}>
        <fieldset disabled={busy} className="flex min-w-0 flex-wrap items-end gap-2 border-b border-slate-100 p-3 @min-[660px]:gap-3 @min-[660px]:px-5 @min-[660px]:py-4">
          {data.canMarkTeachers && !teacherPortal && (
            <div role="group" aria-label="Register" className="flex w-full rounded-xl bg-slate-100 p-1 @min-[880px]:mr-auto @min-[880px]:w-auto">
              <button type="button" aria-pressed={!teachers} className={tab} onClick={() => teachers && open({ register: 'students' })}>
                <GraduationCap className="size-4" aria-hidden="true" />Students
              </button>
              <button type="button" aria-pressed={teachers} className={tab} onClick={() => !teachers && open({ register: 'teachers' })}>
                <School className="size-4" aria-hidden="true" />Teachers
              </button>
            </div>
          )}
          {!teachers && <>
            <label className={cn(schoolForm.field, 'flex-1 basis-28 @min-[880px]:max-w-52')}>
              <span className={schoolForm.label}>Class</span>
              <select className={field} value={classId} disabled={!classes.length} onChange={e => open({ classId: e.target.value, sectionId: '' })}>
                {!classes.length && <option value="">No classes</option>}
                {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className={cn(schoolForm.field, 'flex-1 basis-20 @min-[880px]:max-w-36')}>
              <span className={schoolForm.label}>Section</span>
              <select className={field} value={sectionId} disabled={!available.length} onChange={e => open({ sectionId: e.target.value })}>
                {!available.length && <option value="">None</option>}
                {available.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          </>}
          <div className={cn(schoolForm.field, 'w-full @min-[660px]:ml-auto @min-[660px]:w-auto')}>
            <div className="flex items-center justify-between">
              <label className={schoolForm.label} htmlFor="attendance-date">Date</label>
              {date !== today && <button type="button" className="cursor-pointer text-xs font-semibold text-[#1556ad]" onClick={() => open({ date: today })}>Today</button>}
            </div>
            <div className="flex min-w-0 items-center gap-1.5">
              <Button type="button" variant="outline" aria-label="Previous day" className={cn(schoolForm.secondary, 'size-10 shrink-0 p-0')} onClick={() => shiftDate(-1)}><ChevronLeft className="size-4" /></Button>
              <Input id="attendance-date" type="date" value={date} onChange={e => open({ date: e.target.value })} className={cn(schoolForm.control, 'flex-1 px-2 tabular-nums @min-[660px]:min-w-40')} />
              <Button type="button" variant="outline" aria-label="Next day" className={cn(schoolForm.secondary, 'size-10 shrink-0 p-0')} onClick={() => shiftDate(1)}><ChevronRight className="size-4" /></Button>
            </div>
          </div>
        </fieldset>
        {moving ? (
          <div role="status" className="flex items-center justify-center gap-2 p-12 text-sm text-slate-600">
            <Loader2 className="size-4 motion-safe:animate-spin" />Loading register…
          </div>
        ) : !people.length ? (
          <DirectoryEmpty title={teachers ? 'No active teachers' : !sectionId ? 'No sections available' : 'No students in this section'}
            hint={teachers ? 'Active profiles from Staff & Teachers appear here.' : teacherPortal ? 'Ask an administrator to check your class assignments.' : 'Choose another section or check the assignments in Manage School.'} />
        ) : <>
          <div role="group" aria-label="Filter by attendance" className="hidden flex-wrap gap-1.5 px-4 pt-4 @min-[480px]:flex @min-[660px]:px-5">
            {filters.map(key => {
              const option = key === 'ALL' ? null : options[key]
              return (
                <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(filter === key ? 'ALL' : key)}
                  className={cn('inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium focus-visible:outline-blue-500',
                    filter === key ? option?.tone ?? 'border-blue-200 bg-blue-50 text-[#1556ad]' : 'border-slate-200 text-slate-600 hover:bg-slate-50')}>
                  {option && <span className={cn('size-1.5 rounded-full', option.dot)} />}
                  {option?.label ?? 'All'} <span className="font-semibold tabular-nums">{counts[key]}</span>
                </button>
              )
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-3 @min-[660px]:p-4 @min-[660px]:px-5">
            <select className={cn(field, 'text-sm @min-[480px]:hidden')} aria-label="Filter by attendance" value={filter}
              onChange={e => setFilter(e.target.value as Filter)}>
              {filters.map(key => <option key={key} value={key}>{key === 'ALL' ? 'All statuses' : options[key].label} ({counts[key]})</option>)}
            </select>
            <div className="min-w-0 flex-1 basis-52 @min-[660px]:max-w-96">
              <DirectorySearch label={teachers ? 'Search by teacher or email' : 'Search by student or admission number'}
                placeholder={teachers ? 'Search teachers' : 'Search students'} value={query} onChange={setQuery} />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 @min-[480px]:gap-2">
              <span className="text-xs text-slate-500">{filtered ? `Mark ${shown.length} shown` : 'Mark all'}</span>
              <Button variant="outline" aria-label={filtered ? 'Mark shown present' : 'Mark all present'} disabled={busy || !shown.length} onClick={() => markShown('PRESENT')}
                className={cn(directory.secondary, 'border-emerald-200 px-2.5 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800')}>
                <Check className="size-4" />Present
              </Button>
              <Button variant="outline" aria-label={filtered ? 'Mark shown absent' : 'Mark all absent'} disabled={busy || !shown.length} onClick={() => markShown('ABSENT')}
                className={cn(directory.secondary, 'border-rose-200 px-2.5 text-rose-700 hover:bg-rose-50 hover:text-rose-800')}>
                <X className="size-4" />Absent
              </Button>
            </div>
          </div>
          <div className={cn(directory.heading, grid)}>
            <span>{teachers ? 'Teacher / Email' : 'Student / Admission no.'}</span>
            <span>Attendance</span><span>Note (optional)</span>
          </div>
          {shown.map(person => {
            const mark = markFor(person.id)
            return (
              <div key={person.id} className={cn(directory.row, grid, 'grid-cols-1 gap-y-2 px-3 @min-[660px]:px-5')}>
                <div className="flex min-w-0 items-center gap-2.5">
                  <PersonAvatar name={person.name} />
                  <div className="min-w-0">
                    <h3 className="font-semibold wrap-anywhere text-slate-900">{person.name}</h3>
                    {person.reference && <p title={person.reference} className="truncate text-xs text-[#376ba8] tabular-nums">{person.reference}</p>}
                  </div>
                  {!mark.notes && (
                    <button type="button" className="ml-auto grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-blue-50 aria-pressed:text-[#1556ad] @min-[860px]:hidden"
                      aria-label={`Add note for ${person.name}`} aria-pressed={noteId === person.id}
                      onClick={() => setNoteId(noteId === person.id ? '' : person.id)}>
                      <MessageSquare aria-hidden="true" className="size-4" />
                    </button>
                  )}
                </div>
                <fieldset className="grid min-w-0 grid-cols-4 gap-1" disabled={saving}>
                  <legend className="sr-only">Attendance for {person.name}</legend>
                  {attendanceStatuses.map(status => {
                    const { label, icon: Icon, tone } = options[status]
                    return (
                      <label key={status} className={cn('relative flex min-h-9 cursor-pointer items-center justify-center gap-1 rounded-lg border text-[11px] font-medium transition-colors has-focus-visible:ring-2 has-focus-visible:ring-blue-500 @min-[440px]:text-xs',
                        mark.status === status ? tone : 'border-slate-200 text-slate-500 hover:bg-slate-50')}>
                        <input type="radio" className="sr-only" name={person.id} value={status} checked={mark.status === status}
                          onChange={() => update(person.id, { status })} />
                        <Icon aria-hidden="true" className="hidden size-3.5 @min-[400px]:block" />{label}
                      </label>
                    )
                  })}
                </fieldset>
                <Input aria-label={`Note for ${person.name}`} placeholder="Add note" disabled={saving} value={mark.notes}
                  onFocus={() => setNoteId(person.id)} onChange={e => update(person.id, { notes: e.target.value })}
                  className={cn(schoolForm.control, 'h-9 shadow-none', !mark.notes && noteId !== person.id && 'hidden @min-[860px]:flex')} />
              </div>
            )
          })}
          {!shown.length && (
            <div className="p-8 text-center text-sm text-slate-500">
              No matches. <button className="cursor-pointer font-medium text-[#1556ad]" onClick={() => { setQuery(''); setFilter('ALL') }}>Show everyone</button>
            </div>
          )}
          <footer className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 rounded-b-2xl border-t border-slate-200 bg-white px-4 py-3 shadow-[0_-4px_14px_rgb(15_23_42/0.03)] @min-[660px]:px-5">
            {error && <p role="alert" className="basis-full text-[13px] text-rose-700">{error}</p>}
            <div className="mr-auto text-[13px] text-slate-600 tabular-nums" role="status">
              {missingStatus ? 'Select a status for each note.' : dirty ? `${changes.length} unsaved · ${counts.UNMARKED} unmarked` :
                marked ? <span className="inline-flex items-center gap-1.5 text-emerald-700"><CheckCircle2 className="size-4" />{marked} of {people.length} saved</span> :
                'Choose a status or mark everyone at once.'}
            </div>
            {dirty && <Button variant="ghost" className="h-9 cursor-pointer gap-1 px-2 text-xs text-slate-600 hover:bg-slate-100"
              disabled={busy} onClick={() => { setEdits({}); setError('') }}><RotateCcw className="size-3.5" />Reset</Button>}
            <Button className={directory.primary} onClick={save} disabled={busy || !dirty || missingStatus}>
              {saving ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <Save className="size-4" />}
              {saving ? 'Saving…' : 'Save attendance'}
            </Button>
          </footer>
        </>}
      </section>
    </SchoolDashboardSurface>
  )
}
