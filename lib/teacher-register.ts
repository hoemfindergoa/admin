import 'server-only'

import { createAdminClient } from '@/utils/supabase/admin'
import { validMark, type AttendanceMark, type RegisterEntry } from '@/lib/school-attendance'
import { validSchoolDate } from '@/lib/school-date'

// A teacher register is a private, versioned daily document. Never mix teacher
// IDs with the student attendance table used for the franchise dashboard.
const bucket = 'school-teacher-attendance'
type SavedMark = AttendanceMark & { recordedBy: string; updatedAt: string }
type Day = { revision: number; marks: Record<string, SavedMark> }

function dayFolder(orgId: string, date: string) {
  if (!/^[0-9a-f-]{36}$/i.test(orgId) || !validSchoolDate(date)) throw new Error('Invalid school or date.')
  return `${orgId.toLowerCase()}/${date}`
}

async function privateStorage(create: boolean) {
  const storage = createAdminClient().storage
  let result = await storage.getBucket(bucket)
  if (result.error?.message === 'Bucket not found') {
    if (!create) return null
    await storage.createBucket(bucket, { public: false, allowedMimeTypes: ['application/json'] })
    // Re-read after creation in case another request created it at the same time.
    result = await storage.getBucket(bucket)
  }
  if (result.error || result.data?.public !== false) {
    throw new Error('Private teacher attendance storage is unavailable. Contact your school administrator.')
  }
  return storage.from(bucket)
}

export async function loadTeacherDay(orgId: string, date: string, create = false) {
  const folder = dayFolder(orgId, date)
  const storage = await privateStorage(create)
  const empty: Day = { revision: 0, marks: {} }
  if (!storage) return { storage, day: empty }
  const { data: files, error } = await storage.list(folder, { sortBy: { column: 'name', order: 'desc' }, limit: 1 })
  if (error) throw new Error('Could not load teacher attendance. Please retry.')
  if (!files.length) return { storage, day: empty }
  const name = files[0]!.name
  if (!/^\d{10}\.json$/.test(name)) throw new Error('Unexpected teacher register version.')
  const { data, error: downloadError } = await storage.download(`${folder}/${name}`)
  if (downloadError) throw new Error('Could not open the saved teacher register.')
  const day: Day = JSON.parse(await data.text())
  if (day.revision !== Number(name.slice(0, 10)) || !day.marks || !Object.values(day.marks).every(validMark)) {
    throw new Error('The teacher register could not be verified.')
  }
  return { storage, day }
}

export async function writeTeacherDay(orgId: string, date: string, userId: string, revision: number, changes: RegisterEntry[]) {
  const { storage, day } = await loadTeacherDay(orgId, date, true)
  if (!storage) throw new Error('Teacher attendance storage is unavailable.')
  const conflict = 'This register has changed. Reload the page and check the latest marks before saving.'
  if (day.revision !== revision) throw new Error(conflict)

  const updatedAt = new Date().toISOString()
  for (const { id, status, notes } of changes) {
    day.marks[id] = { status, notes, recordedBy: userId, updatedAt }
  }
  day.revision += 1
  // A unique path and insert-only upload prevent concurrent editors overwriting one another.
  const path = `${dayFolder(orgId, date)}/${String(day.revision).padStart(10, '0')}.json`
  const { error } = await storage.upload(path, JSON.stringify(day), { contentType: 'application/json', upsert: false })
  if (error) throw new Error(/duplicate|exists/i.test(error.message) ? conflict : 'Could not save teacher attendance. Please retry.')
  return day.revision
}
