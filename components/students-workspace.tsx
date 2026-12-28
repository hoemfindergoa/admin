'use client'

import { ChangeEvent, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Download, FileSpreadsheet, GraduationCap, Pencil, Plus, Upload, Home, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { schoolClassName } from '@/lib/school-classes'
import { directory, DirectoryEmpty, DirectorySearch, DirectoryStatus, PersonAvatar, SchoolDirectory } from '@/components/school-directory'
import { schoolForm, SchoolFormSection, SchoolSheetContent, SchoolSheetFooter } from '@/components/school-form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetClose } from '@/components/ui/sheet'
import { assignStudent, importStudents } from '@/app/dashboard/[orgId]/students/actions'
import { StudentEditorSheet } from '@/components/student-editor-sheet'
import { toast } from 'sonner'

type SchoolClass = { id: string; name: string }
type Section = { id: string; class_id: string; name: string }
type Student = { id: string; student_name: string; admission_number: string | null; date_of_birth: string | null; gender: string | null; guardian_name: string | null; guardian_phone: string | null; guardian_email: string | null; class_id: string; section_id: string; status: string; updated_at: string; updated_by_email: string | null;[key: string]: unknown }
type StudentRow = { student_name: string; admission_number?: string; date_of_birth?: string; gender?: string; guardian_name?: string; guardian_phone?: string; guardian_email?: string; class: string; section: string;[key: string]: string | undefined }
type StudentDetail = { student_id: string; house_id: string | null; active_fee: number | null; optional_subjects: string[]; details: Record<string, string | null>; siblings: Array<{ name: string; class: string }>; concessions: Array<{ name: string; amount: string; note: string }>; profile_picture_path: string | null; profile_picture_url?: string | null; updated_at: string; updated_by_email: string | null }

function countLabel(count: number, noun: string, plural = noun + 's') {
  return `${count} ${count === 1 ? noun : plural}`
}

function parseCsv(source: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], value = '', quoted = false
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { value += '"'; i++ }
      else if (char === '"') quoted = false
      else value += char
    } else if (char === '"') quoted = true
    else if (char === ',') { row.push(value); value = '' }
    else if (char === '\n') { row.push(value.replace(/\r$/, '')); rows.push(row); row = []; value = '' }
    else value += char
  }
  if (value || row.length) { row.push(value.replace(/\r$/, '')); rows.push(row) }
  return rows.filter((item) => item.some((cell) => cell.trim()))
}

async function unzipText(bytes: Uint8Array, targetName: string): Promise<string | null> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let eocd = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  if (eocd < 0) throw new Error('This is not a valid .xlsx workbook.')
  const count = view.getUint16(eocd + 10, true)
  let cursor = view.getUint32(eocd + 16, true)
  const decoder = new TextDecoder()
  for (let i = 0; i < count; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break
    const method = view.getUint16(cursor + 10, true), compressedSize = view.getUint32(cursor + 20, true)
    const nameLength = view.getUint16(cursor + 28, true), extraLength = view.getUint16(cursor + 30, true), commentLength = view.getUint16(cursor + 32, true)
    const name = decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLength))
    const localOffset = view.getUint32(cursor + 42, true)
    if (name === targetName) {
      const localNameLength = view.getUint16(localOffset + 26, true), localExtraLength = view.getUint16(localOffset + 28, true)
      const start = localOffset + 30 + localNameLength + localExtraLength
      const compressed = bytes.slice(start, start + compressedSize)
      if (method === 0) return decoder.decode(compressed)
      if (method !== 8 || typeof DecompressionStream === 'undefined') throw new Error('Your browser cannot read compressed Excel workbooks. Please save as .csv and upload again.')
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat))
      return await new Response(stream).text()
    }
    cursor += 46 + nameLength + extraLength + commentLength
  }
  return null
}

function columnIndex(reference: string) { return [...reference.match(/[A-Z]+/i)![0].toUpperCase()].reduce((total, char) => total * 26 + char.charCodeAt(0) - 64, 0) - 1 }

async function parseXlsx(file: File): Promise<string[][]> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const [sheetXml, sharedXml] = await Promise.all([unzipText(bytes, 'xl/worksheets/sheet1.xml'), unzipText(bytes, 'xl/sharedStrings.xml')])
  if (!sheetXml) throw new Error('Could not find the first worksheet in this Excel file.')
  const parser = new DOMParser()
  const shared = sharedXml ? Array.from(parser.parseFromString(sharedXml, 'application/xml').getElementsByTagName('si')).map((si) => Array.from(si.getElementsByTagName('t')).map((t) => t.textContent ?? '').join('')) : []
  const xml = parser.parseFromString(sheetXml, 'application/xml')
  return Array.from(xml.getElementsByTagName('row')).map((row) => {
    const cells: string[] = []
    for (const cell of Array.from(row.getElementsByTagName('c'))) {
      const index = columnIndex(cell.getAttribute('r') ?? 'A1')
      const type = cell.getAttribute('t')
      const value = type === 'inlineStr' ? Array.from(cell.getElementsByTagName('t')).map((t) => t.textContent ?? '').join('') : cell.getElementsByTagName('v')[0]?.textContent ?? ''
      cells[index] = type === 's' ? shared[Number(value)] ?? '' : value
    }
    return cells.map((cell) => cell ?? '')
  }).filter((row) => row.some((cell) => cell.trim()))
}

function toRecords(matrix: string[][]): StudentRow[] {
  if (matrix.length < 2) throw new Error('The spreadsheet needs a header row and at least one student row.')
  const normalize = (value: string) => value.trim().toLowerCase().replace(/[\s-]+/g, '_')
  const headerRow = matrix[0]?.map(normalize)
  const aliases: Record<string, string> = { name: 'student_name', student: 'student_name', class_name: 'class', classroom: 'class', section_name: 'section', dob: 'date_of_birth', student_phone: 'phone', parent_name: 'guardian_name', parent_phone: 'guardian_phone', parent_email: 'guardian_email', siblings_json: 'siblings', concessions_json: 'concessions' }
  const positions = new Map(headerRow?.map((header, index) => [aliases[header] ?? header, index]))
  const missing = ['student_name', 'class', 'section'].filter((field) => !positions.has(field))
  if (missing.length) throw new Error(`Missing required column(s): ${missing.join(', ')}.`)
  return matrix.slice(1).map((cells) => {
    const get = (header: string) => cells[positions.get(header) ?? -1]?.trim() ?? ''
    let dob = get('date_of_birth')
    if (/^\d+(\.\d+)?$/.test(dob) && Number(dob) > 1000) {
      const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(dob) * 86400000))
      dob = date.toISOString().slice(0, 10)
    }
    return Object.fromEntries([...positions.keys()].map((header) => [header, header === 'date_of_birth' ? dob : get(header)])) as StudentRow
  }).filter((row) => Object.values(row).some(Boolean))
}

export function StudentsWorkspace({
  orgId,
  students: initialStudents,
  classes,
  sections,
  details,
  houses,
  subjects,
  initialClass,
  initialSection,
  addStudent = false,
  editStudent,
}: {
  orgId: string
  students: Student[]
  classes: SchoolClass[]
  sections: Section[]
  details: StudentDetail[]
  houses: Array<{ id: string; name: string }>
  subjects: Array<{ id: string; name: string; class_id: string; section_id: string }>
  initialClass?: string
  initialSection?: string
  addStudent?: boolean
  editStudent?: string
}) {
  const initialEditedStudent = editStudent ? initialStudents.find((s) => s.id === editStudent) ?? null : null
  const validInitialClass = initialClass && classes.some((c) => c.id === initialClass) ? initialClass : 'all'
  const validInitialSection = initialSection && sections.some(s => s.id === initialSection && s.class_id === validInitialClass)
    ? initialSection : 'all'

  const [students, setStudents] = useState(initialStudents)
  const [rows, setRows] = useState<StudentRow[]>([])
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [bulkOpen, setBulkOpen] = useState(false)
  const [editorOpen, setEditorOpen] = useState(Boolean(addStudent || initialEditedStudent))
  const [editing, setEditing] = useState<Student | null>(initialEditedStudent)
  const [viewing, setViewing] = useState<Student | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [classFilter, setClassFilter] = useState(validInitialClass)
  const [sectionFilter, setSectionFilter] = useState(validInitialSection)
  const [hostlerFilter, setHostlerFilter] = useState('all')
  const [assignments, setAssignments] = useState<Record<string, { classId: string; sectionId: string }>>({})
  const [isPending, startTransition] = useTransition()
  const router = useRouter()
  const sectionsByClass = useMemo(() => sections.reduce<Record<string, Section[]>>((memo, item) => { (memo[item.class_id] ??= []).push(item); return memo }, {}), [sections])
  const lastQueryAction = useRef(`${addStudent ? 'add' : ''}:${editStudent ?? ''}`)
  useEffect(() => setStudents(initialStudents), [initialStudents])
  useEffect(() => {
    setClassFilter(validInitialClass)
    setSectionFilter(validInitialSection)
  }, [validInitialClass, validInitialSection])
  useEffect(() => {
    const queryAction = `${addStudent ? 'add' : ''}:${editStudent ?? ''}`
    if (queryAction === lastQueryAction.current) return
    lastQueryAction.current = queryAction
    if (editStudent) {
      const target = initialStudents.find((s) => s.id === editStudent) ?? null
      if (target) { setEditing(target); setEditorOpen(true) }
    } else if (addStudent) {
      setEditing(null)
      setEditorOpen(true)
    }
  }, [addStudent, editStudent, initialStudents])

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    setError(''); setNotice(''); setRows([]); setFileName('')
    if (!file) return
    try {
      const matrix = file.name.toLowerCase().endsWith('.csv') ? parseCsv(await file.text()) : await parseXlsx(file)
      const parsed = toRecords(matrix)
      if (parsed.length > 500) throw new Error('Import up to 500 students per upload.')
      setRows(parsed); setFileName(file.name)
    } catch (cause) { const message = cause instanceof Error ? cause.message : 'Could not read this file.'; setError(message); toast.error(message) }
  }

  function doImport() {
    setError(''); setNotice('')
    startTransition(async () => {
      try { const result = await importStudents(orgId, rows); const message = `${result.imported} students imported. ${result.parentsCreated} parent accounts linked or invited.`; setNotice(message); toast.success(message); if (result.parentWarnings.length) toast.warning(result.parentWarnings.join(' ')); setError(result.parentWarnings.join('\n')); setRows([]); setFileName(''); router.refresh() }
      catch (cause) { const message = cause instanceof Error ? cause.message : 'Import failed.'; setError(message); toast.error(message) }
    })
  }

  function saveAssignment(student: Student) {
    const assignment = assignments[student.id] ?? { classId: student.class_id, sectionId: student.section_id }
    setError(''); setNotice('')
    startTransition(async () => {
      try { await assignStudent(orgId, student.id, assignment.classId, assignment.sectionId); setStudents((current) => current.map((item) => item.id === student.id ? { ...item, class_id: assignment.classId, section_id: assignment.sectionId } : item)); const message = `Updated ${student.student_name}'s class and section.`; setNotice(message); toast.success(message); router.refresh() }
      catch (cause) { const message = cause instanceof Error ? cause.message : 'Could not update student.'; setError(message); toast.error(message) }
    })
  }

  const detailMap = useMemo(() => new Map(details.map(item => [item.student_id, item])), [details])
  const term = searchQuery.trim().toLowerCase()
  const visible = students.filter(item =>
    (classFilter === 'all' || item.class_id === classFilter) &&
    (sectionFilter === 'all' || item.section_id === sectionFilter) &&
    (hostlerFilter === 'all' || detailMap.get(item.id)?.details?.is_hostler === 'Yes') &&
    [item.student_name, item.admission_number, item.guardian_name, item.guardian_phone, item.guardian_email]
      .some(value => value?.toLowerCase().includes(term)))
  const grid = '@min-[860px]:grid-cols-[minmax(170px,1.35fr)_minmax(140px,1fr)_minmax(235px,1.2fr)_135px]'
  const profile = viewing ? detailMap.get(viewing.id) : undefined
  const profileSection = viewing && sections.find(s => s.id === viewing.section_id)
  const edit = (item: Student | null) => { setViewing(null); setEditing(item); setEditorOpen(true) }

  return (
    <SchoolDirectory
      scene="playground"
      title="Students"
      summary={`${visible.length} of ${countLabel(students.length, 'student')} · ${countLabel(classes.length, 'class', 'classes')} · ${countLabel(sections.length, 'section')}`}
      actions={<>
        <Button variant="outline" asChild className={directory.secondary}>
          <Link href={`/dashboard/${orgId}/school`}>Manage classes</Link>
        </Button>
        <Button variant="outline" className={directory.secondary} onClick={() => { setError(''); setNotice(''); setBulkOpen(true) }}>
          <Upload aria-hidden="true" className="size-4" />Bulk upload
        </Button>
        <Button className={directory.primary} onClick={() => edit(null)}><Plus aria-hidden="true" className="size-4" />Add student</Button>
      </>}
      filters={<>
        <DirectorySearch label="Search students, IDs or guardians" placeholder="Search students" value={searchQuery} onChange={setSearchQuery} />
        <select aria-label="Filter by class" className={directory.filter} value={classFilter} onChange={e => { setClassFilter(e.target.value); setSectionFilter('all') }}>
          <option value="all">All classes</option>
          {classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        {classFilter !== 'all' && (
          <select aria-label="Filter by section" className={directory.filter} value={sectionFilter} onChange={e => setSectionFilter(e.target.value)}>
            <option value="all">All sections</option>
            {sectionsByClass[classFilter]?.map(item => <option key={item.id} value={item.id}>Section {item.name}</option>)}
          </select>
        )}
        <select aria-label="Hostel filter" className={directory.filter} value={hostlerFilter} onChange={e => setHostlerFilter(e.target.value)}>
          <option value="all">All students</option>
          <option value="hostler">Hostellers only</option>
        </select>
      </>}
    >
      {(error || notice) && !bulkOpen && <p role="status" className={cn('px-5 py-3 text-[13px] whitespace-pre-line', error ? 'text-rose-700' : 'text-emerald-700')}>{error || notice}</p>}
      {!!visible.length && (
        <div className={cn(directory.heading, grid)}>
          <span>Student / Admission no.</span><span>Guardian</span><span>Class & section</span><span className="text-right">Actions</span>
        </div>
      )}
      {visible.map(student => {
        const value = assignments[student.id] ?? { classId: student.class_id, sectionId: student.section_id }
        const choices = sectionsByClass[value.classId] ?? []
        const detail = detailMap.get(student.id)
        const changed = value.classId !== student.class_id || value.sectionId !== student.section_id
        return (
          <div key={student.id} className={cn(directory.row, grid, 'group grid-cols-1 @min-[500px]:grid-cols-2')}>
            <button type="button" aria-haspopup="dialog" onClick={() => setViewing(student)}
              className="flex min-w-0 cursor-pointer items-center gap-3 rounded-lg text-left focus-visible:outline-blue-600">
              <PersonAvatar name={student.student_name} src={detail?.profile_picture_url} />
              <span className="min-w-0">
                <span className="block truncate font-semibold text-slate-900 group-hover:text-[#1556ad]">{student.student_name}</span>
                <span className="block truncate text-xs leading-5 text-[#376ba8] tabular-nums">{student.admission_number || 'No admission number'}</span>
                {(detail?.details?.is_hostler === 'Yes' || detail?.details?.transport_available === 'Yes') && (
                  <span className="mt-1 flex flex-wrap gap-1">
                    {detail.details.is_hostler === 'Yes' && <span className={directory.tag}>Hosteller</span>}
                    {detail.details.transport_available === 'Yes' && <span className={directory.tag}>Transport</span>}
                  </span>
                )}
              </span>
            </button>
            <button type="button" onClick={() => setViewing(student)} className="min-w-0 cursor-pointer rounded-lg text-left focus-visible:outline-blue-600">
              <span className="block truncate">{student.guardian_name || '—'}</span>
              <span className="block truncate text-xs leading-5 text-slate-500 tabular-nums">{student.guardian_phone || student.guardian_email || '—'}</span>
            </button>
            <div className="flex min-w-0 gap-2">
              <select aria-label={`Class for ${student.student_name}`} className={cn(directory.filter, 'h-9 w-3/5')} value={value.classId}
                onChange={event => {
                  const classId = event.target.value
                  setAssignments(current => ({ ...current, [student.id]: { classId, sectionId: sectionsByClass[classId]?.[0]?.id ?? '' } }))
                }}>
                {!classes.some(item => item.id === value.classId) && <option value={value.classId} disabled>Former class</option>}
                {classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              <select aria-label={`Section for ${student.student_name}`} className={cn(directory.filter, 'h-9 w-2/5')} value={value.sectionId}
                onChange={event => {
                  const sectionId = event.target.value
                  setAssignments(current => ({ ...current, [student.id]: { ...value, sectionId } }))
                }}>
                {!choices.length && <option value="">None</option>}
                {choices.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-2 @min-[500px]:justify-end">
              <Button size="sm" variant="outline" className={cn(directory.secondary, 'h-8 px-2 text-xs', changed && 'border-blue-200 text-[#1556ad]')}
                disabled={isPending || !value.sectionId || !changed} onClick={() => saveAssignment(student)}>Save</Button>
              <Button size="sm" variant="ghost" className="h-8 cursor-pointer gap-1 px-2 text-xs text-[#1556ad] hover:bg-blue-50 hover:text-[#10468f]" onClick={() => edit(student)}>
                <Pencil aria-hidden="true" className="size-3.5" />Edit
              </Button>
            </div>
          </div>
        )
      })}
      {!visible.length && <DirectoryEmpty title={students.length ? 'No matching students' : 'No students yet'} hint={students.length ? 'Try a different search or class filter.' : 'Add your first student or upload a spreadsheet.'} />}

      {editorOpen && (
        <StudentEditorSheet orgId={orgId} open={editorOpen} onOpenChange={setEditorOpen} student={editing}
          detail={editing ? detailMap.get(editing.id) : undefined} classes={classes} sections={sections} subjects={subjects} houses={houses}
          initialClass={classFilter === 'all' ? undefined : classFilter} initialSection={sectionFilter === 'all' ? undefined : sectionFilter}
          onSaved={warning => {
            setError(warning || '')
            setNotice(editing ? 'Student details updated.' : 'Student added.')
            if (editing) setAssignments(current => { const copy = { ...current }; delete copy[editing.id]; return copy })
          }} />
      )}
      <Sheet open={bulkOpen} onOpenChange={setBulkOpen}>
        <SchoolSheetContent scene="backpack" title="Bulk upload students" description="Import up to 500 students from Excel or CSV.">
          <div className={schoolForm.scrollBody}>
            <SchoolFormSection title="Prepare your file" icon={Download} tone="blue">
              <p className="text-[13px] leading-5 text-slate-600">Use existing class and section names. Enter siblings and concessions as JSON lists. Add photos after import.</p>
              <Button variant="outline" asChild className={directory.secondary}>
                <a href="/student-import-template.csv" download><Download aria-hidden="true" className="size-4" />Download template</a>
              </Button>
            </SchoolFormSection>
            <SchoolFormSection title="Choose a spreadsheet" icon={FileSpreadsheet} tone="green">
              <Label htmlFor="student-file" className={schoolForm.label}>Excel (.xlsx) or CSV file</Label>
              <Input id="student-file" type="file" className={schoolForm.file} accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={handleFile} />
              {fileName && <p className="text-[13px] wrap-anywhere text-slate-600">{fileName} · {rows.length} students ready</p>}
              {!!rows.length && (
                <div className="overflow-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs [&_td]:p-2 [&_th]:p-2">
                    <thead className="bg-slate-50 text-slate-600"><tr><th>Student</th><th>Class</th><th>Section</th></tr></thead>
                    <tbody>{rows.slice(0, 8).map((row, i) => (
                      <tr className="border-t border-slate-100" key={i}><td>{row.student_name || 'Missing name'}</td><td>{schoolClassName(row.class) ?? 'Unavailable class'}</td><td>{row.section}</td></tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
              <p className="text-xs leading-5 text-amber-800">Importing can send parent invitations to the guardian emails in your file.</p>
              {(!classes.length || !sections.length) && <p className="text-[13px] text-amber-800">Create classes and sections before importing.</p>}
              {notice && <p role="status" className="text-[13px] text-emerald-700">{notice}</p>}
            </SchoolFormSection>
          </div>
          <SchoolSheetFooter error={error}>
            <SheetClose asChild><Button variant="outline" className={schoolForm.secondary}>Close</Button></SheetClose>
            <Button className={schoolForm.primary} onClick={doImport} disabled={isPending || !rows.length || !classes.length || !sections.length}>
              {isPending ? 'Importing…' : rows.length ? `Import ${countLabel(rows.length, 'student')}` : 'Import students'}
            </Button>
          </SchoolSheetFooter>
        </SchoolSheetContent>
      </Sheet>

      <Sheet open={!!viewing} onOpenChange={open => { if (!open) setViewing(null) }}>
        {viewing && (
          <SchoolSheetContent scene="discovery" title="Student profile" description={viewing.admission_number || 'Student details'}>
            <div className={schoolForm.scrollBody}>
              <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 py-5">
                <PersonAvatar name={viewing.student_name} src={profile?.profile_picture_url} large />
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-semibold tracking-tight wrap-anywhere">{viewing.student_name}</h2>
                  <p className="mt-1 text-[13px] text-slate-500">
                    {classes.find(c => c.id === viewing.class_id)?.name ?? 'Former class'}
                    {profileSection && ` · Section ${profileSection.name}`}
                  </p>
                </div>
                <DirectoryStatus status={viewing.status} />
              </div>
              <SchoolFormSection icon={User} title="Personal details" tone="blue">
                <ProfileFields entries={[
                  ['Gender', viewing.gender], ['Date of birth', viewing.date_of_birth], ['Blood group', profile?.details?.blood_group],
                  ['Religion', profile?.details?.religion], ['Hosteller', profile?.details?.is_hostler], ['Transport', profile?.details?.transport_available],
                ]} />
              </SchoolFormSection>
              <SchoolFormSection icon={Home} title="Guardian & contact" tone="green">
                <ProfileFields entries={[
                  ['Guardian', viewing.guardian_name], ['Phone', viewing.guardian_phone], ['Email', viewing.guardian_email],
                  ['Address', [profile?.details?.address_line_1, profile?.details?.city].filter(Boolean).join(', ')],
                ]} />
              </SchoolFormSection>
              <SchoolFormSection icon={GraduationCap} title="Enrolment" tone="amber">
                <ProfileFields entries={[
                  ['Admission date', profile?.details?.admission_date], ['Roll number', String(viewing.roll_number ?? '')],
                  ['House', houses.find(h => h.id === profile?.house_id)?.name],
                  ['Active fee', profile?.active_fee == null ? null : '₹' + Number(profile.active_fee).toLocaleString('en-IN')],
                ]} />
              </SchoolFormSection>
              <p className="py-4 text-xs text-slate-500">Last updated {[viewing.updated_at, profile?.updated_at].filter(Boolean).sort().at(-1)?.slice(0, 10) || '—'}</p>
            </div>
            <SchoolSheetFooter error={null}>
              <SheetClose asChild><Button variant="outline" className={schoolForm.secondary}>Close</Button></SheetClose>
              <Button className={schoolForm.primary} onClick={() => edit(viewing)}><Pencil aria-hidden="true" className="size-4" />Edit student</Button>
            </SchoolSheetFooter>
          </SchoolSheetContent>
        )}
      </Sheet>
    </SchoolDirectory>
  )
}

function ProfileFields({ entries }: { entries: [string, string | null | undefined][] }) {
  return (
    <dl className={schoolForm.grid}>
      {entries.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-slate-500">{label}</dt>
          <dd className="mt-1 text-[13px] font-medium wrap-anywhere text-slate-800 tabular-nums">{value || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}
