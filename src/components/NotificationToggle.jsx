export default function NotificationToggle({ enabled, onChange, supported }) {
  return (
    <label className={`notify-toggle ${enabled ? 'on' : ''}`} title={enabled ? 'Turn sound off' : 'Turn sound on'}>
      <input
        type="checkbox"
        checked={enabled}
        onChange={(e) => onChange(e.target.checked)}
        aria-label="Sound"
      />
      <span className="notify-toggle-track" aria-hidden="true">
        <span className="notify-toggle-thumb" />
      </span>
      <span className="notify-toggle-label">
        {enabled ? 'Sound on' : 'Sound off'}
        {!supported && <span className="notify-toggle-hint"> (in-app only)</span>}
      </span>
    </label>
  )
}
