import { parseTime24, toTime24 } from '../utils/timeFormat'
import WheelSelect from './WheelSelect'

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1)
const MINUTES = Array.from({ length: 60 }, (_, i) => i)

export default function TimeInput({ value, onChange, id }) {
  const { hour12, minute, period } = parseTime24(value)
  const hourOptions = HOURS.map((value) => ({ value, label: String(value).padStart(2, '0') }))
  const minuteOptions = MINUTES.map((value) => ({
    value,
    label: String(value).padStart(2, '0'),
  }))
  const periodOptions = ['AM', 'PM'].map((value) => ({ value, label: value }))

  const update = (patch) => {
    const next = {
      hour12,
      minute,
      period,
      ...patch,
    }
    onChange(toTime24(next.hour12, next.minute, next.period))
  }

  return (
    <div className="time-input wheel-grid" id={id}>
      <WheelSelect
        label="Hour"
        value={hour12}
        options={hourOptions}
        onChange={(nextHour) => update({ hour12: nextHour })}
        loop
      />
      <span className="time-sep" aria-hidden="true">
        :
      </span>
      <WheelSelect
        label="Minute"
        value={minute}
        options={minuteOptions}
        onChange={(nextMinute) => update({ minute: nextMinute })}
        loop
      />
      <WheelSelect
        label="Period"
        value={period}
        options={periodOptions}
        onChange={(nextPeriod) => update({ period: nextPeriod })}
        className="wheel-period"
      />
    </div>
  )
}
