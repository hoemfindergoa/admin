export function schoolToday() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date())
}

export function validSchoolDate(value: string) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const day = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value
}

export function schoolDateLabel(value: string, weekday = false) {
  if (!validSchoolDate(value)) return 'No date'
  return new Date(value + 'T00:00:00Z').toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', weekday: weekday ? 'long' : undefined, timeZone: 'UTC',
  })
}
