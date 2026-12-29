import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { parseCsv, toRecords } from '../lib/student-import-file'
import { validateStudentImport } from '../lib/student-import'

const classes = [{ id: 'n', name: 'Nursery' }, { id: 'l', name: 'LKG' }]
const sections = [{ id: 'n-a', class_id: 'n', name: 'A' }, { id: 'l-b', class_id: 'l', name: 'Section B' }]
const subjects = [{ id: 'art', class_id: 'n', section_id: 'n-a', name: 'Art' }]
const row = { student_name: 'Example', phone: '00123', class: 'NURSERY', section: 'SECTION A' }
const header = 'student_name,phone,class,section,admission_number'

test('matches section labels in either direction only inside the selected class', () => {
  const result = validateStudentImport([row, { ...row, class: 'lkg', section: 'b' }, { ...row, class: 'LKG' }], classes, sections, [])
  assert.deepEqual(result.resolved.map(item => item.section_id), ['n-a', 'l-b', undefined])
  assert.equal(result.errors.length, 1)
  assert.match(result.errors[0]!, /Row 4:.*LKG.*Section B/)
  const exact = validateStudentImport([row], classes, [...sections, { id: 'long', class_id: 'n', name: 'Section A' }], [])
  assert.equal(exact.resolved[0]?.section_id, 'long')
})

test('supports CSV aliases, quoted names, text identifiers, Excel dates and gaps in sheet rows', () => {
  const records = toRecords(parseCsv('\uFEFFname,student_phone,class_name,section_name,admission_number,dob\r\n\r\n"Example, A",00123,Nursery,A,0004,44927\r\n'))
  assert.deepEqual(records, [{ __row: '3', student_name: 'Example, A', phone: '00123', class: 'Nursery', section: 'A', admission_number: '0004', date_of_birth: '2023-01-01' }])
  const sparse = toRecords([{ line: 2, cells: header.split(',') }, { line: 19, cells: ['Example', '', 'Nursery', 'A'] }])
  assert.match(validateStudentImport(sparse, classes, sections, []).errors[0]!, /Row 19:.*phone/)
})

test('returns all corrections together, including both row numbers for duplicate admissions', () => {
  const records = toRecords(parseCsv(header + '\nOne,123,Nursery,A,ABC\n\nTwo,,Nursery,A,abc'))
  Object.assign(records[1]!, { date_of_birth: '2026-02-29', active_fee: '-1', siblings: '{}', concessions: '[', optional_subjects: 'Math' })
  const { errors } = validateStudentImport(records, classes, sections, subjects)
  assert.equal(errors.length, 7)
  assert.ok(errors.every(message => message.startsWith('Row 4:')))
  assert.match(errors.join('\n'), /admission_number.*row 2/)
  assert.doesNotThrow(() => JSON.stringify(errors))
  assert.equal(validateStudentImport(Array(36).fill({ ...row, phone: '' }), classes, sections, []).errors.length, 36)
})

test('validates optional detail fields before saving and retains supported subject formats', () => {
  const inputs = ['Art', '["art"]'].map(optional_subjects => ({
    ...row, optional_subjects, active_fee: '0', siblings: '[{"name":"Sibling"}]', date_of_birth: '2024-02-29',
  }))
  const { errors, resolved } = validateStudentImport(inputs, classes, sections, subjects)
  assert.deepEqual(errors, [])
  for (const item of resolved) {
    assert.deepEqual(item.optional_subjects, ['art'])
    assert.deepEqual(item.siblings, [{ name: 'Sibling' }])
    assert.equal(item.active_fee, 0)
  }
})

test('rejects missing, repeated or malformed columns and oversize batches', () => {
  assert.throws(() => toRecords(parseCsv('name,class,section\nExample,Nursery,A')), /phone/)
  assert.throws(() => toRecords(parseCsv(header + ',student_phone\nExample,123,Nursery,A,,456')), /appears twice/)
  assert.throws(() => parseCsv(header + '\n"Example,123,Nursery,A,'), /quotation/)
  assert.throws(() => toRecords(parseCsv(header + '\nExample,123,Nursery,A,'.repeat(501))), /500/)
})
