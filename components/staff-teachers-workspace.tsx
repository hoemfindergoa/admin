'use client'

import { FormEvent, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Camera, GraduationCap, School, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetClose } from '@/components/ui/sheet'
import { SchoolFormSection, SchoolSheetContent, SchoolSheetFooter, schoolForm } from '@/components/school-form'
import { directory, DirectoryEmpty, DirectorySearch, DirectoryStatus, PersonAvatar, SchoolDirectory } from '@/components/school-directory'
import { createSchoolTeacher } from '@/app/dashboard/[orgId]/school/actions'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

type SchoolItem = { id: string; name: string }
type StaffData = {
  teachers: (SchoolItem & { email: string; phone: string | null; status: string })[]
  classes: SchoolItem[]
  sections: (SchoolItem & { class_id: string })[]
  subjects: (SchoolItem & { class_id: string; section_id: string })[]
  sectionTeachers: { teacher_id: string; section_id: string }[]
  subjectTeachers: { teacher_id: string; subject_id: string }[]
}
const grid = '@min-[860px]:grid-cols-[1.35fr_1fr_1.2fr_96px_90px]'

export function StaffTeachersWorkspace({ orgId, data }: { orgId: string; data: StaffData }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const form = event.currentTarget
    const formData = new FormData(form)

    // Add teacher image if selected
    if (avatarFile) {
      formData.set('avatar', avatarFile)
    }

    startTransition(async () => {
      try {
        await createSchoolTeacher(orgId, formData)
        form.reset()
        setAvatarFile(null)
        setOpen(false)
        toast.success('Teacher created and invited successfully.')
        router.refresh()
      } catch (cause) {
        const msg = cause instanceof Error ? cause.message : 'Could not add the teacher.'
        setError(msg)
        toast.error(msg)
      }
    })
  }

  const teacherClassNames = (teacherId: string) => (data.sectionTeachers || []).filter((item) => item.teacher_id === teacherId).map((item) => {
    const section = (data.sections || []).find((s) => s.id === item.section_id)
    const schoolClass = (data.classes || []).find((c) => c.id === section?.class_id)
    return schoolClass ? `${schoolClass.name} / ${section?.name}` : null
  }).filter(Boolean)

  const teacherSubjects = (teacherId: string) => (data.subjectTeachers || []).filter((item) => item.teacher_id === teacherId).map((item) => {
    const subject = (data.subjects || []).find((candidate) => candidate.id === item.subject_id)
    if (!subject) return null
    const schoolClass = (data.classes || []).find((candidate) => candidate.id === subject.class_id)
    const section = (data.sections || []).find((candidate) => candidate.id === subject.section_id)
    return `${subject.name} · ${schoolClass?.name ?? 'Class'}${section?.name ? ` / ${section.name}` : ''}`
  }).filter(Boolean)

  const teachers = data.teachers.filter(t => (!status || t.status === status) &&
    [t.name, t.email, t.phone].some(value => value?.toLowerCase().includes(query.trim().toLowerCase())))
  const active = data.teachers.filter(teacher => teacher.status === 'ACTIVE').length

  return (
    <SchoolDirectory
      scene="classroom"
      title="Staff & Teachers"
      summary={`${active} active · ${data.teachers.length - active} pending · ${teachers.length} shown`}
      actions={
        <Button className={directory.primary} onClick={() => { setError(''); setAvatarFile(null); setOpen(true) }}>
          <UserPlus className="size-4" aria-hidden="true" /> Add teacher
        </Button>
      }
      filters={<>
        <DirectorySearch label="Search teachers by name, email or phone" placeholder="Search teachers" value={query} onChange={setQuery} />
        <select className={directory.filter} aria-label="Teacher status" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PENDING">Invitation pending</option>
        </select>
      </>}
    >
      {!!teachers.length && (
        <div className={cn(directory.heading, grid)}>
          <span>Teacher</span><span>Classes & sections</span><span>Subjects</span><span>Status</span><span />
        </div>
      )}
      {teachers.map(teacher => {
        const classes = teacherClassNames(teacher.id)
        const subjects = teacherSubjects(teacher.id)
        return (
          <div className={cn(directory.row, grid, 'grid-cols-2')} key={teacher.id}>
            <div className="col-span-full flex min-w-0 items-center gap-3 @min-[860px]:col-span-1">
              <PersonAvatar name={teacher.name} />
              <div className="min-w-0">
                <h2 className="font-semibold wrap-anywhere text-slate-900">{teacher.name}</h2>
                <p className="mt-0.5 text-xs wrap-anywhere text-[#376ba8]">{teacher.email}</p>
                {teacher.phone && <p className="text-xs text-slate-500 tabular-nums">{teacher.phone}</p>}
              </div>
            </div>
            <div>
              <span className={directory.caption}>Classes</span>
              <div className="flex flex-wrap gap-1">
                {classes.length ? classes.map(name => <span className={directory.tag} key={name}>{name}</span>) : <span className="text-xs text-slate-500">Unassigned</span>}
              </div>
            </div>
            <div>
              <span className={directory.caption}>Subjects</span>
              <div className="flex flex-wrap gap-1">
                {subjects.length ? subjects.map(name => <span className={cn(directory.tag, 'bg-violet-50 text-violet-800')} key={name}>{name}</span>) : <span className="text-xs text-slate-500">Unassigned</span>}
              </div>
            </div>
            <DirectoryStatus status={teacher.status} />
            <Button asChild variant="outline" className={cn(directory.secondary, 'h-8 justify-self-end text-xs text-[#1556ad]')}>
              <Link href={`/dashboard/${orgId}/school`} aria-label={`Assign classes or subjects to ${teacher.name}`}><School aria-hidden="true" className="size-3.5" /> Assign</Link>
            </Button>
          </div>
        )
      })}
      {!teachers.length && <DirectoryEmpty title={data.teachers.length ? 'No matching teachers' : 'No teachers yet'}
        hint={data.teachers.length ? 'Try a different name or invitation status.' : 'Add a teacher to invite them to the teacher portal.'} />}

      <Sheet open={open} onOpenChange={setOpen}>
        <SchoolSheetContent scene="classroom" title="Add teacher" description="Create a teacher profile and send an invitation.">
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className={schoolForm.scrollBody}>
              <SchoolFormSection title="Teacher details" icon={GraduationCap} tone="blue">
                <div className={schoolForm.field}>
                  <Label htmlFor="teacher-name" className={schoolForm.label}>Full name <span className="text-rose-600">*</span></Label>
                  <Input id="teacher-name" name="name" autoComplete="name" required maxLength={120} placeholder="Teacher name" disabled={pending} className={schoolForm.control} />
                </div>
                <div className={schoolForm.grid}>
                  <div className={schoolForm.field}>
                    <Label htmlFor="teacher-email" className={schoolForm.label}>Email address <span className="text-rose-600">*</span></Label>
                    <Input id="teacher-email" name="email" type="email" autoComplete="email" required placeholder="teacher@example.com" disabled={pending} className={schoolForm.control} />
                  </div>
                  <div className={schoolForm.field}>
                    <Label htmlFor="teacher-phone" className={schoolForm.label}>Phone number</Label>
                    <Input id="teacher-phone" name="phone" type="tel" autoComplete="tel" placeholder="Optional" disabled={pending} className={schoolForm.control} />
                  </div>
                </div>
                <p className="rounded-xl bg-blue-50/70 p-3 text-[13px] leading-5 text-[#10468f]">
                  The teacher will receive a sign-in email. Assign classes and subjects in Manage School to give them access to their students.
                </p>
              </SchoolFormSection>
              <SchoolFormSection title="Profile photo" tone="green" icon={Camera}>
                <Input aria-label="Profile photo" type="file" accept="image/jpeg,image/png,image/webp"
                  onChange={event => setAvatarFile(event.target.files?.[0] ?? null)} disabled={pending} className={schoolForm.file} />
                <p className="text-xs text-slate-500">Optional · JPG, PNG or WebP up to 5 MB</p>
              </SchoolFormSection>
            </div>
            <SchoolSheetFooter error={error}>
              <SheetClose asChild><Button type="button" variant="outline" disabled={pending} className={schoolForm.secondary}>Cancel</Button></SheetClose>
              <Button type="submit" disabled={pending} className={schoolForm.primary}>{pending ? 'Sending…' : 'Create & invite'}</Button>
            </SchoolSheetFooter>
          </form>
        </SchoolSheetContent>
      </Sheet>
    </SchoolDirectory>
  )
}
