'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { managedClassDirectory, schoolClassName } from '@/lib/school-classes'
import { validateStudentImport } from '@/lib/student-import'
import type { StudentImportRow } from '@/lib/student-import-file'

class StudentAccessError extends Error {}

async function getStudentAccess(orgId: string) {
  const supabase = createClient(await cookies())
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new StudentAccessError('Please sign in to continue.')
  const [{ data: org }, { data: member }] = await Promise.all([
    supabase.from('organizations').select('owner_id').eq('id', orgId).maybeSingle(),
    supabase.from('organization_users').select('role, permissions, status').eq('org_id', orgId).eq('user_id', user.id).maybeSingle(),
  ])
  const allowed = org?.owner_id === user.id || (member?.status === 'ACTIVE' && (
    member?.role === 'FRANCHISE_ADMIN' || (Array.isArray(member.permissions) &&
      (member.permissions.includes('students') || member.permissions.includes('manage_school')))
  ))
  if (!allowed) throw new StudentAccessError('You do not have permission to manage students.')
  return supabase
}

export async function getStudentWorkspace(orgId: string) {
  const supabase = await getStudentAccess(orgId)
  const [{ data: students, error: studentError }, { data: classes, error: classError }, { data: sections, error: sectionError }, { data: details, error: detailsError }, { data: houses, error: housesError }, { data: subjects, error: subjectsError }] = await Promise.all([
    supabase.from('students').select('id, student_name, admission_number, date_of_birth, gender, guardian_name, guardian_phone, guardian_email, class_id, section_id, status, roll_number, registration_number, student_type, transport_type, category, email, phone, updated_at, updated_by_email').eq('org_id', orgId).order('student_name'),
    supabase.from('school_classes').select('id, name').eq('org_id', orgId).order('sort_order').order('name'),
    supabase.from('school_sections').select('id, class_id, name').eq('org_id', orgId).order('name'),
    supabase.from('student_details').select('student_id, house_id, active_fee, optional_subjects, details, siblings, concessions, profile_picture_path, updated_at, updated_by_email').eq('org_id', orgId),
    supabase.from('school_houses').select('id, name').eq('org_id', orgId).order('name'),
    supabase.from('school_subjects').select('id, class_id, section_id, name').eq('org_id', orgId).order('name'),
  ])
  if (studentError || classError || sectionError || detailsError || housesError || subjectsError) throw new Error(studentError?.message ?? classError?.message ?? sectionError?.message ?? detailsError?.message ?? housesError?.message ?? subjectsError?.message)
  const admin = createAdminClient()
  const detailed = await Promise.all((details ?? []).map(async (item) => {
    if (!item.profile_picture_path) return item
    const { data } = await admin.storage.from('student-profile-images').createSignedUrl(item.profile_picture_path, 3600)
    return { ...item, profile_picture_url: data?.signedUrl ?? null }
  }))
  // Keep students from retired classes available for reassignment.
  return { students: students ?? [], ...managedClassDirectory(classes, sections), details: detailed, houses: houses ?? [], subjects: subjects ?? [] }
}

async function requireStudentSection(supabase: ReturnType<typeof createClient>, orgId: string, classId: string, sectionId: string) {
  const { data: section, error } = await supabase.from('school_sections').select('id, school_classes!inner(name)')
    .eq('org_id', orgId).eq('class_id', classId).eq('id', sectionId).maybeSingle()
  if (error || !section) throw new Error(error?.message ?? 'Choose a section within the selected class.')
  const schoolClass = Array.isArray(section.school_classes) ? section.school_classes[0] : section.school_classes
  if (!schoolClassName(schoolClass?.name)) throw new Error('Choose an available class for this student.')
}

const studentDetailKeys = [
  'caste', 'nationality', 'place_of_birth', 'identity_mark', 'pen_no', 'apaar_id', 'student_code', 'religion',
  'birth_certificate', 'aadhaar', 'pan', 'blood_group', 'address_line_1', 'address_line_2', 'city', 'state', 'postal_code', 'country',
  'father_name', 'father_phone', 'father_email', 'father_qualification', 'father_occupation', 'father_annual_income', 'father_office_phone', 'father_aadhaar',
  'mother_name', 'mother_phone', 'mother_email', 'mother_qualification', 'mother_occupation', 'mother_annual_income', 'mother_office_phone', 'mother_aadhaar',
  'guardian_relation', 'guardian_address', 'emergency_contact', 'admission_date', 'previous_organization', 'previous_institute', 'tc_number',
  'previous_class', 'previous_percentage', 'special_needs', 'is_hostler', 'transport_available'
] as const

function readJsonField<T>(formData: FormData, key: string, fallback: T): T {
  const value = formData.get(key)
  if (typeof value !== 'string' || !value) return fallback
  try { return JSON.parse(value) as T } catch { throw new Error(`Invalid ${key} data.`) }
}

export async function saveStudent(orgId: string, formData: FormData) {
  const supabase = await getStudentAccess(orgId)
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Please sign in to continue.')
  const studentId = String(formData.get('student_id') ?? '').trim()
  const classId = String(formData.get('class_id') ?? '')
  const sectionId = String(formData.get('section_id') ?? '')
  const studentName = String(formData.get('student_name') ?? '').trim()
  const phone = String(formData.get('phone') ?? '').trim()
  const category = String(formData.get('category') ?? '').trim() || 'General'
  const studentType = String(formData.get('student_type') ?? '').trim() || 'Regular'
  if (!classId || !sectionId || !studentName || !phone) throw new Error('Fill in class, section, name, and phone.')
  await requireStudentSection(supabase, orgId, classId, sectionId)

  const detail: Record<string, string | null> = {}
  for (const key of studentDetailKeys) detail[key] = String(formData.get(key) ?? '').trim() || null
  const siblings = readJsonField<Array<{ name: string; class: string }>>(formData, 'siblings', [])
  const concessions = readJsonField<Array<{ name: string; amount: string; note: string }>>(formData, 'concessions', [])
  const optionalSubjects = readJsonField<string[]>(formData, 'optional_subjects', [])
  const activeFeeText = String(formData.get('active_fee') ?? '').trim()
  const activeFee = activeFeeText ? Number(activeFeeText) : null
  if (activeFeeText && (!Number.isFinite(activeFee) || activeFee! < 0)) throw new Error('Active fee must be a valid non-negative amount.')
  const photo = formData.get('profile_picture')
  if (photo instanceof File && photo.size && (photo.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(photo.type))) throw new Error('Profile picture must be JPG, PNG, or WebP and under 5 MB.')
  if (optionalSubjects.length) {
    const { data: validSubjects, error } = await supabase.from('school_subjects').select('id').eq('org_id', orgId).eq('class_id', classId).eq('section_id', sectionId).in('id', optionalSubjects)
    if (error || (validSubjects?.length ?? 0) !== optionalSubjects.length) throw new Error(error?.message ?? 'Choose subjects from the selected class and section.')
  }
  let houseId = String(formData.get('house_id') ?? '').trim() || null
  const newHouse = String(formData.get('new_house_name') ?? '').trim()
  if (newHouse) {
    const { data: matchingHouse, error: lookupError } = await supabase.from('school_houses').select('id').eq('org_id', orgId).ilike('name', newHouse).maybeSingle()
    if (lookupError) throw new Error(lookupError.message)
    if (matchingHouse) houseId = matchingHouse.id
    else {
      const { data: house, error } = await supabase.from('school_houses').insert({ org_id: orgId, name: newHouse }).select('id').single()
      if (error || !house) throw new Error(error?.message ?? 'Could not create house.')
      houseId = house.id
    }
  }
  const dateOfBirth = String(formData.get('date_of_birth') ?? '').trim() || null
  const admissionNumber = String(formData.get('admission_number') ?? '').trim() || null
  const createdBy = { created_by: user.id, created_by_email: user.email ?? null }
  const payload = {
    org_id: orgId, class_id: classId, section_id: sectionId, student_name: studentName, phone,
    admission_number: admissionNumber, roll_number: String(formData.get('roll_number') ?? '').trim() || null,
    registration_number: String(formData.get('registration_number') ?? '').trim() || null,
    student_type: studentType, transport_type: String(formData.get('transport_type') ?? '').trim() || null,
    category, email: String(formData.get('email') ?? '').trim() || null, date_of_birth: dateOfBirth,
    gender: String(formData.get('gender') ?? '').trim() || null,
    guardian_name: String(formData.get('guardian_name') ?? '').trim() || detail.father_name || detail.mother_name || 'Guardian',
    guardian_phone: String(formData.get('guardian_phone') ?? '').trim() || detail.father_phone || detail.mother_phone || 'NA',
    guardian_email: String(formData.get('guardian_email') ?? '').trim().toLowerCase() || null,
    updated_by: user.id, updated_by_email: user.email ?? null,
  }
  let savedId = studentId
  if (studentId) {
    const { error } = await supabase.from('students').update(payload).eq('org_id', orgId).eq('id', studentId)
    if (error) throw new Error(error.message)
  } else {
    const { data, error } = await supabase.from('students').insert({ ...payload, ...createdBy }).select('id').single()
    if (error || !data) throw new Error(error?.message ?? 'Could not create student.')
    savedId = data.id
  }
  const admin = createAdminClient()
  let profilePath: string | null = String(formData.get('existing_profile_picture_path') ?? '').trim() || null
  if (profilePath && !profilePath.startsWith(`${orgId}/${savedId}/`)) throw new Error('That profile picture does not belong to this student.')
  const warnings: string[] = []
  if (photo instanceof File && photo.size) {
    const suffix = photo.type === 'image/png' ? 'png' : photo.type === 'image/webp' ? 'webp' : 'jpg'
    const nextPath = `${orgId}/${savedId}/${crypto.randomUUID()}.${suffix}`
    const { error } = await admin.storage.from('student-profile-images').upload(nextPath, photo, { contentType: photo.type, upsert: false })
    if (error) warnings.push(`Profile picture was not saved: ${error.message}`)
    else profilePath = nextPath
  }
  const { error: detailError } = await admin.from('student_details').upsert({
    org_id: orgId, student_id: savedId, house_id: houseId, active_fee: activeFee,
    optional_subjects: optionalSubjects, details: detail, siblings, concessions,
    profile_picture_path: profilePath, updated_by: user.id, updated_by_email: user.email ?? null,
  }, { onConflict: 'org_id,student_id' })
  if (detailError) warnings.push(`Student details were saved incompletely: ${detailError.message}`)

  const guardianEmail = payload.guardian_email
  if (guardianEmail) {
    try { await linkOrInviteParent(admin, orgId, savedId, guardianEmail, payload.guardian_name || guardianEmail, payload.guardian_phone) }
    catch (cause) { warnings.push(`Guardian account could not be linked or invited: ${cause instanceof Error ? cause.message : 'Unknown error'}`) }
  }
  const fatherEmail = detail.father_email?.toLowerCase()
  if (fatherEmail) {
    try { await linkOrInviteParent(admin, orgId, savedId, fatherEmail, detail.father_name || fatherEmail, detail.father_phone || null) }
    catch (cause) { warnings.push(`Father account could not be linked or invited: ${cause instanceof Error ? cause.message : 'Unknown error'}`) }
  }
  const motherEmail = detail.mother_email?.toLowerCase()
  if (motherEmail) {
    try { await linkOrInviteParent(admin, orgId, savedId, motherEmail, detail.mother_name || motherEmail, detail.mother_phone || null) }
    catch (cause) { warnings.push(`Mother account could not be linked or invited: ${cause instanceof Error ? cause.message : 'Unknown error'}`) }
  }
  
  revalidatePath(`/dashboard/${orgId}/students`)
  return { id: savedId, updatedAt: new Date().toISOString(), updatedBy: user.email ?? 'School staff', warning: warnings.length ? `Student saved. ${warnings.join(' ')}` : null }
}

async function linkOrInviteParent(admin: ReturnType<typeof createAdminClient>, orgId: string, studentId: string, email: string, name: string, phone: string | null) {
  const normalizedEmail = email.toLowerCase()
  let { data: parent, error } = await admin.from('school_parents').select('id, name, user_id').eq('org_id', orgId).ilike('email', normalizedEmail).maybeSingle()
  if (error) throw new Error(`Could not find parent account: ${error.message}`)
  if (!parent) {
    const result = await admin.from('school_parents').insert({ org_id: orgId, name, email: normalizedEmail, phone, status: 'PENDING' }).select('id, name, user_id').single()
    if (result.error || !result.data) throw new Error(result.error?.message ?? 'Could not create parent account.')
    parent = result.data
  }
  let parentStatus = 'PENDING'
  if (!parent.user_id) {
    const parentAppUrl = process.env.NEXT_PUBLIC_PARENT_APP_URL
    const parentNext = encodeURIComponent(parentAppUrl && parentAppUrl !== '/' ? parentAppUrl : `/parent/${orgId}`)
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.SITE_URL ?? 'http://localhost:3000'
    const { data: invitation, error: inviteError } = await admin.auth.admin.inviteUserByEmail(normalizedEmail, {
      data: { full_name: name, role: 'PARENT', org_id: orgId, parent_id: parent.id }, redirectTo: `${siteUrl}/set-password?next=${parentNext}`,
    })
    let authUserId = invitation?.user?.id ?? null
    if (inviteError && /already\s+(been\s+)?registered/i.test(inviteError.message)) {
      const { data: users, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
      if (listError) throw new Error(`Could not find existing login: ${listError.message}`)
      const existing = users.users.find((item) => item.email?.toLowerCase() === normalizedEmail)
      authUserId = existing?.id ?? null
      if (authUserId && !existing?.email_confirmed_at) {
        const { error: passwordError } = await admin.auth.resetPasswordForEmail(normalizedEmail, { redirectTo: `${siteUrl}/set-password?next=${parentNext}` })
        if (passwordError) throw new Error(`Could not send password setup link: ${passwordError.message}`)
      }
      if (existing?.email_confirmed_at) parentStatus = 'ACTIVE'
    } else if (inviteError) throw new Error(`Could not send password setup invite: ${inviteError.message}`)
    if (!authUserId) throw new Error('Parent invite was not sent. Check the email configuration and try again.')
    const { error: updateError } = await admin.from('school_parents').update({ user_id: authUserId, status: parentStatus }).eq('org_id', orgId).eq('id', parent.id)
    if (updateError) throw new Error(`Parent was invited but account linking failed: ${updateError.message}`)
  }
  const { error: linkError } = await admin.from('school_parent_students').upsert({ org_id: orgId, parent_id: parent.id, student_id: studentId }, { onConflict: 'org_id,parent_id,student_id', ignoreDuplicates: true })
  if (linkError) throw new Error(`Could not link parent to student: ${linkError.message}`)
}

// Production strips messages from thrown server-action errors. Return only safe,
// actionable feedback as data, keeping unexpected exceptions on the server.
function importFailure(errors: string[], saved = false) {
  return { ok: false as const, errors, saved }
}

export async function importStudents(orgId: string, rows: StudentImportRow[]) {
  let supabase: Awaited<ReturnType<typeof getStudentAccess>>
  try {
    supabase = await getStudentAccess(orgId)
  } catch (error) {
    if (error instanceof StudentAccessError) return importFailure([error.message])
    throw error
  }
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return importFailure(['Please sign in to continue.'])
  if (!Array.isArray(rows) || !rows.length || rows.length > 500) return importFailure(['Import between 1 and 500 students at a time.'])
  const [{ data: classes, error: classError }, { data: sections, error: sectionError }, { data: allSubjects, error: subjectError }] = await Promise.all([
    supabase.from('school_classes').select('id, name').eq('org_id', orgId),
    supabase.from('school_sections').select('id, class_id, name').eq('org_id', orgId),
    supabase.from('school_subjects').select('id, class_id, section_id, name').eq('org_id', orgId),
  ])
  if (classError || sectionError || subjectError) {
    return importFailure(['Could not load classes, sections or subjects. Refresh the school directory and try again.'])
  }
  const { errors, resolved } = validateStudentImport(rows, classes ?? [], sections ?? [], allSubjects ?? [])
  if (errors.length) return importFailure(errors)

  const admissions = resolved.flatMap(item => item.admission_number ? [item.admission_number] : [])
  // Keep the PostgREST request URL short even for the 500-row template.
  const existingNumbers = new Set<string>()
  for (let i = 0; i < admissions.length; i += 100) {
    const { data, error } = await supabase.from('students').select('admission_number').eq('org_id', orgId).in('admission_number', admissions.slice(i, i + 100))
    if (error) return importFailure(['Could not verify admission numbers. Check your connection and try again.'])
    for (const item of data ?? []) if (item.admission_number) existingNumbers.add(item.admission_number)
  }
  for (const { line, admission_number } of resolved) {
    if (admission_number && existingNumbers.has(admission_number)) {
      errors.push(`Row ${line}: admission_number "${admission_number}" already exists in this school. Remove this row or correct the number.`)
    }
  }
  if (errors.length) return importFailure(errors)

  const prepared = rows.map((row, index) => {
    const get = (key: string) => String(row[key] ?? '').trim()
    const gender = get('gender')
    const student = resolved[index]!
    return {
      org_id: orgId, student_name: get('student_name'), admission_number: student.admission_number,
      created_by: user.id, created_by_email: user.email ?? null, updated_by: user.id, updated_by_email: user.email ?? null,
      date_of_birth: get('date_of_birth') || null,
      gender: ['Female', 'Male', 'Other'].find(value => value.toLowerCase() === gender.toLowerCase()) ?? (gender || null),
      phone: get('phone'), student_type: get('student_type') || 'Regular', category: get('category') || 'General',
      roll_number: get('roll_number') || null, registration_number: get('registration_number') || null,
      transport_type: get('transport_type') || null, email: get('email') || null,
      guardian_name: get('guardian_name') || null, guardian_phone: get('guardian_phone') || null,
      guardian_email: get('guardian_email') || null, class_id: student.class_id, section_id: student.section_id,
    }
  })
  const admin = createAdminClient()
  const { data: insertedStudents, error } = await supabase.from('students').insert(prepared).select('id, guardian_name, guardian_phone, guardian_email')
  if (error) {
    if (error.code === '23505') return importFailure(['An admission number already exists in this school. Check for matches including differences in capitalization.'])
    if (error.code === '23503') return importFailure(['A class or section has changed. Refresh the directory and check the class and section columns.'])
    if (error.code === '42501') return importFailure(['You do not have permission to import students into this school.'])
    return importFailure(['The school could not save these students. Check your connection and ask a school administrator to review the import if the problem continues.'])
  }

  function incompleteImport(reason: string) {
    revalidatePath(`/dashboard/${orgId}/students`)
    return importFailure([`Students were saved, but ${reason} Review their profiles before uploading again to avoid duplicates.`], true)
  }
  const detailKeys = [
    'caste', 'nationality', 'place_of_birth', 'identity_mark', 'pen_no', 'apaar_id', 'student_code', 'religion', 'birth_certificate', 'aadhaar', 'pan', 'blood_group',
    'address_line_1', 'address_line_2', 'city', 'state', 'postal_code', 'country', 'father_name', 'father_phone', 'father_qualification', 'father_occupation', 'father_annual_income', 'father_office_phone', 'father_aadhaar',
    'mother_name', 'mother_phone', 'mother_qualification', 'mother_occupation', 'mother_annual_income', 'mother_office_phone', 'mother_aadhaar', 'guardian_relation', 'guardian_address', 'emergency_contact', 'admission_date',
    'previous_organization', 'previous_institute', 'tc_number', 'previous_class', 'previous_percentage', 'special_needs',
  ]
  const houseNames = [...new Set(rows.map((row) => String(row.house ?? '').trim()).filter(Boolean))]
  const houseIdByName = new Map<string, string>()
  for (const name of houseNames) {
    const { data: existingHouse, error: lookupError } = await admin.from('school_houses').select('id').eq('org_id', orgId).ilike('name', name).maybeSingle()
    if (lookupError) return incompleteImport(`the house "${name}" could not be verified.`)
    if (existingHouse) houseIdByName.set(name.toLowerCase(), existingHouse.id)
    else {
      const { data: newHouse, error: createError } = await admin.from('school_houses').insert({ org_id: orgId, name }).select('id').single()
      if (createError || !newHouse) return incompleteImport(`the house "${name}" could not be created.`)
      houseIdByName.set(name.toLowerCase(), newHouse.id)
    }
  }
  const detailRows = (insertedStudents ?? []).map((student, index) => {
    const row = rows[index]
    const details = Object.fromEntries(detailKeys.map((key) => [key, String(row?.[key] ?? '').trim() || null]))
    const { active_fee, optional_subjects, siblings, concessions } = resolved[index]!
    return {
      org_id: orgId, student_id: student.id, house_id: houseIdByName.get(String(row?.house ?? '').trim().toLowerCase()) ?? null,
      active_fee, optional_subjects, details, siblings, concessions,
      updated_by: user.id, updated_by_email: user.email ?? null,
    }
  })
  if (detailRows.length) {
    const { error: detailsError } = await admin.from('student_details').insert(detailRows)
    if (detailsError) return incompleteImport('their additional details could not be saved.')
  }
  const parentByEmail = new Map<string, { id: string; name: string; phone: string | null; user_id: string | null; status: string }>()
  const parentWarnings: string[] = []
  for (const student of insertedStudents ?? []) {
    const email = String(student.guardian_email ?? '').trim().toLowerCase()
    if (!email) {
      if (student.guardian_name || student.guardian_phone) parentWarnings.push(`${student.guardian_name || 'A guardian'} has no email, so a parent login account could not be created.`)
      continue
    }
    let parent = parentByEmail.get(email)
    if (!parent) {
      const { data: existingParent, error: parentLookupError } = await admin.from('school_parents').select('id, name, phone, user_id, status').eq('org_id', orgId).ilike('email', email).maybeSingle()
      if (parentLookupError) { parentWarnings.push(`Could not look up parent account ${email}.`); continue }
      if (existingParent) parent = existingParent
      else {
        const { data: createdParent, error: parentCreateError } = await admin.from('school_parents').insert({ org_id: orgId, name: String(student.guardian_name ?? '').trim() || email, email, phone: String(student.guardian_phone ?? '').trim() || null, status: 'PENDING' }).select('id, name, phone, user_id, status').single()
        if (parentCreateError || !createdParent) { parentWarnings.push(`Could not create parent account ${email}.`); continue }
        parent = createdParent
      }
      if (!parent.user_id) {
        const configuredParentUrl = process.env.NEXT_PUBLIC_PARENT_APP_URL
        const parentAppUrl = configuredParentUrl && configuredParentUrl !== '/' ? configuredParentUrl : `/parent/${orgId}`
        const parentNext = encodeURIComponent(parentAppUrl)
        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.SITE_URL ?? 'http://localhost:3000'
        const redirectTo = `${siteUrl}/set-password?next=${parentNext}`
        const { data: invitation, error: invitationError } = await admin.auth.admin.inviteUserByEmail(email, {
          data: { full_name: parent.name, role: 'PARENT', org_id: orgId, parent_id: parent.id }, redirectTo,
        })
        let authUserId = invitation?.user?.id ?? null
        let accountConfirmed = false
        if (invitationError && /already\s+(been\s+)?registered/i.test(invitationError.message)) {
          const { data: authUsers, error: authListError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
          if (authListError) parentWarnings.push(`Could not find an existing login for ${email}.`)
          else {
            const existingAuth = authUsers.users.find((item) => item.email?.toLowerCase() === email)
            authUserId = existingAuth?.id ?? null
            accountConfirmed = !!existingAuth?.email_confirmed_at
            if (existingAuth && !existingAuth.email_confirmed_at) {
              const { error: passwordLinkError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
              if (passwordLinkError) parentWarnings.push(`Could not send a password setup link to ${email}.`)
            }
          }
        } else if (invitationError) parentWarnings.push(`Could not send the parent invite to ${email}.`)
        if (authUserId) {
          const { error: parentUpdateError } = await admin.from('school_parents').update({ user_id: authUserId, status: accountConfirmed ? 'ACTIVE' : 'PENDING' }).eq('org_id', orgId).eq('id', parent.id)
          if (parentUpdateError) parentWarnings.push(`Parent account ${email} was invited, but its school link needs admin attention.`)
          parent = { ...parent, user_id: authUserId, status: accountConfirmed ? 'ACTIVE' : 'PENDING' }
        }
      }
      parentByEmail.set(email, parent)
    }
    const { error: linkError } = await admin.from('school_parent_students').upsert({ org_id: orgId, parent_id: parent.id, student_id: student.id }, { onConflict: 'org_id,parent_id,student_id', ignoreDuplicates: true })
    if (linkError) parentWarnings.push(`Could not link ${email} to one of the imported students.`)
  }
  revalidatePath(`/dashboard/${orgId}/students`)
  return { ok: true as const, imported: prepared.length, parentsCreated: parentByEmail.size, parentWarnings: [...new Set(parentWarnings)] }
}

export async function assignStudent(orgId: string, studentId: string, classId: string, sectionId: string) {
  const supabase = await getStudentAccess(orgId)
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Please sign in to continue.')
  await requireStudentSection(supabase, orgId, classId, sectionId)
  const { error } = await supabase.from('students').update({ class_id: classId, section_id: sectionId, updated_by: user.id, updated_by_email: user.email ?? null }).eq('org_id', orgId).eq('id', studentId)
  if (error) throw new Error(error.message)
  revalidatePath(`/dashboard/${orgId}/students`)
}
