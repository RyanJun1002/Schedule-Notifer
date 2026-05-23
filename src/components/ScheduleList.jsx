import { formatDisplayDate, groupByDate } from '../utils/date'
import { formatTime12 } from '../utils/timeFormat'

const CATEGORY_COLORS = {
  work: '#3b82f6',
  personal: '#8b5cf6',
  health: '#10b981',
  study: '#f59e0b',
  other: '#64748b',
}

function formatRemindLabel(minutes) {
  if (minutes === 0) return 'At event time'
  if (minutes >= 1440) return '1 day before'
  if (minutes >= 60) {
    const hours = minutes / 60
    return hours === 1 ? '1 hour before' : `${hours} hours before`
  }
  return minutes === 1 ? '1 minute before' : `${minutes} minutes before`
}

function EventCard({ event, onEdit, onDelete, onToggle, showOwner }) {
  const color = CATEGORY_COLORS[event.category] ?? CATEGORY_COLORS.other
  const ownerInitial = (event.ownerName || event.ownerEmail || 'U').charAt(0).toUpperCase()

  return (
    <article
      className={`event-card ${event.completed ? 'completed' : ''}`}
      style={{ '--accent': color }}
    >
      <button
        type="button"
        className="check-btn"
        onClick={() => onToggle(event.id)}
        aria-label={event.completed ? 'Mark incomplete' : 'Mark complete'}
      >
        {event.completed ? '✓' : ''}
      </button>

      <div className="event-body">
        <h3>{event.title}</h3>
        {event.description && <p>{event.description}</p>}
        <div className="event-meta">
          <span className="time">{formatTime12(event.time)}</span>
          <span className="remind">{formatRemindLabel(event.remindMinutes ?? 15)}</span>
          {event.attachments?.length > 0 && (
            <span className="event-attachments">
              {event.attachments.length} attachment{event.attachments.length === 1 ? '' : 's'}
            </span>
          )}
          {showOwner && (
            <span className="event-owner">
              <span aria-hidden="true">{ownerInitial}</span>
              {event.ownerName || event.ownerEmail || 'Unknown'}
            </span>
          )}
        </div>
      </div>

      <div className="event-actions">
        <button type="button" className="icon-btn text" onClick={() => onEdit(event)} title="Edit">
          Edit
        </button>
        <button
          type="button"
          className="icon-btn text danger"
          onClick={() => onDelete(event.id)}
          title="Delete"
        >
          Del
        </button>
      </div>
    </article>
  )
}

export default function ScheduleList({
  events,
  filter,
  onEdit,
  onDelete,
  onToggle,
  showOwner = false,
}) {
  const filtered =
    filter === 'all'
      ? events
      : filter === 'upcoming'
        ? events.filter((e) => {
            const dt = new Date(`${e.date}T${e.time}`)
            return !e.completed && dt >= new Date()
          })
        : events.filter((e) => e.completed)

  const groups = groupByDate(filtered)

  if (filtered.length === 0) {
    return (
      <div className="empty-state">
        <span className="empty-icon" aria-hidden="true">
          -
        </span>
        <p>
          {filter === 'completed'
            ? 'No completed events yet'
            : 'No events scheduled'}
        </p>
        <p className="empty-hint">Use the plus button to add a new event</p>
      </div>
    )
  }

  return (
    <div className="schedule-list">
      {[...groups.entries()].map(([date, dayEvents]) => (
        <section key={date} className="day-group">
          <h3 className="day-heading">{formatDisplayDate(date)}</h3>
          {dayEvents.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onEdit={onEdit}
              onDelete={onDelete}
              onToggle={onToggle}
              showOwner={showOwner}
            />
          ))}
        </section>
      ))}
    </div>
  )
}
