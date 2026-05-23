import { formatTime12 } from '../utils/timeFormat'

export default function InAppAlert({ alert, onDismiss, onStopAlarm }) {
  if (!alert) return null

  const { event, minutesLeft } = alert
  const isNow = minutesLeft <= 0
  const timeLabel = formatTime12(event.time)

  return (
    <div className="in-app-alert-overlay" role="alertdialog" aria-labelledby="alert-title">
      <div className="in-app-alert in-app-alert-ringing">
        <div className="in-app-alert-icon" aria-hidden="true">
          {isNow ? 'NOW' : 'REM'}
        </div>
        <div className="in-app-alert-body">
          <p className="in-app-alert-tag">{isNow ? 'Event time' : 'Reminder'}</p>
          <h2 id="alert-title">{event.title}</h2>
          {event.description && <p className="in-app-alert-desc">{event.description}</p>}
          <p className="in-app-alert-meta">
            {isNow
              ? `Starting now - ${timeLabel}`
              : `In ${minutesLeft} min - ${event.date} at ${timeLabel}`}
          </p>
          <div className="in-app-alert-actions">
            <button type="button" className="btn danger stop-alarm-btn" onClick={onStopAlarm}>
              Stop alarm
            </button>
            <button type="button" className="btn ghost" onClick={onDismiss}>
              Dismiss
            </button>
          </div>
        </div>
        <button type="button" className="in-app-alert-close" onClick={onDismiss} aria-label="Dismiss">
          x
        </button>
      </div>
    </div>
  )
}
