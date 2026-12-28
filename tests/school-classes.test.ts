import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { admissionClasses, CLASS_OPTIONS, managedClassDirectory, schoolClassName } from '../lib/school-classes'

const classes = [
  { id: 'retired', name: 'Preschool', sort_order: 0 },
  { id: 'early', name: 'Pre Nursery', sort_order: 2 },
  { id: 'next', name: 'Nursery', sort_order: 3 },
]

test('class lists retain IDs and section links without changing stored records', () => {
  const directory = managedClassDirectory(classes, [
    { id: 'old', name: 'A', class_id: 'retired' },
    { id: 'current', name: 'A', class_id: 'early' },
  ])
  assert.deepEqual(directory.classes, [{ id: 'early', name: 'Play Group', sort_order: 2 }, classes[2]])
  assert.deepEqual(directory.sections, [{ id: 'current', name: 'A', class_id: 'early' }])
  assert.equal(classes[1]?.name, 'Pre Nursery')
  assert.deepEqual(admissionClasses(classes), directory.classes)
})

test('new schools and existing admission forms use the same Play Group label', () => {
  for (const list of [CLASS_OPTIONS, admissionClasses([]).map(item => item.name)]) {
    assert.equal(list.filter(name => name === 'Play Group').length, 1)
    assert.ok(!list.includes('Pre Nursery') && !list.includes('Preschool'))
  }
  assert.equal(admissionClasses([]).find(item => item.id === 'pre-nursery')?.name, 'Play Group')
})

test('student import labels normalize common spellings and preserve unrelated classes', () => {
  for (const name of ['pre nursery', ' Pre-Nursery ', 'Playgroup', 'Play Group']) {
    assert.equal(schoolClassName(name), 'Play Group')
  }
  for (const name of ['Preschool', 'PRE-SCHOOL', ' Pre School ']) assert.equal(schoolClassName(name), null)
  for (const name of ['Day Care', 'Nursery', 'LKG', 'Class 12']) assert.equal(schoolClassName(name), name)
})
