'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { schoolToday, validSchoolDate } from '@/lib/school-date'
import { managedClassDirectory } from '@/lib/school-classes'
import { loadTeacherDay, writeTeacherDay } from '@/lib/teacher-register'
import { validMark, type AttendanceRegister, type RegisterEntry } from '@/lib/school-attendance'

async function getAttendanceAccess(orgId: string) {
  const supabase = createClient(await cookies())
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Please sign in to continue.')
  const [{ data: org }, { data: member }, { data: teacher }] = await Promise.all([
    supabase.from('organizations').select('owner_id').eq('id', orgId).maybeSingle(),
    supabase.from('organization_users').select('role, permissions, status').eq('org_id', orgId).eq('user_id', user.id).maybeSingle(),
    supabase.from('school_teachers').select('status').eq('org_id', orgId).eq('user_id', user.id).eq('status', 'ACTIVE').maybeSingle(),
  ])
  const permissions = member?.status === 'ACTIVE' && Array.isArray(member.permissions) ? member.permissions : []
  const canMarkTeachers = org?.owner_id === user.id || (member?.status === 'ACTIVE' && member.role === 'FRANCHISE_ADMIN')
    || permissions.includes('attendance') || permissions.includes('manage_school')
  if (!canMarkTeachers && !permissions.includes('teacher') && teacher?.status !== 'ACTIVE') {
    throw new Error('You do not have permission to manage attendance.')
  }
  // Attendance-only staff need the roster without full student directory access.
  // A teacher's classes, sections and students stay scoped by their existing RLS policies.
  const roster = canMarkTeachers ? createAdminClient() : supabase
  return { supabase, roster, userId: user.id, canMarkTeachers }
}

export async function getAttendanceWorkspace(
  orgId: string, date?: string, classId?: string, sectionId?: string, register?: string,
): Promise<AttendanceRegister> {
  const { supabase, roster, canMarkTeachers } = await getAttendanceAccess(orgId)
  const today = schoolToday()
  const targetDate = date && validSchoolDate(date) ? date : today
  const teachers = register === 'teachers' && canMarkTeachers
  const result: AttendanceRegister = {
    date: targetDate, today, register: teachers ? 'teachers' : 'students', canMarkTeachers,
    classes: [], sections: [], classId: classId ?? '', sectionId: sectionId ?? '', people: [], marks: {}, revision: 0,
  }

  if (teachers) {
    const [{ data, error }, { day }] = await Promise.all([
      roster.from('school_teachers').select('id, name, email').eq('org_id', orgId).eq('status', 'ACTIVE').order('name'),
      loadTeacherDay(orgId, targetDate),
    ])
    if (error || !data) throw new Error('Could not load the teacher list.')
    result.revision = day.revision
    result.people = data.map(t => ({ id: t.id, name: t.name, reference: t.email }))
    for (const { id } of result.people) {
      const mark = day.marks[id]
      if (mark) result.marks[id] = { status: mark.status, notes: mark.notes }
    }
    return result
  }

  const [classes, sections] = await Promise.all([
    roster.from('school_classes').select('id, name').eq('org_id', orgId).order('sort_order').order('name'),
    roster.from('school_sections').select('id, class_id, name').eq('org_id', orgId).order('name'),
  ])
  if (classes.error || sections.error) throw new Error('Could not load the classes and sections.')
  const directory = managedClassDirectory(classes.data, sections.data)
  result.classes = directory.classes
  result.sections = directory.sections
  const firstClass = result.classes.find(c => result.sections.some(s => s.class_id === c.id)) ?? result.classes[0]
  result.classId = result.classes.find(c => c.id === classId)?.id ?? firstClass?.id ?? ''
  const available = result.sections.filter(s => s.class_id === result.classId)
  result.sectionId = available.find(s => s.id === sectionId)?.id ?? available[0]?.id ?? ''
  if ((classId && classId !== result.classId) || (sectionId && sectionId !== result.sectionId)) {
    throw new Error('The selected class or section is unavailable for this account.')
  }
  if (!result.sectionId) return result

  const [students, attendance] = await Promise.all([
    roster.from('students').select('id, student_name, admission_number')
      .eq('org_id', orgId).eq('class_id', result.classId).eq('section_id', result.sectionId).order('student_name'),
    supabase.from('school_attendance').select('student_id, status, notes')
      .eq('org_id', orgId).eq('class_id', result.classId).eq('section_id', result.sectionId).eq('date', targetDate),
  ])
  if (students.error || attendance.error) throw new Error('Could not load student attendance. Please retry.')
  result.people = students.data.map(s => ({ id: s.id, name: s.student_name, reference: s.admission_number }))
  const ids = new Set(result.people.map(p => p.id))
  for (const row of attendance.data) {
    if (ids.has(row.student_id)) result.marks[row.student_id] = { status: row.status, notes: row.notes ?? '' }
  }
  return result
}

function validateChanges(date: string, changes: RegisterEntry[]) {
  if (!validSchoolDate(date) || !Array.isArray(changes) || !changes.length) throw new Error('Choose a date and mark attendance.')
  if (changes.some(row => !row || typeof row.id !== 'string' || !validMark(row))) throw new Error('Check each attendance mark.')
  const ids = changes.map(row => row.id)
  if (new Set(ids).size !== ids.length) throw new Error('Attendance contains duplicate entries.')
  return ids
}

export async function saveAttendance(orgId: string, classId: string, sectionId: string, date: string, changes: RegisterEntry[]) {
  const { supabase, roster, userId } = await getAttendanceAccess(orgId)
  const ids = validateChanges(date, changes)
  if (!classId || !sectionId) throw new Error('Choose a class and section.')
  const [section, students] = await Promise.all([
    roster.from('school_sections').select('id').eq('org_id', orgId).eq('class_id', classId).eq('id', sectionId).maybeSingle(),
    roster.from('students').select('id').eq('org_id', orgId).eq('class_id', classId).eq('section_id', sectionId).in('id', ids),
  ])
  const authorized = new Set(students.data?.map(row => row.id))
  if (section.error || !section.data || students.error || ids.some(id => !authorized.has(id))) {
    throw new Error('Check that every student belongs to the selected class and section.')
  }
  const records = changes.map(row => ({
    org_id: orgId, class_id: classId, section_id: sectionId, date, student_id: row.id,
    status: row.status, notes: row.notes || null, recorded_by: userId, updated_at: new Date().toISOString(),
  }))
  const { error } = await supabase.from('school_attendance').upsert(records, { onConflict: 'org_id,student_id,date' })
  if (error) throw new Error(error.message)
  revalidatePath(`/dashboard/${orgId}/attendance`)
  revalidatePath(`/teacher/${orgId}/attendance`)
  revalidatePath(`/dashboard/${orgId}`)
}

export async function saveTeacherAttendance(orgId: string, date: string, revision: number, changes: RegisterEntry[]) {
  const { roster, canMarkTeachers, userId } = await getAttendanceAccess(orgId)
  if (!canMarkTeachers) throw new Error('Only authorized school staff can mark teacher attendance.')
  const ids = validateChanges(date, changes)
  const { data, error } = await roster.from('school_teachers').select('id').eq('org_id', orgId).eq('status', 'ACTIVE').in('id', ids)
  const authorized = new Set(data?.map(row => row.id))
  if (error || ids.some(id => !authorized.has(id))) throw new Error('Check that every teacher is active at this school.')
  const next = await writeTeacherDay(orgId, date, userId, revision, changes)
  revalidatePath(`/dashboard/${orgId}/attendance`)
  return next
}
