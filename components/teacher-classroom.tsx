'use client'

import { ArrowUpRight, BookOpen, CalendarCheck, ChevronDown, ClipboardList, GraduationCap, Mail, MessageCircle, Phone, Users } from 'lucide-react'
import Link from 'next/link'
import { SchoolDashboardSurface, SchoolPageHeader } from '@/components/school-dashboard-surface'
import { directory, PersonAvatar } from '@/components/school-directory'
import { OperationsEmpty, operationsPanel } from '@/components/school-operations'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

type Student = {
  id: string
  student_name: string
  admission_number: string | null
  guardian_name: string | null
  guardian_phone: string | null
  guardian_email: string | null
  class_id: string
  section_id: string
}

type FamilyContact = { id: string; name: string | null; phone: string | null; email: string | null }
type Classroom = {
  teacher: { name: string }
  classes: { id: string; name: string }[]
  sections: { id: string; class_id: string; name: string }[]
  subjects: { class_id: string; name: string }[]
  students: Student[]
  parentLinks: { student_id: string; parent_id: string }[]
  parents: FamilyContact[]
}

function FamilyContacts({ student, parents }: { student: Student; parents: FamilyContact[] }) {
  const contacts = parents.length ? parents : [{
    id: student.id,
    name: student.guardian_name,
    phone: student.guardian_phone,
    email: student.guardian_email,
  }]
  const count = parents.length || (student.guardian_phone || student.guardian_email ? 1 : 0)

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" className="h-9 cursor-pointer gap-1.5 rounded-lg px-2 text-xs text-[#1556ad] hover:bg-blue-50 hover:text-[#1556ad] data-[state=open]:bg-blue-50">
          <Users aria-hidden="true" className="size-3.5" />
          {count} family {count === 1 ? 'contact' : 'contacts'}
          <ChevronDown aria-hidden="true" className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={12} aria-label={`Family contacts for ${student.student_name}`}
        className="max-h-[var(--radix-popover-content-available-height)] max-w-[calc(100vw-1.5rem)] divide-y divide-slate-100 overflow-y-auto rounded-xl border-slate-200 bg-white px-4 py-1 shadow-lg">
        {contacts.map((contact) => (
          <div key={contact.id} className="space-y-2 py-3 text-[13px] wrap-anywhere">
            <p className="font-semibold text-slate-900">{contact.name || student.guardian_name || 'Parent / guardian'}</p>
            {contact.phone && <a className="flex items-center gap-2 text-slate-700 tabular-nums hover:underline" href={`tel:${contact.phone}`}>
              <Phone aria-hidden="true" className="size-3.5 shrink-0 text-emerald-700" />{contact.phone}
            </a>}
            {contact.email && <a className="flex items-center gap-2 text-[#1556ad] hover:underline" href={`mailto:${contact.email}`}>
              <Mail aria-hidden="true" className="size-3.5 shrink-0" />{contact.email}
            </a>}
            {!count && <p className="text-slate-500">No family contact details yet.</p>}
          </div>
        ))}
      </PopoverContent>
    </Popover>
  )
}

export function TeacherClassroom({ orgId, data }: { orgId: string; data: Classroom }) {
  const base = `/teacher/${orgId}`
  const sectionName = (id: string) => data.sections.find((item) => item.id === id)?.name
  const parentContacts = (studentId: string) => {
    const ids = data.parentLinks.filter((link) => link.student_id === studentId).map((link) => link.parent_id)
    return data.parents.filter((parent) => ids.includes(parent.id))
  }

  return (
    <SchoolDashboardSurface compact franchise>
      <div className={cn(operationsPanel, 'wrap-anywhere')}>
        <SchoolPageHeader scene="classroom" title={`Welcome, ${data.teacher.name.split(' ')[0]}`}>
          Open a class to see your students and their family contacts.
        </SchoolPageHeader>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 p-4 @min-[520px]:px-6">
          <dl aria-label="Your teaching summary" className="flex max-w-full gap-4 @min-[520px]:gap-8">
            {[
              { label: 'Assigned classes', value: data.classes.length, icon: BookOpen, tone: 'bg-blue-50 text-[#1556ad]' },
              { label: 'Assigned students', value: data.students.length, icon: GraduationCap, tone: 'bg-emerald-50 text-emerald-700' },
            ].map(({ label, value, icon: Icon, tone }) => (
              <div key={label} className="relative @min-[420px]:pl-12">
                <dt className="text-xs font-medium text-slate-600">
                  <Icon aria-hidden="true" className={cn('absolute top-0.5 left-0 hidden size-9 rounded-xl p-2 @min-[420px]:block', tone)} />
                  {label}
                </dt>
                <dd className="text-xl font-semibold tracking-tight tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <nav aria-label="Classroom shortcuts" className="flex w-full flex-wrap gap-2 @min-[850px]:w-auto">
            <Button asChild className={cn(directory.primary, 'grow @min-[460px]:grow-0')}>
              <Link href={`${base}/attendance`}><CalendarCheck aria-hidden="true" className="size-4" />Take attendance</Link>
            </Button>
            <Button asChild variant="outline" className={cn(directory.secondary, 'grow @min-[460px]:grow-0')}>
              <Link href={`${base}/updates`}><ClipboardList aria-hidden="true" className="size-4" />Homework &amp; notes</Link>
            </Button>
            <Button asChild variant="outline" className={cn(directory.secondary, 'grow @min-[460px]:grow-0')}>
              <Link href={`${base}/communication`}><MessageCircle aria-hidden="true" className="size-4" />Messages</Link>
            </Button>
          </nav>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1">
          <h2 className="text-lg font-semibold tracking-tight">My classes</h2>
          <Link className="inline-flex items-center gap-1 text-[13px] font-medium text-[#1556ad] hover:underline" href={`${base}/updates`}>
            <span>View <span className="hidden @min-[300px]:inline">class </span>homework</span>
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
        {data.classes.length ? data.classes.map((schoolClass) => {
          const students = data.students.filter((student) => student.class_id === schoolClass.id)
          const sections = data.sections.filter((section) => section.class_id === schoolClass.id)
          const subjects = data.subjects.filter((subject) => subject.class_id === schoolClass.id)
          const sectionIds = new Set(sections.map((section) => section.id))
          const sectionStudents = students.filter((student) => sectionIds.has(student.section_id))

          return (
            <article key={schoolClass.id} className={operationsPanel}>
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 @min-[520px]:px-5">
                <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
                  <BookOpen aria-hidden="true" className="size-10 shrink-0 rounded-xl bg-blue-50 p-2.5 text-[#1556ad]" />
                  <div className="min-w-0 wrap-anywhere">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="mr-1 text-[15px] font-semibold tracking-tight">{schoolClass.name}</h3>
                      {sections.map((section) => <span key={section.id} className={cn(directory.tag, 'py-0.5')}>{section.name}</span>)}
                    </div>
                    <p className="mt-1 text-[13px] text-slate-500">{subjects.length ? subjects.map((subject) => subject.name).join(' · ') : 'Class teacher'}</p>
                  </div>
                </div>
                <div className="flex w-full flex-wrap items-center justify-between gap-2 @min-[520px]:w-auto @min-[520px]:gap-4">
                  <span className="inline-flex items-center gap-1.5 text-[13px] text-slate-600 tabular-nums">
                    <Users aria-hidden="true" className="size-4 text-emerald-700" />{students.length} {students.length === 1 ? 'student' : 'students'}
                  </span>
                  <Button asChild variant="outline" className={cn(directory.secondary, 'h-8 px-2.5 text-xs')}>
                    <Link href={`${base}/updates`}>Homework <ArrowUpRight aria-hidden="true" className="size-3.5" /></Link>
                  </Button>
                </div>
              </div>
              <details className="group border-t border-slate-100">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 bg-slate-50/80 px-4 py-3 text-[13px] font-medium text-slate-700 transition-colors hover:bg-blue-50 focus-visible:outline-blue-500 focus-visible:-outline-offset-2 @min-[520px]:px-5 [&::-webkit-details-marker]:hidden">
                  <span>Class roster <span className="ml-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-xs tabular-nums">{sectionStudents.length}</span></span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#1556ad]">
                    <span className="group-open:hidden">Show roster</span><span className="hidden group-open:inline">Hide roster</span>
                    <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180 motion-safe:transition-transform" />
                  </span>
                </summary>
                {students.length ? students.map((student) => (
                  <div key={student.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-slate-100 px-4 py-3 @min-[520px]:px-5">
                    <div className="flex min-w-0 flex-1 basis-44 items-center gap-2.5">
                      <PersonAvatar name={student.student_name} />
                      <div className="min-w-0 wrap-anywhere">
                        <p className="text-[13px] font-semibold text-slate-900">{student.student_name}</p>
                        <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                          {sectionName(student.section_id) || 'Section not set'}{student.admission_number ? ` · ${student.admission_number}` : ''}
                        </p>
                      </div>
                    </div>
                    <FamilyContacts student={student} parents={parentContacts(student.id)} />
                  </div>
                )) : <p className="px-4 py-6 text-center text-sm text-slate-500">No students are assigned to this class yet.</p>}
              </details>
            </article>
          )
        }) : (
          <div className={operationsPanel}>
            <OperationsEmpty icon={BookOpen} title="No assigned classes yet">Ask your school admin to assign a class or subject.</OperationsEmpty>
          </div>
        )}
      </section>
    </SchoolDashboardSurface>
  )
}
