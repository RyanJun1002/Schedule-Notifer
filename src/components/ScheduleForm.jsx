import { useEffect, useState } from 'react'
import { formatDateKey } from '../utils/date'
import DateInput from './DateInput'
import TimeInput from './TimeInput'

const CATEGORIES = [
  { id: 'work', label: 'Work', color: '#3b82f6' },
  { id: 'personal', label: 'Personal', color: '#8b5cf6' },
  { id: 'health', label: 'Health', color: '#10b981' },
  { id: 'study', label: 'Study', color: '#f59e0b' },
  { id: 'other', label: 'Other', color: '#64748b' },
]

const REMIND_OPTIONS = [
  { value: 0, label: 'At event time' },
  { value: 5, label: '5 minutes before' },
  { value: 15, label: '15 minutes before' },
  { value: 30, label: '30 minutes before' },
  { value: 60, label: '1 hour before' },
  { value: 1440, label: '1 day before' },
]

const emptyForm = () => ({
  title: '',
  description: '',
  date: formatDateKey(new Date()),
  time: '09:00',
  category: 'personal',
  remindMinutes: 15,
  attachments: [],
})

export default function ScheduleForm({
  editing,
  onSubmit,
  onCancel,
  defaultDate,
  allowAttachments = false,
  showDate = true,
}) {
  const [form, setForm] = useState(emptyForm)

  useEffect(() => {
    if (editing) {
      setForm({
        title: editing.title,
        description: editing.description ?? '',
        date: editing.date,
        time: editing.time,
        category: editing.category ?? 'personal',
        remindMinutes: editing.remindMinutes ?? 15,
        attachments: editing.attachments ?? [],
      })
    } else {
      setForm({ ...emptyForm(), date: defaultDate || formatDateKey(new Date()) })
    }
  }, [defaultDate, editing])

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!form.title.trim()) return
    onSubmit(form)
    if (!editing) setForm(emptyForm())
  }

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  const addAttachments = (files) => {
    const nextFiles = Array.from(files || []).map((file) => ({
      id: `${Date.now()}-${file.name}`,
      name: file.name,
      type: file.type || 'file',
      size: file.size,
    }))
    setForm((current) => ({
      ...current,
      attachments: [...(current.attachments || []), ...nextFiles].slice(0, 6),
    }))
  }

  const removeAttachment = (id) => {
    setForm((current) => ({
      ...current,
      attachments: (current.attachments || []).filter((file) => file.id !== id),
    }))
  }

  return (
    <form className="schedule-form" lang="en" onSubmit={handleSubmit}>
      <h2>{editing ? 'Edit event' : 'New event'}</h2>

      <label>
        Title
        <input
          type="text"
          placeholder="What do you need to do?"
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
          required
          autoFocus
        />
      </label>

      <label>
        Description (optional)
        <textarea
          placeholder="Add a note..."
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
          rows={2}
        />
      </label>

      <div className="form-row form-row-datetime">
        {showDate && (
          <div className="form-field">
            <span>Date</span>
            <DateInput value={form.date} onChange={(v) => set('date', v)} />
          </div>
        )}
        <div className="form-field">
          <span>Time</span>
          <TimeInput value={form.time} onChange={(v) => set('time', v)} />
        </div>
      </div>

      <label>
        Category
        <div className="category-pills">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`pill ${form.category === c.id ? 'active' : ''}`}
              style={{ '--pill-color': c.color }}
              onClick={() => set('category', c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </label>

      <label>
        Reminder
        <select
          value={form.remindMinutes}
          onChange={(e) => set('remindMinutes', Number(e.target.value))}
        >
          {REMIND_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      {allowAttachments ? (
        <div className="form-field attachment-field">
          <span>Attachments</span>
          <label className="attachment-drop">
            Add photo, video, or file
            <input
              type="file"
              multiple
              accept="image/*,video/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
              onChange={(event) => {
                addAttachments(event.target.files)
                event.target.value = ''
              }}
            />
          </label>
          {form.attachments?.length > 0 && (
            <div className="attachment-list">
              {form.attachments.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  className="attachment-chip"
                  onClick={() => removeAttachment(file.id)}
                  title="Remove attachment"
                >
                  {file.name}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="attachment-upsell">
          Pro and Family can attach photos, videos, and files.
        </p>
      )}

      <div className="form-actions">
        {editing && (
          <button type="button" className="btn ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn primary">
          {editing ? 'Save' : 'Add'}
        </button>
      </div>
    </form>
  )
}
