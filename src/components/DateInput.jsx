import { MONTH_NAMES } from '../utils/date'
import WheelSelect from './WheelSelect'

function daysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate()
}

function parseDateKey(dateKey) {
  const [y, m, d] = (dateKey || '').split('-').map(Number)
  return {
    year: y || new Date().getFullYear(),
    month: (m || 1) - 1,
    day: d || 1,
  }
}

function toDateKey(year, monthIndex, day) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export default function DateInput({ value, onChange }) {
  const { year, month, day } = parseDateKey(value)
  const maxDay = daysInMonth(year, month)
  const safeDay = Math.min(day, maxDay)

  const years = []
  const baseYear = new Date().getFullYear()
  for (let y = baseYear - 2; y <= baseYear + 5; y++) years.push(y)
  const monthOptions = MONTH_NAMES.map((name, i) => ({ value: i, label: name.slice(0, 3) }))
  const dayOptions = Array.from({ length: maxDay }, (_, i) => {
    const value = i + 1
    return { value, label: String(value).padStart(2, '0') }
  })
  const yearOptions = years.map((value) => ({ value, label: String(value) }))

  const update = (patch) => {
    const next = { year, month, day: safeDay, ...patch }
    const cap = daysInMonth(next.year, next.month)
    const d = Math.min(next.day, cap)
    onChange(toDateKey(next.year, next.month, d))
  }

  return (
    <div className="date-input wheel-grid">
      <WheelSelect
        label="Month"
        value={month}
        options={monthOptions}
        onChange={(nextMonth) => update({ month: nextMonth })}
        loop
        allowTyping={false}
      />
      <WheelSelect
        label="Day"
        value={safeDay}
        options={dayOptions}
        onChange={(nextDay) => update({ day: nextDay })}
      />
      <WheelSelect
        label="Year"
        value={year}
        options={yearOptions}
        onChange={(nextYear) => update({ year: nextYear })}
      />
    </div>
  )
}
