'use client'

import { type FormEvent, type ReactNode, useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowUpRight, BookOpen, Check, ChevronRight, FileText, GraduationCap, Loader2,
  Plus, School, Search, Trash2, UserPlus, Users, type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SchoolDashboardSurface, SchoolPageHeader } from '@/components/school-dashboard-surface'
import { SchoolFormSection, SchoolSheetContent, SchoolSheetFooter, schoolForm } from '@/components/school-form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetClose } from '@/components/ui/sheet'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { addSchoolClass, addSchoolSection, addSchoolSubject, assignTeacherToSection, assignTeacherToSubject, deleteSchoolClass, deleteSchoolSection, deleteSchoolSubject } from '@/app/dashboard/[orgId]/school/actions'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import Link from 'next/link'

type SchoolTeacher = { id: string; name: string; email: string; phone: string | null; status: string }
type SchoolHouse = { id: string; name: string; color: string }
type SchoolData = {
  classes: { id: string; name: string; sort_order: number }[]
  sections: { id: string; class_id: string; name: string }[]
  subjects: { id: string; class_id: string; section_id: string; name: string; knowledge_type: string | null; is_compulsory: boolean }[]
  teachers: SchoolTeacher[]
  sectionTeachers: { section_id: string; teacher_id: string }[]
  subjectTeachers: { subject_id: string; teacher_id: string }[]
  houses: SchoolHouse[]
  students: {
    id: string;
    student_name: string;
    section_id: string;
    admission_number: string | null;
    gender?: string | null;
    date_of_birth?: string | null;
    guardian_name?: string | null;
    phone?: string | null;
    status?: string;
    avatar_url?: string | null;
  }[]
}

type TeacherTarget = { kind: 'section' | 'subject'; id: string; label: string } | null
const CLASS_OPTIONS = ['Preschool', 'Day Care', 'Pre Nursery', 'Nursery', 'LKG', 'UKG', ...Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`)]
const SECTION_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

export function SchoolManager({ orgId, initialData }: { orgId: string; initialData: SchoolData }) {
  const [data, setData] = useState(initialData)
  const [selectedClassId, setSelectedClassId] = useState(initialData.classes[0]?.id ?? '')
  const [selectedSectionId, setSelectedSectionId] = useState('')
  const [activeTab, setActiveTab] = useState<'subjects' | 'students'>('students')
  const [selectedStudentForModal, setSelectedStudentForModal] = useState<SchoolData['students'][0] | null>(null)

  const [classSheetOpen, setClassSheetOpen] = useState(false)
  const [className, setClassName] = useState('')

  const [subjectSheetOpen, setSubjectSheetOpen] = useState(false)
  const [subjectName, setSubjectName] = useState('')
  const [knowledgeType, setKnowledgeType] = useState('Theory')
  const [isCompulsory, setIsCompulsory] = useState('true')

  const [teacherSheetOpen, setTeacherSheetOpen] = useState(false)
  const [teacherTarget, setTeacherTarget] = useState<TeacherTarget>(null)
  const [teacherId, setTeacherId] = useState('')

  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  useEffect(() => setData(initialData), [initialData])
  useEffect(() => {
    if (!selectedClassId && data.classes.length > 0) {
      const firstClass = data.classes[0]
      if (firstClass) setSelectedClassId(firstClass.id)
    }
  }, [data.classes, selectedClassId])

  const selectedClass = data.classes.find((item) => item.id === selectedClassId)
  const sections = useMemo(() => data.sections.filter((item) => item.class_id === selectedClassId), [data.sections, selectedClassId])

  useEffect(() => {
    const firstSection = sections[0]
    if (firstSection && !sections.find(s => s.id === selectedSectionId)) {
      setSelectedSectionId(firstSection.id)
    }
  }, [sections, selectedSectionId])

  const selectedSection = sections.find((item) => item.id === selectedSectionId) ?? sections[0]
  const subjects = data.subjects.filter((item) => item.section_id === selectedSection?.id)
  const students = data.students.filter((item) => item.section_id === selectedSection?.id)
  const nextSection = SECTION_LETTERS.find((letter) => !sections.some((section) => section.name.trim().toUpperCase() === letter))

  const sectionTeacherNames = data.sectionTeachers.filter((assignment) => assignment.section_id === selectedSection?.id).map((assignment) => data.teachers.find((teacher) => teacher.id === assignment.teacher_id)).filter((teacher): teacher is SchoolTeacher => !!teacher)

  const currentTeacherAssignments = teacherTarget?.kind === 'section'
    ? data.sectionTeachers.filter((assignment) => assignment.section_id === teacherTarget.id).map((assignment) => assignment.teacher_id)
    : teacherTarget?.kind === 'subject'
      ? data.subjectTeachers.filter((assignment) => assignment.subject_id === teacherTarget.id).map((assignment) => assignment.teacher_id)
      : []
  const availableTeachers = data.teachers.filter((teacher) => !currentTeacherAssignments.includes(teacher.id))

  function refreshData(success: string) {
    toast.success(success)
    router.refresh()
  }

  function createClass() {
    if (!className) return
    startTransition(async () => {
      try {
        await addSchoolClass(orgId, className)
        setClassSheetOpen(false)
        window.location.reload()
      } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not add class.') }
    })
  }

  function createSection() {
    if (!selectedClass || !nextSection) return
    startTransition(async () => {
      try {
        await addSchoolSection(orgId, selectedClass.id, nextSection)
        refreshData(`Section ${nextSection} added to ${selectedClass.name}.`)
      } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not add section.') }
    })
  }

  function createSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedClass || !selectedSection || !subjectName.trim()) return
    startTransition(async () => {
      try {
        await addSchoolSubject(orgId, selectedClass.id, selectedSection.id, subjectName.trim(), knowledgeType, isCompulsory === 'true')
        setSubjectSheetOpen(false)
        setSubjectName('')
        refreshData('Subject added.')
      } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not add subject.') }
    })
  }

  function assignTeacher() {
    if (!teacherTarget || !teacherId) return
    startTransition(async () => {
      try {
        if (teacherTarget.kind === 'section') {
          await assignTeacherToSection(orgId, teacherTarget.id, teacherId)
        } else {
          await assignTeacherToSubject(orgId, teacherTarget.id, teacherId)
        }
        setTeacherSheetOpen(false)
        refreshData('Teacher assigned.')
      } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not assign teacher.') }
    })
  }

  function handleDeleteClass(id: string, name: string) {
    if (!confirm(`Are you sure you want to delete class ${name}? This will remove all sections, subjects, and assignments.`)) return
    startTransition(async () => {
      try {
        await deleteSchoolClass(orgId, id)
        if (selectedClassId === id) setSelectedClassId('')
        refreshData(`Class ${name} deleted.`)
      } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not delete class.') }
    })
  }

  function handleDeleteSection(id: string, name: string) {
    if (!confirm(`Are you sure you want to delete section ${name}? This will remove all subjects and assignments.`)) return
    startTransition(async () => {
      try {
        await deleteSchoolSection(orgId, id)
        if (selectedSectionId === id) setSelectedSectionId('')
        refreshData(`Section ${name} deleted.`)
      } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not delete section.') }
    })
  }

  function handleDeleteSubject(id: string, name: string) {
    if (!confirm(`Are you sure you want to delete subject ${name}? This will remove all assignments.`)) return
    startTransition(async () => {
      try {
        await deleteSchoolSubject(orgId, id)
        refreshData(`Subject ${name} deleted.`)
      } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not delete subject.') }
    })
  }

  const availableClasses = CLASS_OPTIONS.filter(name => !data.classes.some(cls => cls.name === name))
  const studentsHref = `/dashboard/${orgId}/students?class=${selectedClass?.id}&section=${selectedSection?.id}`
  const classLabel = `${selectedClass?.name} · Section ${selectedSection?.name}`

  function openTeacherSheet(target: NonNullable<TeacherTarget>) {
    setTeacherTarget(target)
    setTeacherId('')
    setTeacherSheetOpen(true)
  }

  const addClassButton = (
    <Button size="sm" onClick={() => setClassSheetOpen(true)} className={cn(schoolForm.primary, 'h-8 gap-1 px-2.5 text-xs')}>
      <Plus aria-hidden="true" className="size-3.5" /> Add class
    </Button>
  )
  const addSectionButton = nextSection && (
    <button
      type="button"
      disabled={isPending}
      onClick={createSection}
      className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-[#1556ad] hover:bg-blue-50 focus-visible:outline-blue-600 disabled:opacity-50"
    >
      <Plus aria-hidden="true" className="size-3.5" /> Add section {nextSection}
    </button>
  )

  return (
    <SchoolDashboardSurface franchise compact>
      <div className={panel}>
        <SchoolPageHeader title="Manage school">
          <p className="flex flex-wrap items-center gap-x-2 tabular-nums">
            <span>{data.classes.length} {data.classes.length === 1 ? 'class' : 'classes'}</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span>{data.sections.length} {data.sections.length === 1 ? 'section' : 'sections'}</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span>{data.students.length} {data.students.length === 1 ? 'student' : 'students'}</span>
          </p>
        </SchoolPageHeader>
      </div>

      <div className="grid items-start gap-4 @min-[688px]:grid-cols-[235px_minmax(0,1fr)] @min-[1050px]:grid-cols-[270px_minmax(0,1fr)]">
        <aside className={cn(panel, '@min-[688px]:sticky @min-[688px]:top-[4.5rem]')} aria-label="Classes and sections">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.02em]">
              <School aria-hidden="true" className="size-[18px] text-[#1556ad]" /> Classes
            </h2>
            {addClassButton}
          </div>
          {data.classes.length > 0 ? (
            <>
              <div className="hidden max-h-[max(9rem,calc(100dvh-10rem))] space-y-1 overflow-y-auto p-2.5 [scrollbar-width:thin] @min-[688px]:block">
                {data.classes.map(cls => {
                  const current = selectedClassId === cls.id
                  return (
                    <div key={cls.id}>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-expanded={current}
                          onClick={() => setSelectedClassId(cls.id)}
                          className={cn(
                            'flex min-h-10 min-w-0 flex-1 cursor-pointer items-center justify-between gap-1 rounded-[9px] px-3 py-2 text-left text-[13px] font-medium wrap-anywhere transition-colors focus-visible:outline-blue-600',
                            current ? 'bg-[#eaf2ff] font-semibold text-[#114f9e]' : 'text-slate-700 hover:bg-slate-50'
                          )}
                        >
                          {cls.name}
                          <ChevronRight aria-hidden="true" className={cn('size-4 shrink-0', current ? 'rotate-90' : 'text-slate-400')} />
                        </button>
                        <DeleteAction label={`Delete class ${cls.name}`} onClick={() => handleDeleteClass(cls.id, cls.name)} />
                      </div>
                      {current && (
                        <div className="my-1 ml-4 space-y-1 border-l border-blue-100 pl-2">
                          {sections.map(section => (
                            <div key={section.id} className="flex items-center gap-1">
                              <button
                                type="button"
                                aria-pressed={selectedSection?.id === section.id}
                                onClick={() => setSelectedSectionId(section.id)}
                                className="flex min-h-9 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-[13px] font-medium wrap-anywhere text-slate-600 hover:bg-slate-50 focus-visible:outline-blue-600 aria-pressed:bg-blue-50/60 aria-pressed:text-[#1556ad]"
                              >
                                <span className={cn('size-1.5 shrink-0 rounded-full', selectedSection?.id === section.id ? 'bg-[#1556ad]' : 'bg-slate-300')} />
                                Section {section.name}
                              </button>
                              <DeleteAction label={`Delete section ${section.name}`} onClick={() => handleDeleteSection(section.id, section.name)} />
                            </div>
                          ))}
                          {addSectionButton}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* Keep the roster close to the top on narrow screens. */}
              <div className="grid gap-2 p-3 @min-[360px]:grid-cols-2 @min-[688px]:hidden">
                {selectedClass && (
                  <SchoolPicker label="Class" items={data.classes} selected={selectedClass} onSelect={setSelectedClassId} onDelete={() => handleDeleteClass(selectedClass.id, selectedClass.name)} />
                )}
                {selectedSection && (
                  <SchoolPicker label="Section" items={sections} selected={selectedSection} onSelect={setSelectedSectionId} onDelete={() => handleDeleteSection(selectedSection.id, selectedSection.name)} />
                )}
                {addSectionButton && <div className="col-span-full">{addSectionButton}</div>}
              </div>
            </>
          ) : (
            <p className="p-5 text-[13px] text-slate-500">No classes added yet.</p>
          )}
        </aside>

        <section className={cn(panel, '@container/roster')}>
          {selectedClass && selectedSection ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 @min-[560px]/roster:px-5">
                <div className="min-w-0">
                  <h2 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xl font-semibold tracking-[-0.035em] wrap-anywhere">
                    {selectedClass.name}
                    <ChevronRight aria-hidden="true" className="size-4 text-slate-400" />
                    <span className="text-slate-600">Section {selectedSection.name}</span>
                  </h2>
                  <div className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-slate-500">
                    <GraduationCap aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                    {sectionTeacherNames.length ? (
                      <p className="wrap-anywhere">
                        {sectionTeacherNames.length === 1 ? 'Class teacher' : 'Class teachers'} ·{' '}
                        <span className="font-medium text-emerald-800">{sectionTeacherNames.map(t => t.name).join(', ')}</span>
                      </p>
                    ) : 'No class teacher assigned'}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    className={cn(schoolForm.secondary, 'h-9 gap-1.5 px-2 text-xs @min-[360px]/roster:px-3')}
                    onClick={() => openTeacherSheet({ kind: 'section', id: selectedSection.id, label: `Section ${selectedSection.name}` })}
                  >
                    <UserPlus aria-hidden="true" className="hidden size-4 text-[#1556ad] @min-[360px]/roster:block" /> Class teachers
                  </Button>
                  <Button asChild className={cn(schoolForm.primary, 'h-9 gap-1.5 px-2 text-xs @min-[360px]/roster:px-3')}>
                    <Link href={studentsHref}>Manage students <ArrowUpRight aria-hidden="true" className="hidden size-4 @min-[360px]/roster:block" /></Link>
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-y border-slate-100 bg-slate-50/70 px-3 py-2.5 @min-[560px]/roster:px-5">
                <div className="flex flex-wrap gap-1" role="group" aria-label="Section view">
                  {(['students', 'subjects'] as const).map(tab => {
                    const isStudents = tab === 'students'
                    const Icon = isStudents ? Users : BookOpen
                    return (
                      <button
                        key={tab}
                        type="button"
                        aria-pressed={activeTab === tab}
                        onClick={() => setActiveTab(tab)}
                        className="flex h-9 cursor-pointer items-center gap-1.5 rounded-[9px] border border-transparent px-2 text-[13px] font-medium text-slate-600 transition-colors hover:text-slate-950 focus-visible:outline-blue-600 aria-pressed:border-slate-200 aria-pressed:bg-white aria-pressed:text-[#114f9e] aria-pressed:shadow-xs @min-[400px]/roster:px-3"
                      >
                        <Icon aria-hidden="true" className="hidden size-4 @min-[400px]/roster:block" />
                        {isStudents ? 'Students' : 'Subjects'}
                        <span className={cn('rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-semibold tabular-nums', activeTab === tab ? 'bg-blue-50' : 'bg-slate-200/60')}>
                          {isStudents ? students.length : subjects.length}
                        </span>
                      </button>
                    )
                  })}
                </div>
                {activeTab === 'students' ? (
                  <Button size="sm" variant="outline" asChild className={addItemStyle}>
                    <Link href={`${studentsHref}&add=true`} aria-label="Add student">
                      <Plus aria-hidden="true" className="size-4" /><span className="hidden @min-[360px]/roster:inline">Add student</span>
                    </Link>
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" aria-label="Add subject" className={addItemStyle} onClick={() => setSubjectSheetOpen(true)}>
                    <Plus aria-hidden="true" className="size-4" /><span className="hidden @min-[360px]/roster:inline">Add subject</span>
                  </Button>
                )}
              </div>

              {activeTab === 'subjects' && (
                subjects.length ? (
                  <ul className="divide-y divide-slate-100">
                    {subjects.map(subject => {
                      const teachers = data.subjectTeachers
                        .filter(assignment => assignment.subject_id === subject.id)
                        .map(assignment => data.teachers.find(t => t.id === assignment.teacher_id)?.name)
                        .filter(Boolean)
                      return (
                        <li key={subject.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/70 @min-[560px]/roster:px-5">
                          <div className="min-w-0 space-y-1.5">
                            <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold wrap-anywhere text-slate-900">
                              {subject.name}
                              {!subject.is_compulsory && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">Optional</span>}
                            </h3>
                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs wrap-anywhere text-slate-500">
                              <span className="flex items-center gap-1"><FileText aria-hidden="true" className="size-3.5 shrink-0" /> {subject.knowledge_type || 'Theory'}</span>
                              <span className={cn('flex items-center gap-1', teachers.length && 'text-emerald-700')}>
                                <GraduationCap aria-hidden="true" className="size-4 shrink-0" />
                                {teachers.length ? teachers.join(', ') : 'No teacher'}
                              </span>
                            </div>
                          </div>
                          <div className="ml-auto flex items-center gap-1">
                            <Button
                              variant="ghost"
                              aria-label={`Assign teacher to ${subject.name}`}
                              className="h-8 cursor-pointer gap-1.5 rounded-lg px-2 text-xs text-[#1556ad] hover:bg-blue-50 hover:text-[#10468f]"
                              onClick={() => openTeacherSheet({ kind: 'subject', id: subject.id, label: subject.name })}
                            >
                              <UserPlus aria-hidden="true" className="size-4" /> Assign teacher
                            </Button>
                            <DeleteAction label={`Delete subject ${subject.name}`} onClick={() => handleDeleteSubject(subject.id, subject.name)} />
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                ) : <EmptyState icon={BookOpen} title="No subjects yet" detail="Add a subject to start building this section’s curriculum." />
              )}

              {activeTab === 'students' && (
                students.length ? (
                  <div className="space-y-3 p-3 @min-[560px]/roster:p-4">
                    <div className="grid gap-3 @min-[540px]/roster:grid-cols-2 @min-[840px]/roster:grid-cols-3 @min-[1120px]/roster:grid-cols-4">
                      {students.slice(0, 50).map(student => (
                        <button
                          key={student.id}
                          type="button"
                          aria-haspopup="dialog"
                          onClick={() => setSelectedStudentForModal(student)}
                          className="group flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition-colors hover:border-blue-200 hover:bg-blue-50/40 focus-visible:outline-blue-600"
                        >
                          <StudentAvatar student={student} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-semibold text-slate-900 group-hover:text-[#1556ad]">{student.student_name}</span>
                            <span className="block truncate text-xs leading-5 text-[#376ba8] tabular-nums">
                              {student.admission_number ? `#${student.admission_number}` : 'No ID'}
                            </span>
                            {(student.guardian_name || student.phone) && (
                              <span className="mt-1 flex flex-wrap gap-x-1.5 gap-y-0.5 text-xs wrap-anywhere text-slate-500 tabular-nums">
                                {student.guardian_name && <span>{student.guardian_name}</span>}
                                {student.phone && <span>{student.phone}</span>}
                              </span>
                            )}
                          </span>
                          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-slate-400 group-hover:text-[#1556ad]" />
                        </button>
                      ))}
                    </div>
                    {students.length > 50 && (
                      <Button variant="outline" asChild className={cn(schoolForm.secondary, 'w-full')}>
                        <Link href={studentsHref}>View all {students.length} students</Link>
                      </Button>
                    )}
                  </div>
                ) : <EmptyState icon={Users} title="No students yet" detail="Add a student to see them in this section." />
              )}
            </>
          ) : (
            <EmptyState
              icon={School}
              title={selectedClass ? `No sections in ${selectedClass.name}` : 'Set up your first class'}
              detail={selectedClass ? 'Add a section to manage students, subjects and teachers.' : 'Use Add class to choose a class level.'}
            />
          )}
        </section>
      </div>

      <SchoolActionSheet
        open={classSheetOpen}
        onOpenChange={setClassSheetOpen}
        title="Add a class"
        description="Choose a class level for this school."
        action="Add class"
        pending={isPending}
        disabled={!availableClasses.includes(className)}
        onSubmit={event => { event.preventDefault(); createClass() }}
      >
        <SchoolFormSection icon={School} tone="blue" title="Class level">
          {availableClasses.length ? (
            <fieldset className="grid grid-cols-2 gap-2 min-[460px]:grid-cols-3">
              <legend className="sr-only">Class level</legend>
              {availableClasses.map(name => (
                <label key={name} className={cn(choiceStyle, 'justify-between px-3')}>
                  <input type="radio" name="class" className="peer sr-only" value={name} checked={className === name} onChange={() => setClassName(name)} />
                  {name}
                  <Check aria-hidden="true" className="invisible size-4 shrink-0 peer-checked:visible" />
                </label>
              ))}
            </fieldset>
          ) : (
            <p className="text-[13px] text-slate-600">All available class levels have been added.</p>
          )}
        </SchoolFormSection>
      </SchoolActionSheet>

      <SchoolActionSheet
        open={subjectSheetOpen}
        onOpenChange={setSubjectSheetOpen}
        title="Add subject"
        description={classLabel}
        action="Save subject"
        pending={isPending}
        disabled={!subjectName.trim()}
        onSubmit={createSubject}
      >
        <SchoolFormSection icon={BookOpen} tone="blue" title="Subject details">
          <div className={schoolForm.field}>
            <Label htmlFor="subject-name" className={schoolForm.label}>Subject name</Label>
            <Input className={schoolForm.control} id="subject-name" required value={subjectName} onChange={e => setSubjectName(e.target.value)} placeholder="e.g. Mathematics" />
          </div>
          <div className={schoolForm.field}>
            <Label htmlFor="knowledge-type" className={schoolForm.label}>Knowledge type</Label>
            <Input className={schoolForm.control} id="knowledge-type" required value={knowledgeType} onChange={e => setKnowledgeType(e.target.value)} placeholder="e.g. Theory, Practical" />
          </div>
        </SchoolFormSection>
        <SchoolFormSection icon={FileText} tone="amber" title="Subject type">
          <fieldset className="grid gap-2 min-[460px]:grid-cols-2">
            <legend className="sr-only">Subject type</legend>
            {['true', 'false'].map(value => (
              <label key={value} className={choiceStyle}>
                <input type="radio" name="subject-type" className="size-4 shrink-0 accent-[#1556ad]" value={value} checked={isCompulsory === value} onChange={() => setIsCompulsory(value)} />
                {value === 'true' ? 'Compulsory' : 'Additional / Optional'}
              </label>
            ))}
          </fieldset>
        </SchoolFormSection>
      </SchoolActionSheet>

      <SchoolActionSheet
        open={teacherSheetOpen}
        onOpenChange={setTeacherSheetOpen}
        title="Assign teacher"
        description={teacherTarget?.kind === 'subject' ? `${teacherTarget.label} · ${classLabel}` : classLabel}
        action="Assign teacher"
        pending={isPending}
        disabled={!availableTeachers.some(t => t.id === teacherId)}
        onSubmit={event => { event.preventDefault(); assignTeacher() }}
      >
        <SchoolFormSection icon={GraduationCap} tone="green" title="Available teachers">
          {availableTeachers.length ? (
            <TeacherChoices teachers={availableTeachers} selected={teacherId} onSelect={setTeacherId} />
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-[13px] text-slate-600">
              <p>No available teachers to assign.</p>
              <Link className="mt-2 inline-flex items-center gap-1 font-medium text-[#1556ad] hover:underline" href={`/dashboard/${orgId}/staff`}>
                Invite more staff <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          )}
        </SchoolFormSection>
      </SchoolActionSheet>

      <Dialog open={!!selectedStudentForModal} onOpenChange={open => !open && setSelectedStudentForModal(null)}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] gap-0 overflow-y-auto rounded-2xl border-slate-200 bg-white p-0 text-slate-950 sm:max-w-[28rem] sm:rounded-2xl [&>button]:cursor-pointer">
          {selectedStudentForModal && (
            <>
              <DialogHeader className="border-b border-slate-100 bg-linear-to-r from-white to-blue-50 p-5 pr-12 text-left">
                <DialogTitle className="text-[18px] font-semibold tracking-tight">Student information</DialogTitle>
                <DialogDescription className="sr-only">Details for {selectedStudentForModal.student_name}</DialogDescription>
              </DialogHeader>
              <div className="space-y-5 p-5">
                <div className="flex items-center gap-3">
                  <StudentAvatar student={selectedStudentForModal} large />
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold tracking-tight wrap-anywhere">{selectedStudentForModal.student_name}</h3>
                    <p className="mt-0.5 text-[13px] font-medium wrap-anywhere text-[#1556ad]">{classLabel}</p>
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-4 rounded-xl border border-slate-100 bg-slate-50/80 p-4 text-[13px] font-medium wrap-anywhere text-slate-800 tabular-nums [&_dt]:mb-1 [&_dt]:text-xs [&_dt]:font-normal [&_dt]:text-slate-500">
                  <div>
                    <dt>Admission number</dt>
                    <dd>{selectedStudentForModal.admission_number || 'N/A'}</dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd className={cn('inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold', (selectedStudentForModal.status || 'ACTIVE') === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700')}>
                      {selectedStudentForModal.status || 'ACTIVE'}
                    </dd>
                  </div>
                  <div>
                    <dt>Gender</dt>
                    <dd className="capitalize">{selectedStudentForModal.gender?.toLowerCase() || 'N/A'}</dd>
                  </div>
                  <div>
                    <dt>Date of birth</dt>
                    <dd>{selectedStudentForModal.date_of_birth || 'N/A'}</dd>
                  </div>
                  <div className="col-span-2 border-t border-slate-200 pt-3">
                    <dt>Guardian</dt>
                    <dd>{selectedStudentForModal.guardian_name || 'N/A'}</dd>
                    {selectedStudentForModal.phone && <dd className="mt-0.5 font-normal text-slate-600">{selectedStudentForModal.phone}</dd>}
                  </div>
                </dl>
              </div>
              <DialogFooter className="gap-2 border-t border-slate-100 px-5 py-4 sm:space-x-0">
                <Button variant="outline" className={schoolForm.secondary} onClick={() => setSelectedStudentForModal(null)}>Close</Button>
                <Button asChild className={schoolForm.primary}>
                  <Link href={`${studentsHref}&edit=${selectedStudentForModal.id}`}>
                    Full profile & edit <ArrowUpRight aria-hidden="true" className="size-4" />
                  </Link>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </SchoolDashboardSurface>
  )
}

const panel = 'min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs'
const addItemStyle = cn(schoolForm.secondary, 'h-8 gap-1 px-2.5 text-xs text-[#1556ad] hover:border-blue-200 hover:text-[#10468f]')
const choiceStyle = 'flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-[10px] border border-slate-200 px-3 py-2 text-[13px] font-medium text-slate-700 transition-colors hover:border-slate-300 has-checked:border-blue-300 has-checked:bg-blue-50 has-checked:text-[#114f9e] has-focus-visible:ring-2 has-focus-visible:ring-blue-500'

function DeleteAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      className="size-8 shrink-0 cursor-pointer rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 focus-visible:ring-rose-400"
      onClick={onClick}
    >
      <Trash2 aria-hidden="true" className="size-3.5" />
    </Button>
  )
}

function EmptyState({ icon: Icon, title, detail }: { icon: LucideIcon; title: string; detail: string }) {
  return (
    <div className="flex min-h-56 flex-col items-center justify-center px-5 py-10 text-center">
      <span className="mb-3 grid size-12 place-items-center rounded-2xl bg-blue-50 text-[#1556ad]">
        <Icon aria-hidden="true" className="size-6" />
      </span>
      <h3 className="text-[15px] font-semibold tracking-tight wrap-anywhere">{title}</h3>
      <p className="mt-1 max-w-72 text-[13px] leading-5 text-slate-500">{detail}</p>
    </div>
  )
}

function StudentAvatar({ student, large }: { student: SchoolData['students'][number]; large?: boolean }) {
  return (
    <span className={cn(
      'grid shrink-0 place-items-center overflow-hidden rounded-full bg-linear-to-br from-blue-50 to-blue-100 font-semibold text-[#1556ad] ring-1 ring-blue-100',
      large ? 'size-16 text-2xl' : 'size-10 text-base'
    )}>
      {student.avatar_url
        ? <img src={student.avatar_url} alt="" className="size-full object-cover" />
        : <span aria-hidden="true">{student.student_name.charAt(0).toUpperCase()}</span>}
    </span>
  )
}

type SchoolItem = { id: string; name: string }
type PickerProps = {
  label: 'Class' | 'Section'
  items: SchoolItem[]
  selected: SchoolItem
  onSelect: (id: string) => void
  onDelete: () => void
}

function SchoolPicker({ label, items, selected, onSelect, onDelete }: PickerProps) {
  return (
    <div className="flex min-w-0 items-center gap-1">
      <Select value={selected.id} onValueChange={onSelect}>
        <SelectTrigger aria-label={label} className={schoolForm.control}>
          <SelectValue>{label === 'Section' && 'Section '}{selected.name}</SelectValue>
        </SelectTrigger>
        <SelectContent className={schoolForm.menu}>
          {items.map(item => (
            <SelectItem key={item.id} value={item.id}>{label === 'Section' && 'Section '}{item.name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <DeleteAction label={`Delete ${label.toLowerCase()} ${selected.name}`} onClick={onDelete} />
    </div>
  )
}

type ActionSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  action: string
  disabled: boolean
  pending: boolean
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  children: ReactNode
}

function SchoolActionSheet({ open, onOpenChange, title, description, action, disabled, pending, onSubmit, children }: ActionSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SchoolSheetContent title={title} description={description}>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={onSubmit}>
          <div className={schoolForm.scrollBody}>{children}</div>
          <SchoolSheetFooter error={null}>
            <SheetClose asChild>
              <Button type="button" variant="outline" className={schoolForm.secondary}>Cancel</Button>
            </SheetClose>
            <Button type="submit" className={schoolForm.primary} disabled={pending || disabled}>
              {pending && <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />}
              {action}
            </Button>
          </SchoolSheetFooter>
        </form>
      </SchoolSheetContent>
    </Sheet>
  )
}

function TeacherChoices({ teachers, selected, onSelect }: {
  teachers: SchoolTeacher[]
  selected: string
  onSelect: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const results = teachers.filter(teacher => `${teacher.name} ${teacher.email}`.toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <>
      {teachers.length > 6 && (
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute top-3 left-3 size-4 text-slate-400" />
          <Input
            type="search"
            aria-label="Find a teacher"
            className={cn(schoolForm.control, 'pl-9')}
            placeholder="Search by name or email"
            value={query}
            onChange={event => { setQuery(event.target.value); onSelect('') }}
          />
        </div>
      )}
      <fieldset className="grid min-w-0 gap-2">
        <legend className="sr-only">Select a teacher</legend>
        {results.map(teacher => (
          <label key={teacher.id} className={cn(choiceStyle, 'gap-3 py-3')}>
            <input type="radio" name="teacher" value={teacher.id} checked={selected === teacher.id} onChange={() => onSelect(teacher.id)} className="size-4 shrink-0 accent-[#1556ad]" />
            <span className="min-w-0 space-y-0.5 wrap-anywhere">
              <span className="block font-semibold">{teacher.name}</span>
              <span className="block text-xs font-normal text-slate-500">{teacher.email}</span>
            </span>
          </label>
        ))}
        {results.length === 0 && <p role="status" className="py-4 text-center text-[13px] text-slate-500">No matching teachers.</p>}
      </fieldset>
    </>
  )
}
