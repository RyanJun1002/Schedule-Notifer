import { useEffect, useState } from 'react'
import { formatDateKey, getMonthDays, isSameDay, MONTH_NAMES } from '../utils/date'

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function MiniCalendar({ events, selectedDate, onSelectDate, variant = 'mini' }) {
  const viewDate = selectedDate
    ? new Date(selectedDate + 'T00:00:00')
    : new Date()
  const [year, setYear] = useState(viewDate.getFullYear())
  const [month, setMonth] = useState(viewDate.getMonth())

  useEffect(() => {
    if (!selectedDate) return
    const next = new Date(selectedDate + 'T00:00:00')
    setYear(next.getFullYear())
    setMonth(next.getMonth())
  }, [selectedDate])

  const today = new Date()
  const days = getMonthDays(year, month)

  const eventDates = new Set(
    events.filter((e) => !e.completed).map((e) => e.date),
  )

  const prevMonth = () => {
    if (month === 0) {
      setMonth(11)
      setYear((y) => y - 1)
    } else setMonth((m) => m - 1)
  }

  const nextMonth = () => {
    if (month === 11) {
      setMonth(0)
      setYear((y) => y + 1)
    } else setMonth((m) => m + 1)
  }

  return (
    <div className={`mini-calendar ${variant === 'full' ? 'calendar-full' : ''}`}>
      <div className="cal-header">
        <button type="button" className="icon-btn" onClick={prevMonth} aria-label="Previous month">
          &lt;
        </button>
        <span>
          {MONTH_NAMES[month]} {year}
        </span>
        <button type="button" className="icon-btn" onClick={nextMonth} aria-label="Next month">
          &gt;
        </button>
      </div>

      <div className="cal-weekdays">
        {WEEKDAY_LABELS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>

      <div className="cal-grid">
        {days.map((day, i) => {
          if (!day) return <span key={`pad-${i}`} className="cal-day empty" />

          const key = formatDateKey(day)
          const isToday = isSameDay(day, today)
          const isSelected = selectedDate === key
          const hasEvents = eventDates.has(key)

          return (
            <button
              key={key}
              type="button"
              className={[
                'cal-day',
                isToday && 'today',
                isSelected && 'selected',
                hasEvents && 'has-events',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => onSelectDate(isSelected ? null : key)}
            >
              <span>{day.getDate()}</span>
              {variant === 'full' && hasEvents && (
                <small>
                  {events.filter((event) => event.date === key && !event.completed).length}
                </small>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
