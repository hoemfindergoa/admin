export const CLASS_OPTIONS = [
  'Day Care', 'Play Group', 'Nursery', 'LKG', 'UKG',
  ...Array.from({ length: 12 }, (_, index) => `Class ${index + 1}`),
]

// Class IDs are referenced by enrolments, attendance, fees and saved forms.
// Translate the label without changing those references or deleting records.
export function schoolClassName(name?: string | null) {
  const label = name?.trim()
  if (!label || /^pre[\s-]*school$/i.test(label)) return null
  if (/^(pre[\s-]*nursery|play[\s-]*group)$/i.test(label)) return 'Play Group'
  return label
}

export function managedClasses<T extends { name: string }>(classes: T[] | null) {
  return (classes ?? []).flatMap(item => {
    const name = schoolClassName(item.name)
    return name ? [{ ...item, name }] : []
  })
}

export function managedClassDirectory(
  classes: { id: string; name: string }[] | null,
  sections: { id: string; class_id: string; name: string }[] | null,
) {
  const visible = managedClasses(classes)
  const classIds = new Set(visible.map(item => item.id))
  return {
    classes: visible,
    sections: (sections ?? []).filter(item => classIds.has(item.class_id)),
  }
}

// These IDs are also stored in forms created before the school set up classes.
export const defaultAdmissionClasses = [
  { id: 'pre-nursery', name: 'Play Group' },
  { id: 'nursery', name: 'Nursery' },
  { id: 'lkg', name: 'LKG' },
  { id: 'ukg', name: 'UKG' },
  ...Array.from({ length: 5 }, (_, i) => ({ id: String(i + 1), name: `Class ${i + 1}` })),
]

export function admissionClasses(classes: { id: string; name: string }[] | null) {
  const configured = managedClasses(classes)
  return configured.length ? configured : defaultAdmissionClasses
}
