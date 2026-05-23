import { useCallback, useEffect, useState } from 'react'
import {
  addGroupEvent,
  deleteGroupEvent,
  patchGroupEvent,
  updateGroupEvent,
  watchGroupEvents,
} from '../firebase'

const STORAGE_KEY = 'schedule-notifier-events'

function makeEventId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function normalizeEvent(e) {
  if (e.notified && e.notifiedEarly == null && e.notifiedNow == null) {
    return { ...e, notifiedEarly: true, notifiedNow: true }
  }
  return {
    ...e,
    notifiedEarly: e.notifiedEarly ?? false,
    notifiedNow: e.notifiedNow ?? false,
    alarmDismissed: e.alarmDismissed ?? false,
  }
}

function loadEvents() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw).map(normalizeEvent) : []
  } catch {
    return []
  }
}

function saveEvents(events) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(events))
}

export function useSchedules({ groupId = null, user = null, onError } = {}) {
  const [events, setEvents] = useState(loadEvents)

  useEffect(() => {
    if (groupId) return
    saveEvents(events)
  }, [events, groupId])

  useEffect(() => {
    if (!groupId) {
      setEvents(loadEvents())
      return undefined
    }

    return watchGroupEvents(
      groupId,
      (nextEvents) => setEvents(nextEvents.map(normalizeEvent)),
      onError,
    )
  }, [groupId, onError])

  const addEvent = useCallback((event) => {
    if (groupId) {
      addGroupEvent(groupId, {
        ...event,
        ownerId: user?.id || '',
        ownerName: user?.name || 'User',
        ownerEmail: user?.email || '',
        ownerPhotoURL: user?.photoURL || '',
      }).catch(onError)
      return
    }

    setEvents((prev) => [
      ...prev,
      {
        ...event,
        id: makeEventId(),
        ownerId: user?.id || '',
        ownerName: user?.name || 'Me',
        ownerEmail: user?.email || '',
        ownerPhotoURL: user?.photoURL || '',
        notifiedEarly: false,
        notifiedNow: false,
        alarmDismissed: false,
      },
    ])
  }, [groupId, onError, user])

  const updateEvent = useCallback((id, updates) => {
    if (groupId) {
      updateGroupEvent(groupId, id, updates).catch(onError)
      return
    }

    setEvents((prev) =>
      prev.map((e) =>
        e.id === id
          ? {
              ...e,
              ...updates,
              notifiedEarly: false,
              notifiedNow: false,
              alarmDismissed: false,
            }
          : e,
      ),
    )
  }, [groupId, onError])

  const deleteEvent = useCallback((id) => {
    if (groupId) {
      deleteGroupEvent(groupId, id).catch(onError)
      return
    }

    setEvents((prev) => prev.filter((e) => e.id !== id))
  }, [groupId, onError])

  const toggleComplete = useCallback((id) => {
    if (groupId) {
      const event = events.find((e) => e.id === id)
      if (event) patchGroupEvent(groupId, id, { completed: !event.completed }).catch(onError)
      return
    }

    setEvents((prev) =>
      prev.map((e) => (e.id === id ? { ...e, completed: !e.completed } : e)),
    )
  }, [events, groupId, onError])

  const markNotified = useCallback((id, phase) => {
    if (groupId) {
      if (phase === 'early') patchGroupEvent(groupId, id, { notifiedEarly: true }).catch(onError)
      if (phase === 'now') patchGroupEvent(groupId, id, { notifiedNow: true }).catch(onError)
      return
    }

    setEvents((prev) =>
      prev.map((e) => {
        if (e.id !== id) return e
        if (phase === 'early') return { ...e, notifiedEarly: true }
        if (phase === 'now') return { ...e, notifiedNow: true }
        return e
      }),
    )
  }, [groupId, onError])

  const dismissAlarm = useCallback((id) => {
    if (groupId) {
      patchGroupEvent(groupId, id, { alarmDismissed: true }).catch(onError)
      return
    }

    setEvents((prev) =>
      prev.map((e) => (e.id === id ? { ...e, alarmDismissed: true } : e)),
    )
  }, [groupId, onError])

  return {
    events,
    addEvent,
    updateEvent,
    deleteEvent,
    toggleComplete,
    markNotified,
    dismissAlarm,
  }
}
