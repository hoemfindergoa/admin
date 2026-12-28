'use client'

import { FormEvent, ReactNode, useId, useState, useTransition, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, ChevronDown, Plus, Trash2, Wand2, User, Home, Users, Briefcase, GraduationCap, Link2, BookOpen, School, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet } from '@/components/ui/sheet'
import { SchoolFormSection, SchoolSheetContent, SchoolSheetFooter, schoolForm } from '@/components/school-form'
import { saveStudent } from '@/app/dashboard/[orgId]/students/actions'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

type Option = { id: string; name: string }
type Detail = { student_id: string; house_id: string | null; active_fee: number | null; optional_subjects: string[]; details: Record<string, string | null>; siblings: Array<{ name: string; class: string }>; concessions: Array<{ name: string; amount: string; note: string }>; profile_picture_path: string | null; profile_picture_url?: string | null; updated_at: string; updated_by_email: string | null }
type Student = { id: string; student_name: string; admission_number: string | null; date_of_birth: string | null; gender: string | null; guardian_name: string | null; guardian_phone: string | null; guardian_email: string | null; class_id: string; section_id: string; status: string;[key: string]: unknown }
type Props = { initialClass?: string; initialSection?: string; orgId: string; open: boolean; onOpenChange: (open: boolean) => void; onSaved?: (warning: string | null) => void; student?: Student | null; detail?: Detail | null; classes: Array<Option & { name: string }>; sections: Array<Option & { class_id: string }>; subjects: Array<Option & { class_id: string; section_id: string }>; houses: Option[] }

const basic = [
  ['student_name', 'Student name', 'required'],
  ['date_of_birth', 'Date of birth', 'date'],
  ['phone', 'Phone', 'required'],
  ['gender', 'Gender', 'select:Female,Male,Other'],
  ['email', 'Email', 'email']
] as const

const personal = [
  ['transport_type', 'Transport Type', 'select:School bus,Self transport,Parent pickup,Walking'],
  ['nationality', 'Nationality'],
  ['place_of_birth', 'Place of birth'],
  ['identity_mark', 'Identity mark'],
  ['pen_no', 'PEN no.'],
  ['apaar_id', 'APAAR ID'],
  ['student_code', 'Student code'],
  ['birth_certificate', 'Birth Certificate'],
  ['admission_date', 'Admission Date', 'date'],
  ['aadhaar', 'Aadhaar'],
  ['pan', 'PAN'],
  ['blood_group', 'Blood Group', 'select:A+,A-,B+,B-,AB+,AB-,O+,O-'],
  ['is_hostler', 'Is Hostler', 'select:Yes,No'],
  ['transport_available', 'Transport Available', 'select:Yes,No']
] as const

const detailSections: Array<{ title: string; icon: LucideIcon; fields: Array<[string, string, string?]> }> = [
  { title: 'Address Information', icon: Home, fields: [['address_line_1', 'Address line 1'], ['address_line_2', 'Address line 2'], ['city', 'City'], ['state', 'State'], ['postal_code', 'Postal code'], ['country', 'Country']] },
  { title: 'Father Details', icon: Users, fields: [['father_name', "Father's name"], ['father_phone', "Father's contact number"], ['father_email', "Father's email", 'email'], ['father_qualification', 'Educational qualification'], ['father_occupation', 'Occupation'], ['father_annual_income', 'Annual income', 'number'], ['father_office_phone', 'Office contact number'], ['father_aadhaar', 'Aadhaar']] },
  { title: 'Mother Details', icon: Users, fields: [['mother_name', "Mother's name"], ['mother_phone', "Mother's contact number"], ['mother_email', "Mother's email", 'email'], ['mother_qualification', 'Educational qualification'], ['mother_occupation', 'Occupation'], ['mother_annual_income', 'Annual income', 'number'], ['mother_office_phone', 'Office contact number'], ['mother_aadhaar', 'Aadhaar']] },
  { title: 'Guardian & Emergency', icon: Briefcase, fields: [['guardian_name', 'Guardian name'], ['guardian_phone', 'Guardian contact number'], ['guardian_email', 'Guardian email', 'email'], ['guardian_relation', 'Relationship'], ['guardian_address', 'Guardian address'], ['emergency_contact', 'Emergency contact number']] },
  { title: 'Previous School', icon: GraduationCap, fields: [['previous_organization', 'Previous organization'], ['previous_institute', 'Last institute attended'], ['tc_number', 'TC number'], ['previous_class', 'Previous class'], ['previous_percentage', 'Previous percentage', 'number'], ['special_needs', 'Special needs']] },
]

function Field({ id, label, kind, value, onChange, required, className }: { id: string; label: string; kind?: string; value?: string; onChange?: (value: string) => void; required?: boolean; className?: string }) {
  const parsed = kind?.startsWith('select:') ? kind.slice(7).split(',') : null
  return (
    <div className={cn(schoolForm.field, className)}>
      <Label htmlFor={id} className={schoolForm.label}>
        {label}{required && <span className="text-rose-500"> *</span>}
      </Label>
      {parsed ? (
        <select
          id={id} name={id} required={required}
          value={onChange ? value ?? '' : undefined}
          defaultValue={onChange ? undefined : value ?? ''}
          onChange={(event) => onChange?.(event.target.value)}
          className={selectControl}
        >
          <option value="">Select…</option>
          {parsed.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : (
        <Input
          id={id} name={id}
          type={kind === 'date' ? 'date' : kind === 'number' ? 'number' : kind === 'email' ? 'email' : 'text'}
          step={id === 'active_fee' ? '0.01' : undefined}
          min={kind === 'number' ? '0' : undefined}
          required={required}
          value={onChange ? value : undefined}
          defaultValue={onChange ? undefined : value}
          onChange={(event) => onChange?.(event.target.value)}
          className={schoolForm.control}
        />
      )}
    </div>
  )
}

const selectControl = cn(schoolForm.control, 'w-full cursor-pointer border px-3')

function CollapsibleSection({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false)
  const contentId = useId()
  return (
    <section className="border-b border-slate-100" onInvalidCapture={() => setExpanded(true)}>
      <button type="button" aria-expanded={expanded} aria-controls={contentId} onClick={() => setExpanded(value => !value)}
        className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-lg py-3 text-left text-sm font-semibold text-slate-800 hover:text-[#1556ad] focus-visible:outline-blue-600">
        <span className="flex items-center gap-2.5">
          <span className={cn('grid size-7 place-items-center rounded-lg', expanded ? 'bg-blue-50 text-[#1556ad]' : 'bg-slate-100 text-slate-600')}>
            <Icon className="size-4" aria-hidden="true" />
          </span>
          {title}
        </span>
        <ChevronDown aria-hidden="true" className={cn('size-4 shrink-0 text-slate-500 transition-transform', expanded && 'rotate-180')} />
      </button>
      <div id={contentId} hidden={!expanded} className="pb-4">{children}</div>
    </section>
  )
}

export function StudentEditorSheet({ initialClass, initialSection, orgId, open, onOpenChange, onSaved, student, detail, classes, sections, subjects, houses }: Props) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const formerClass = student && !classes.some(item => item.id === student.class_id)
  const [classId, setClassId] = useState(formerClass ? '' : student?.class_id ?? initialClass ?? '')
  const [sectionId, setSectionId] = useState(formerClass ? '' : student?.section_id ?? initialSection ?? '')
  const [houseId, setHouseId] = useState(detail?.house_id ?? '')
  const [newHouse, setNewHouse] = useState('')
  const [siblings, setSiblings] = useState(detail?.siblings ?? [])
  const [concessions, setConcessions] = useState(detail?.concessions ?? [])
  const [optionalSubjects, setOptionalSubjects] = useState(detail?.optional_subjects ?? [])
  const [profile, setProfile] = useState<File | null>(null)
  const [profilePreview, setProfilePreview] = useState<string | null>(null)
  const [error, setError] = useState('')

  // Custom Admission Number State
  const [admissionNo, setAdmissionNo] = useState(student?.admission_number ?? '')

  useEffect(() => {
    if (!profile) {
      setProfilePreview(null)
      return
    }
    const objectUrl = URL.createObjectURL(profile)
    setProfilePreview(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [profile])

  const detailValue = (key: string) => detail?.details?.[key] ?? ''
  const basicValue = (id: string) => id === 'student_name' ? student?.student_name ?? undefined : id === 'roll_number' ? String(student?.roll_number ?? '') : id === 'transport_type' ? String(student?.transport_type ?? '') : id === 'email' ? String(student?.email ?? '') : id === 'phone' ? String(student?.phone ?? '') : id === 'date_of_birth' ? student?.date_of_birth ?? undefined : id === 'gender' ? student?.gender ?? undefined : detailValue(id)

  const classSections = sections.filter((section) => section.class_id === classId)
  const sectionSubjects = subjects.filter((subject) => subject.class_id === classId && subject.section_id === sectionId)

  const generateAdmissionNo = () => {
    const year = new Date().getFullYear();
    const random = Math.floor(1000 + Math.random() * 9000);
    setAdmissionNo(`ADM${year}${random}`);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('')
    const form = event.currentTarget
    const formData = new FormData(form)
    formData.set('student_id', student?.id ?? '')
    formData.set('class_id', classId); formData.set('section_id', sectionId); formData.set('house_id', houseId)
    formData.set('new_house_name', newHouse)

    // Explicitly set admission number
    formData.set('admission_number', admissionNo)

    formData.set('siblings', JSON.stringify(siblings)); formData.set('concessions', JSON.stringify(concessions)); formData.set('optional_subjects', JSON.stringify(optionalSubjects))
    if (detail?.profile_picture_path) formData.set('existing_profile_picture_path', detail.profile_picture_path)
    if (profile) formData.set('profile_picture', profile)
    startTransition(async () => {
      try { const result = await saveStudent(orgId, formData); toast.success(student ? 'Student details updated.' : 'Student created successfully.'); onOpenChange(false); onSaved?.(result.warning); router.refresh() }
      catch (cause) { const message = cause instanceof Error ? cause.message : 'Could not save student.'; setError(message); toast.error(message) }
    })
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SchoolSheetContent scene="backpack" title={student ? 'Edit student' : 'Add student'} description={student?.student_name || 'Enter the student’s enrolment and contact details.'}>
        <form id="student-form" onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className={schoolForm.scrollBody}>
            <SchoolFormSection title="Enrolment" icon={GraduationCap} tone="blue">
              <div className={schoolForm.grid}>
                <div className={schoolForm.field}>
                  <Label htmlFor="student-class" className={schoolForm.label}>Class <span className="text-rose-600">*</span></Label>
                  <select id="student-class" required value={classId} onChange={event => { setClassId(event.target.value); setSectionId(''); setOptionalSubjects([]) }} className={selectControl}>
                    <option value="">{formerClass ? 'Select new class' : 'Select class'}</option>
                    {classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </div>
                <div className={schoolForm.field}>
                  <Label htmlFor="student-section" className={schoolForm.label}>Section <span className="text-rose-600">*</span></Label>
                  <select id="student-section" required value={sectionId} onChange={event => { setSectionId(event.target.value); setOptionalSubjects([]) }} className={selectControl}>
                    <option value="">{classId && !classSections.length ? 'No sections yet' : 'Select section'}</option>
                    {classSections.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </div>
                <div className={schoolForm.field}>
                  <Label htmlFor="admission_number" className={schoolForm.label}>Admission number <span className="text-rose-600">*</span></Label>
                  <div className="flex gap-2">
                    <Input id="admission_number" required value={admissionNo} onChange={e => setAdmissionNo(e.target.value)} placeholder="e.g. ADM20260001" className={schoolForm.control} />
                    <Button type="button" onClick={generateAdmissionNo} variant="outline" className={cn(schoolForm.secondary, 'shrink-0 px-3 text-[#1556ad]')} title="Generate admission number" aria-label="Generate admission number">
                      <Wand2 className="size-4" />
                    </Button>
                  </div>
                </div>
                <Field id="roll_number" label="Roll number" value={basicValue('roll_number')} />
              </div>
              {classId && !classSections.length && <p className="text-xs text-amber-800">Add a section for this class in Manage School before saving.</p>}
            </SchoolFormSection>
            <SchoolFormSection title="Student details" icon={User} tone="green">
              <div className={schoolForm.grid}>
                {basic.map(([id, label, kind]) => <Field key={id} id={id} label={label} kind={kind} required={kind === 'required'} value={basicValue(id)} />)}
                <Field id="active_fee" label="Active fee (₹)" kind="number" value={detail?.active_fee == null ? '' : String(detail.active_fee)} />
              </div>
              <div className="flex items-center gap-3">
                {profilePreview || detail?.profile_picture_url ? (
                  <img src={profilePreview || detail?.profile_picture_url!} alt="Student profile" className="size-14 shrink-0 rounded-full object-cover ring-1 ring-blue-100" />
                ) : (
                  <span className="grid size-14 shrink-0 place-items-center rounded-full bg-blue-50 text-[#1556ad]"><Camera className="size-5" aria-hidden="true" /></span>
                )}
                <div className="min-w-0 flex-1">
                  <Label htmlFor="profile_picture" className={schoolForm.label}>Profile photo</Label>
                  <Input id="profile_picture" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setProfile(e.target.files?.[0] ?? null)} className={cn(schoolForm.file, 'mt-1.5')} />
                  <p className="mt-1 text-xs text-slate-500">JPG, PNG or WebP up to 5 MB</p>
                </div>
              </div>
              <p className="rounded-xl bg-blue-50/70 px-3 py-2 text-xs leading-5 text-[#10468f]">Providing a guardian email can send an invitation to the parent portal.</p>
            </SchoolFormSection>
            <CollapsibleSection title="House & optional subjects" icon={School}>
              <div className={schoolForm.grid}>
                <div className={schoolForm.field}>
                  <Label htmlFor="student-house" className={schoolForm.label}>House</Label>
                  <select id="student-house" value={houseId} onChange={event => { setHouseId(event.target.value); setNewHouse('') }} className={selectControl}>
                    <option value="">No house</option>
                    {houses.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </div>
                <div className={schoolForm.field}>
                  <Label htmlFor="new_house_name" className={schoolForm.label}>Or create a house</Label>
                  <Input id="new_house_name" name="new_house_name" placeholder="House name" value={newHouse} onChange={event => { setNewHouse(event.target.value); if (event.target.value) setHouseId('') }} className={schoolForm.control} />
                </div>
              </div>
              {!!sectionSubjects.length && (
                <fieldset className="mt-4 grid gap-2 min-[520px]:grid-cols-2">
                  <legend className={cn(schoolForm.label, 'mb-2')}>Optional subjects</legend>
                  {sectionSubjects.map(subject => (
                    <label key={subject.id} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-2.5 text-[13px] has-checked:border-blue-200 has-checked:bg-blue-50">
                      <input type="checkbox" className="size-4 accent-[#1556ad]" checked={optionalSubjects.includes(subject.id)}
                        onChange={event => setOptionalSubjects(current => event.target.checked ? [...current, subject.id] : current.filter(id => id !== subject.id))} />
                      {subject.name}
                    </label>
                  ))}
                </fieldset>
              )}
            </CollapsibleSection>
            <CollapsibleSection title="Personal and Identity Details" icon={Link2}>
              <div className={schoolForm.grid}>
                {personal.map(([id, label, kind]) => <Field key={id} id={id} label={label} kind={kind} value={basicValue(id)} />)}
              </div>
            </CollapsibleSection>

            {detailSections.map((section) => (
              <CollapsibleSection key={section.title} title={section.title} icon={section.icon}>
                <div className={schoolForm.grid}>
                  {section.fields.map(([id, label, kind]) => <Field key={id} id={id} label={label} kind={kind} value={id === 'guardian_name' ? student?.guardian_name ?? undefined : id === 'guardian_phone' ? student?.guardian_phone ?? undefined : id === 'guardian_email' ? student?.guardian_email ?? undefined : detailValue(id)} />)}
                </div>
              </CollapsibleSection>
            ))}

            <CollapsibleSection title="Siblings" icon={Users}>
              <div className="space-y-3">
                {siblings.map((item, index) => (
                  <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <Input aria-label="Sibling name" placeholder="Sibling name" value={item.name} onChange={(event) => setSiblings((current) => current.map((row, i) => i === index ? { ...row, name: event.target.value } : row))} className={schoolForm.control} />
                    <Input aria-label="Sibling class" placeholder="Class" value={item.class} onChange={(event) => setSiblings((current) => current.map((row, i) => i === index ? { ...row, class: event.target.value } : row))} className={schoolForm.control} />
                    <Button type="button" size="icon" variant="ghost" aria-label="Remove sibling" onClick={() => setSiblings((current) => current.filter((_, i) => i !== index))} className="size-10 cursor-pointer rounded-lg text-rose-600 hover:bg-rose-50 hover:text-rose-700"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={() => setSiblings((current) => [...current, { name: '', class: '' }])} className={cn(schoolForm.secondary, 'h-9 text-[#1556ad]')}><Plus className="mr-2 h-4 w-4" />Add sibling</Button>
              </div>
            </CollapsibleSection>

            <CollapsibleSection title="Concession Details" icon={BookOpen}>
              <div className="space-y-3">
                {concessions.map((item, index) => (
                  <div key={index} className="grid gap-2 sm:grid-cols-[1fr_140px_1fr_auto]">
                    <Input aria-label="Concession" placeholder="Concession" value={item.name} onChange={(event) => setConcessions((current) => current.map((row, i) => i === index ? { ...row, name: event.target.value } : row))} className={schoolForm.control} />
                    <Input aria-label="Concession amount" placeholder="Amount" type="number" min="0" value={item.amount} onChange={(event) => setConcessions((current) => current.map((row, i) => i === index ? { ...row, amount: event.target.value } : row))} className={schoolForm.control} />
                    <Input aria-label="Concession note" placeholder="Note" value={item.note} onChange={(event) => setConcessions((current) => current.map((row, i) => i === index ? { ...row, note: event.target.value } : row))} className={schoolForm.control} />
                    <Button type="button" size="icon" variant="ghost" aria-label="Remove concession" onClick={() => setConcessions((current) => current.filter((_, i) => i !== index))} className="size-10 cursor-pointer rounded-lg text-rose-600 hover:bg-rose-50 hover:text-rose-700"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={() => setConcessions((current) => [...current, { name: '', amount: '', note: '' }])} className={cn(schoolForm.secondary, 'h-9 text-[#1556ad]')}><Plus className="mr-2 h-4 w-4" />Add concession</Button>
              </div>
            </CollapsibleSection>

            {detail && <p suppressHydrationWarning className="py-4 text-xs leading-5 wrap-anywhere text-slate-500 tabular-nums">Last updated {new Date(detail.updated_at).toLocaleString()} · {detail.updated_by_email ?? 'School staff'}</p>}
          </div>
          <SchoolSheetFooter error={error}>
            <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)} className={schoolForm.secondary}>Cancel</Button>
            <Button type="submit" disabled={pending} className={schoolForm.primary}>
              {pending ? 'Saving…' : student ? 'Save changes' : 'Add student'}
            </Button>
          </SchoolSheetFooter>
        </form>
      </SchoolSheetContent>
    </Sheet>
  )
}
