const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function formatDateKey(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatDisplayDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00')
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(d)
  target.setHours(0, 0, 0, 0)

  const diff = Math.round((target - today) / 86_400_000)
  const weekday = WEEKDAYS[d.getDay()]

  if (diff === 0) return `Today (${weekday})`
  if (diff === 1) return `Tomorrow (${weekday})`
  if (diff === -1) return `Yesterday (${weekday})`

  return `${dateStr.replace(/-/g, '/')} (${weekday})`
}

export function getMonthDays(year, month) {
  const first = new Date(year, month, 1)
  const last = new Date(year, month + 1, 0)
  const startPad = first.getDay()
  const days = []

  for (let i = 0; i < startPad; i++) days.push(null)
  for (let d = 1; d <= last.getDate(); d++) {
    days.push(new Date(year, month, d))
  }
  return days
}

export function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function sortEvents(events) {
  return [...events].sort((a, b) => {
    const da = `${a.date}T${a.time}`
    const db = `${b.date}T${b.time}`
    return da.localeCompare(db)
  })
}

export function groupByDate(events) {
  const sorted = sortEvents(events)
  const groups = new Map()
  for (const e of sorted) {
    if (!groups.has(e.date)) groups.set(e.date, [])
    groups.get(e.date).push(e)
  }
  return groups
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
