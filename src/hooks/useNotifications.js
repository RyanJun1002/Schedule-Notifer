import { useCallback, useEffect, useRef, useState } from 'react'

const CHECK_INTERVAL_MS = 10_000
const ALERT_WINDOW_MS = 60_000

function parseEventDate(event) {
  return new Date(`${event.date}T${event.time}`)
}

function minutesUntil(event) {
  const diff = parseEventDate(event).getTime() - Date.now()
  return Math.floor(diff / 60_000)
}

export function useNotifications({
  events,
  markNotified,
  defaultLeadMinutes,
  enabled,
  onInAppAlert,
  ringingEventId,
}) {
  const [permission, setPermission] = useState(
    () => globalThis.Notification?.permission ?? 'default',
  )
  const firedRef = useRef(new Set())

  const requestPermission = useCallback(async () => {
    if (!globalThis.Notification?.requestPermission) return 'denied'
    const result = await globalThis.Notification.requestPermission()
    setPermission(result)
    return result
  }, [])

  const fireAlert = useCallback(
    (event, minutesLeft, phase) => {
      if (!enabled || event.alarmDismissed || event.completed) return

      const isNow = phase === 'now' || minutesLeft <= 0
      const title = isNow ? `Now: ${event.title}` : `In ${minutesLeft} min: ${event.title}`
      const body = event.description
        ? event.description
        : `${event.date} at ${event.time}`

      onInAppAlert?.({ event, minutesLeft: isNow ? 0 : minutesLeft, title, body })

      if (permission === 'granted' && globalThis.Notification) {
        new globalThis.Notification(title, {
          body,
          icon: '/favicon.svg',
          tag: `${event.id}-${phase}`,
        })
      }
    },
    [permission, onInAppAlert, enabled],
  )

  useEffect(() => {
    if (!enabled) return

    const check = () => {
      const now = Date.now()

      for (const event of events) {
        if (event.completed || event.alarmDismissed) continue
        if (ringingEventId === event.id) continue

        const eventTime = parseEventDate(event).getTime()
        const leadMs = (event.remindMinutes ?? defaultLeadMinutes) * 60_000
        const notifyAt = eventTime - leadMs

        if (leadMs > 0 && !event.notifiedEarly && now >= notifyAt && now < eventTime) {
          const key = `${event.id}-early`
          if (firedRef.current.has(key)) continue
          fireAlert(event, minutesUntil(event), 'early')
          firedRef.current.add(key)
          markNotified(event.id, 'early')
        }

        if (!event.notifiedNow && now >= eventTime && now < eventTime + ALERT_WINDOW_MS) {
          const key = `${event.id}-now`
          if (firedRef.current.has(key)) continue
          fireAlert(event, 0, 'now')
          firedRef.current.add(key)
          markNotified(event.id, 'now')
        }
      }
    }

    check()
    const id = setInterval(check, CHECK_INTERVAL_MS)
    return () => clearInterval(id)
  }, [events, defaultLeadMinutes, markNotified, fireAlert, enabled, ringingEventId])

  return { permission, requestPermission, supported: Boolean(globalThis.Notification) }
}
