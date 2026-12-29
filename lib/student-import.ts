import { managedClasses, schoolClassName } from './school-classes'
import type { StudentImportRow } from './student-import-file'

type SchoolClass = { id: string; name: string }
type Section = SchoolClass & { class_id: string }
type Subject = Section & { section_id: string }

function findSection(sections: Section[], input: string) {
  const label = (name: string) => name.trim().toLowerCase()
  const short = (name: string) => label(name).replace(/^section\s+/, '')
  // Respect schools that explicitly configured both "A" and "Section A".
  const exact = sections.find(section => label(section.name) === label(input))
  if (exact) return exact
  const matches = sections.filter(section => short(section.name) === short(input))
  return matches.length === 1 ? matches[0] : undefined
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function readList(value: string, field: string, report: (message: string) => void): unknown[] {
  if (!value) return []
  try {
    const items: unknown = JSON.parse(value)
    if (Array.isArray(items)) return items
  } catch {
    // Invalid JSON and a non-list value need the same correction.
  }
  report(`${field} must be a JSON list. Leave the cell blank if there are no entries.`)
  return []
}

// The preview and the server run the same checks. Only the server's IDs are saved.
export function validateStudentImport(rows: StudentImportRow[], classes: SchoolClass[], sections: Section[], subjects: Subject[]) {
  const classByName = new Map(managedClasses(classes).map(item => [item.name.toLowerCase(), item]))
  const errors: string[] = []
  const seenAdmissions = new Map<string, number>()

  const resolved = rows.map((row, index) => {
    const line = Number(row.__row) || index + 2
    const report = (message: string) => { errors.push(`Row ${line}: ${message}`) }
    const get = (key: string) => String(row[key] ?? '').trim()
    if (!get('student_name')) report('Enter a student_name.')
    if (!get('phone')) report('Enter a phone number.')

    const schoolClass = classByName.get(schoolClassName(get('class'))?.toLowerCase() ?? '')
    const choices = sections.filter(section => section.class_id === schoolClass?.id)
    const section = findSection(choices, get('section'))
    if (!schoolClass) {
      report(`Class "${get('class')}" was not found. Use a class listed in Manage School.`)
    } else if (!section) {
      const hint = choices.length ? `Choose ${choices.map(item => item.name).join(', ')}.` : 'Add a section in Manage School first.'
      report(`Section "${get('section')}" was not found in ${schoolClass.name}. ${hint}`)
    }

    const date = get('date_of_birth')
    if (date && !isValidDate(date)) report('Enter a valid date_of_birth in YYYY-MM-DD format.')
    const admission = get('admission_number')
    if (admission) {
      const key = admission.toLowerCase()
      const first = seenAdmissions.get(key)
      if (first) report(`admission_number "${admission}" also appears on row ${first}. Use a unique number.`)
      else seenAdmissions.set(key, line)
    }

    const fee = get('active_fee')
    if (fee && (!Number.isFinite(Number(fee)) || Number(fee) < 0 || Number(fee) >= 1e10)) {
      report('Enter an active_fee from 0 to 9999999999.99 or leave it blank.')
    }

    const raw = get('optional_subjects')
    const optionalSubjects: string[] = []
    if (raw && section) {
      const available = subjects.filter(item => item.class_id === schoolClass?.id && item.section_id === section.id)
      const byId = raw.startsWith('[')
      const requested = byId ? readList(raw, 'optional_subjects', report) : raw.split(/[;|]/).map(name => name.trim()).filter(Boolean)
      for (const value of requested) {
        const subject = available.find(item => byId ? item.id === value : item.name.trim().toLowerCase() === String(value).toLowerCase())
        if (subject) optionalSubjects.push(subject.id)
        else report(`optional_subjects contains "${value}", which is unavailable in this class and section.`)
      }
    }

    return {
      line, class_id: schoolClass?.id, section_id: section?.id, admission_number: admission || null,
      active_fee: fee ? Number(fee) : null, optional_subjects: optionalSubjects,
      siblings: readList(get('siblings'), 'siblings_json', report),
      concessions: readList(get('concessions'), 'concessions_json', report),
    }
  })
  return { errors, resolved }
}
