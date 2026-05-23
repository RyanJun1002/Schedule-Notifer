export function parseTime24(time24) {
  const [hStr, mStr] = (time24 || '09:00').split(':')
  const h24 = Number(hStr) || 0
  const minute = Number(mStr) || 0
  const period = h24 >= 12 ? 'PM' : 'AM'
  let hour12 = h24 % 12
  if (hour12 === 0) hour12 = 12
  return { hour12, minute, period }
}

export function toTime24(hour12, minute, period) {
  let h = Number(hour12) % 12
  if (period === 'PM') h += 12
  if (period === 'AM' && Number(hour12) === 12) h = 0
  const m = Number(minute) || 0
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function formatTime12(time24) {
  const { hour12, minute, period } = parseTime24(time24)
  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`
}
