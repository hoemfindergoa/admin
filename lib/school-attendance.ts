export const attendanceStatuses = ['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY'] as const
export type AttendanceStatus = typeof attendanceStatuses[number]
export type AttendanceMark = { status: AttendanceStatus; notes: string }
export type RegisterEntry = AttendanceMark & { id: string }
export type RegisterPerson = { id: string; name: string; reference: string | null }
export type RegisterType = 'students' | 'teachers'

export type AttendanceRegister = {
  date: string
  today: string
  register: RegisterType
  canMarkTeachers: boolean
  classes: { id: string; name: string }[]
  sections: { id: string; class_id: string; name: string }[]
  classId: string
  sectionId: string
  people: RegisterPerson[]
  marks: Record<string, AttendanceMark>
  revision: number
}

export function validMark(mark: AttendanceMark) {
  return attendanceStatuses.includes(mark.status) && typeof mark.notes === 'string'
}
