const DB_NAME = 'schedule-notifier'
const DB_STORE = 'kv'
const CHECK_MS = 10000
const RING_MS = 2500
const DEFAULT_LEAD = 15

let state = {
  events: [],
  soundEnabled: true,
  firedKeys: [],
  ringing: {},
}

let checkTimer = null

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(DB_STORE)) {
        req.result.createObjectStore(DB_STORE)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function dbGet(key) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readonly')
    const req = tx.objectStore(DB_STORE).get(key)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function dbSet(key, value) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite')
    tx.objectStore(DB_STORE).put(value, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

async function persistState() {
  await dbSet('worker-state', {
    events: state.events,
    soundEnabled: state.soundEnabled,
    firedKeys: state.firedKeys,
  })
}

async function loadState() {
  const saved = await dbGet('worker-state')
  if (saved) {
    state.events = saved.events || []
    state.soundEnabled = saved.soundEnabled === true
    state.firedKeys = saved.firedKeys || []
  }
}

async function closeAllNotifications() {
  try {
    const list = await self.registration.getNotifications()
    list.forEach((n) => n.close())
  } catch {
    /* ignore */
  }
}

function stopAllRinging() {
  Object.keys(state.ringing).forEach(stopRinging)
}

function parseEventDate(event) {
  return new Date(`${event.date}T${event.time}`).getTime()
}

function minutesUntil(event) {
  return Math.floor((parseEventDate(event) - Date.now()) / 60_000)
}

function hasFired(key) {
  return state.firedKeys.includes(key)
}

function markFired(key) {
  if (!hasFired(key)) state.firedKeys.push(key)
}

async function showNotify(event, minutesLeft, phase) {
  if (!state.soundEnabled) return

  const isNow = phase === 'now' || minutesLeft <= 0
  const title = isNow ? `Now: ${event.title}` : `In ${minutesLeft} min: ${event.title}`
  const body = event.description || `${event.date} at ${event.time}`

  await self.registration.showNotification(title, {
    body,
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    tag: `notify-${event.id}-${phase}`,
    silent: false,
    renotify: true,
    requireInteraction: isNow,
    vibrate: isNow ? [300, 120, 300, 120, 300] : [200, 100, 200],
    data: { eventId: event.id, phase },
  })
}

function stopRinging(eventId) {
  if (state.ringing[eventId]) {
    clearInterval(state.ringing[eventId])
    delete state.ringing[eventId]
  }
}

function startRinging(event) {
  if (!state.soundEnabled || event.alarmDismissed || event.completed) return

  stopRinging(event.id)
  const ring = () => {
    if (!state.soundEnabled || event.alarmDismissed || event.completed) {
      stopRinging(event.id)
      return
    }
    showNotify(event, 0, 'now').catch(() => {})
  }
  ring()
  state.ringing[event.id] = setInterval(ring, RING_MS)
}

async function checkEvents() {
  if (!state.soundEnabled) {
    stopAllRinging()
    await closeAllNotifications()
    return
  }

  const now = Date.now()
  let changed = false

  for (const event of state.events) {
    if (event.completed || event.alarmDismissed) {
      stopRinging(event.id)
      continue
    }

    const eventTime = parseEventDate(event)
    const leadMs = (event.remindMinutes ?? DEFAULT_LEAD) * 60_000
    const notifyAt = eventTime - leadMs

    if (leadMs > 0 && !event.notifiedEarly && now >= notifyAt && now < eventTime) {
      const key = `${event.id}-early`
      if (!hasFired(key)) {
        markFired(key)
        changed = true
        await showNotify(event, minutesUntil(event), 'early')
        event.notifiedEarly = true
      }
    }

    if (now >= eventTime && !event.notifiedNow) {
      const key = `${event.id}-now`
      if (!hasFired(key)) {
        markFired(key)
        changed = true
        event.notifiedNow = true
        startRinging(event)
      }
    }
  }

  if (changed) await persistState()
}

function scheduleCheck() {
  if (checkTimer) clearInterval(checkTimer)
  checkEvents()
  checkTimer = setInterval(() => checkEvents(), CHECK_MS)
}

async function applySoundOff() {
  state.soundEnabled = false
  stopAllRinging()
  await closeAllNotifications()
  await persistState()
}

self.addEventListener('install', (e) => {
  e.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      await loadState()
      scheduleCheck()
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (e) => {
  const { type, payload } = e.data || {}

  if (type === 'SYNC') {
    const wasEnabled = state.soundEnabled
    state.events = payload.events || []
    state.soundEnabled = payload.soundEnabled === true
    if (Array.isArray(payload.firedKeys)) state.firedKeys = payload.firedKeys

    Object.keys(state.ringing).forEach((id) => {
      if (!state.events.some((ev) => ev.id === id)) stopRinging(id)
    })

    if (!state.soundEnabled) {
      applySoundOff()
      return
    }

    if (!wasEnabled && state.soundEnabled) {
      persistState().then(() => scheduleCheck())
      return
    }

    persistState().then(() => checkEvents())
    return
  }

  if (type === 'STOP_RING' && payload?.eventId) {
    stopRinging(payload.eventId)
    closeAllNotifications()
  }

  if (type === 'STOP_ALL') {
    stopAllRinging()
    closeAllNotifications()
  }

  if (type === 'SOUND_OFF') {
    applySoundOff()
  }
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const eventId = e.notification.data?.eventId
  if (eventId) stopRinging(eventId)
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      if (list.length) return list[0].focus()
      return self.clients.openWindow('/')
    }),
  )
})
