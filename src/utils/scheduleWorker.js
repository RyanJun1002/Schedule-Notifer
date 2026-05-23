export const EVENTS_STORAGE_KEY = 'schedule-notifier-events'
export const SOUND_ENABLED_KEY = 'schedule-notifier-alerts-enabled'

function postToWorker(message) {
  if (!('serviceWorker' in navigator)) return

  const send = (target) => target?.postMessage(message)

  send(navigator.serviceWorker.controller)

  navigator.serviceWorker.ready?.then((reg) => {
    send(reg.active)
    reg.waiting?.postMessage(message)
    reg.installing?.postMessage(message)
  })
}

export async function registerScheduleWorker() {
  if (!('serviceWorker' in navigator)) return null

  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
    await navigator.serviceWorker.ready
    return reg
  } catch (err) {
    console.warn('Service worker registration failed:', err)
    return null
  }
}

export function syncScheduleWorker({ events, soundEnabled }) {
  const firedKeys = events.reduce((keys, e) => {
    if (e.notifiedEarly) keys.push(`${e.id}-early`)
    if (e.notifiedNow) keys.push(`${e.id}-now`)
    return keys
  }, [])

  const payload = { events, soundEnabled: soundEnabled === true, firedKeys }
  postToWorker({ type: 'SYNC', payload })
}

export async function closeAllNotifications() {
  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker.ready) {
      const reg = await navigator.serviceWorker.ready
      const list = reg.getNotifications ? await reg.getNotifications() : []
      list.forEach((n) => n.close())
    }
  } catch {
    /* ignore */
  }
}

export function stopWorkerRing(eventId) {
  postToWorker({ type: 'STOP_RING', payload: { eventId } })
}

export function stopAllWorkerRings() {
  postToWorker({ type: 'STOP_ALL' })
}

export function notifySoundOff() {
  postToWorker({ type: 'SOUND_OFF' })
}
