import { useState } from 'react'

export default function GroupPanel({
  user,
  groups,
  activeGroupId,
  onSelectGroup,
  onCreateGroup,
  onJoinGroup,
  onDeleteGroup,
}) {
  const [groupName, setGroupName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const activeGroup = groups.find((group) => group.id === activeGroupId)
  const canDeleteActiveGroup = activeGroup?.ownerId === user?.id

  const submitCreate = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const group = await onCreateGroup(groupName)
      setGroupName('')
      onSelectGroup(group.id)
    } catch (err) {
      setError(err?.message || 'Group could not be created.')
    } finally {
      setLoading(false)
    }
  }

  const submitJoin = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const group = await onJoinGroup(joinCode)
      setJoinCode('')
      onSelectGroup(group.id)
    } catch (err) {
      setError(err?.message || 'Group could not be joined.')
    } finally {
      setLoading(false)
    }
  }

  const copyCode = async () => {
    if (!activeGroup?.code) return
    try {
      await navigator.clipboard.writeText(activeGroup.code)
      setError('Group code copied.')
    } catch {
      setError(`Group code: ${activeGroup.code}`)
    }
  }

  const deleteActiveGroup = async () => {
    if (!activeGroup || !canDeleteActiveGroup) return

    const shouldDelete = window.confirm(
      `Delete "${activeGroup.name}"? This will remove the group and its shared events.`,
    )
    if (!shouldDelete) return

    setError('')
    setLoading(true)
    try {
      await onDeleteGroup(activeGroup)
    } catch (err) {
      setError(err?.message || 'Group could not be deleted.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="group-panel" aria-label="Groups">
      <div className="group-panel-heading">
        <div>
          <span className="section-kicker">Groups</span>
          <h2>Shared schedule</h2>
        </div>
        {activeGroup && (
          <button type="button" className="group-code" onClick={copyCode}>
            Code {activeGroup.code}
          </button>
        )}
      </div>

      {!user ? (
        <p className="group-empty">Log in to create or join a shared group.</p>
      ) : (
        <>
          <div className="group-switcher">
            <button
              type="button"
              className={`group-chip ${!activeGroupId ? 'active' : ''}`}
              onClick={() => onSelectGroup(null)}
            >
              My schedule
            </button>
            {groups.map((group) => (
              <button
                key={group.id}
                type="button"
                className={`group-chip ${group.id === activeGroupId ? 'active' : ''}`}
                onClick={() => onSelectGroup(group.id)}
              >
                {group.name}
              </button>
            ))}
          </div>

          <form className="group-form" onSubmit={submitCreate}>
            <label>
              Create group
              <input
                type="text"
                value={groupName}
                placeholder="Family, Team, Study group"
                onChange={(event) => setGroupName(event.target.value)}
              />
            </label>
            <button type="submit" className="btn primary small" disabled={loading}>
              Create
            </button>
          </form>

          <form className="group-form" onSubmit={submitJoin}>
            <label>
              Join with code
              <input
                type="text"
                value={joinCode}
                placeholder="ABC123"
                maxLength={8}
                onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
              />
            </label>
            <button type="submit" className="btn ghost small" disabled={loading}>
              Join
            </button>
          </form>

          {activeGroup && (
            <div className="group-active-tools">
              <p className="group-help">
                Share code <strong>{activeGroup.code}</strong> with another account to use this group.
              </p>
              {canDeleteActiveGroup && (
                <button
                  type="button"
                  className="group-delete"
                  onClick={deleteActiveGroup}
                  disabled={loading}
                >
                  Delete group
                </button>
              )}
            </div>
          )}

          {error && <p className="group-message">{error}</p>}
        </>
      )}
    </section>
  )
}
