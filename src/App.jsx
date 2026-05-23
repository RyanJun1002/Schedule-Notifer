import { useCallback, useEffect, useMemo, useState } from 'react'
import AuthModal from './components/AuthModal'
import GroupPanel from './components/GroupPanel'
import InAppAlert from './components/InAppAlert'
import MiniCalendar from './components/MiniCalendar'
import NotificationToggle from './components/NotificationToggle'
import ProModal from './components/ProModal'
import ScheduleForm from './components/ScheduleForm'
import ScheduleList from './components/ScheduleList'
import { useNotifications } from './hooks/useNotifications'
import { useSchedules } from './hooks/useSchedules'
import {
  createGroup,
  deleteGroup,
  getGoogleRedirectUser,
  joinGroupByCode,
  logoutFirebase,
  signInWithEmail,
  signInWithGoogleRedirect,
  signUpWithEmail,
  watchUserGroups,
  watchAuthState,
} from './firebase'
import { formatDateKey, formatDisplayDate } from './utils/date'
import {
  closeAllNotifications,
  notifySoundOff,
  stopAllWorkerRings,
  stopWorkerRing,
  syncScheduleWorker,
} from './utils/scheduleWorker'
import { playDing, startAlarmLoop, stopAlarmLoop } from './utils/sound'

const ALERTS_ENABLED_KEY = 'schedule-notifier-alerts-enabled'
const USER_KEY = 'schedule-notifier-user'
const ACTIVE_GROUP_KEY = 'schedule-notifier-active-group'
const GROUP_ALARM_SCOPE_KEY = 'schedule-notifier-group-alarm-scope'
const THEME_KEY = 'schedule-notifier-theme'
const SUBSCRIPTION_KEY = 'schedule-notifier-subscription'
const SUBSCRIPTION_KEY_PREFIX = `${SUBSCRIPTION_KEY}:`
const PENDING_SUBSCRIPTION_KEY = 'schedule-notifier-pending-subscription'
const PAID_SUBSCRIPTION_STATUSES = ['checkout_returned', 'stripe_returned', 'verified']
const COMPLIMENTARY_ACCESS_EMAILS = [
  'annalee7151@gmail.com',
  'annalee012@gmail.com',
  'gte483w@gmail.com',
]

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

function createFreeSubscription() {
  return { plan: 'free', familyMembers: [] }
}

function getSubscriptionStorageKey(user) {
  const email = normalizeEmail(typeof user === 'string' ? user : user?.email)
  return email ? `${SUBSCRIPTION_KEY_PREFIX}${email}` : null
}

function loadAlertsEnabled() {
  try {
    const raw = localStorage.getItem(ALERTS_ENABLED_KEY)
    return raw === null ? true : raw === 'true'
  } catch {
    return true
  }
}

function loadTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    /* ignore */
  }

  return globalThis.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

function loadUser() {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function loadActiveGroupId() {
  try {
    return localStorage.getItem(ACTIVE_GROUP_KEY)
  } catch {
    return null
  }
}

function loadGroupAlarmScope() {
  try {
    return localStorage.getItem(GROUP_ALARM_SCOPE_KEY) || 'mine'
  } catch {
    return 'mine'
  }
}

function loadSubscriptionForUser(user) {
  const storageKey = getSubscriptionStorageKey(user)
  if (!storageKey) return createFreeSubscription()

  try {
    const raw = localStorage.getItem(storageKey)
    const saved = raw ? JSON.parse(raw) : null
    if (!saved) return createFreeSubscription()

    const isPaidPlan = saved.plan === 'pro' || saved.plan === 'family'
    const hasStripeStatus = PAID_SUBSCRIPTION_STATUSES.includes(saved.stripe?.status)

    if (isPaidPlan && !hasStripeStatus) {
      return createFreeSubscription()
    }

    return saved
  } catch {
    return createFreeSubscription()
  }
}

export default function App() {
  const [alertsEnabled, setAlertsEnabled] = useState(loadAlertsEnabled)
  const [user, setUser] = useState(loadUser)
  const [groups, setGroups] = useState([])
  const [activeGroupId, setActiveGroupId] = useState(loadActiveGroupId)
  const [inAppAlert, setInAppAlert] = useState(null)
  const [editing, setEditing] = useState(null)
  const [filter, setFilter] = useState('upcoming')
  const [query, setQuery] = useState('')
  const [selectedDate, setSelectedDate] = useState(null)
  const [showEventForm, setShowEventForm] = useState(false)
  const [toast, setToast] = useState(null)
  const [authMode, setAuthMode] = useState(null)
  const [authChecking, setAuthChecking] = useState(true)
  const [selectedGroupMember, setSelectedGroupMember] = useState('all')
  const [groupAlarmScope, setGroupAlarmScope] = useState(loadGroupAlarmScope)
  const [subscription, setSubscription] = useState(() => createFreeSubscription())
  const [showProModal, setShowProModal] = useState(false)
  const [theme, setTheme] = useState(loadTheme)

  const showToast = useCallback((message) => {
    setToast(message)
    setTimeout(() => setToast(null), 3000)
  }, [])

  const handleDataError = useCallback(
    (err) => {
      console.error('Firebase data error:', err)
      showToast(err?.message || 'Firebase data error')
    },
    [showToast],
  )

  const {
    events,
    addEvent,
    updateEvent,
    deleteEvent,
    toggleComplete,
    markNotified,
    dismissAlarm,
  } = useSchedules({ groupId: activeGroupId, user, onError: handleDataError })

  const ringingEventId = inAppAlert?.event?.id ?? null
  const activeGroup = useMemo(
    () => groups.find((group) => group.id === activeGroupId) || null,
    [activeGroupId, groups],
  )
  const groupMembers = useMemo(() => {
    if (!activeGroup) return []
    const ids = activeGroup.members || []
    const emails = activeGroup.memberEmails || []

    return ids.map((id, index) => {
      const email = emails[index] || ''
      const fallback = email || id
      return {
        id,
        email,
        name: fallback.split('@')[0] || 'User',
      }
    })
  }, [activeGroup])
  const alarmEvents = useMemo(() => {
    if (!activeGroupId || groupAlarmScope === 'all') return events
    return events.filter((event) => event.ownerId === user?.id)
  }, [activeGroupId, events, groupAlarmScope, user])
  const hasComplimentaryAccess = COMPLIMENTARY_ACCESS_EMAILS.includes(normalizeEmail(user?.email))
  const hasPaidGroupAccess =
    (subscription.plan === 'pro' || subscription.plan === 'family')
    && PAID_SUBSCRIPTION_STATUSES.includes(subscription.stripe?.status)
  const hasGroupAccess = hasComplimentaryAccess || hasPaidGroupAccess
  const visiblePlan = hasComplimentaryAccess ? 'pro' : subscription.plan

  useEffect(() => {
    if (!hasGroupAccess && activeGroupId) {
      setActiveGroupId(null)
    }
  }, [activeGroupId, hasGroupAccess])

  useEffect(() => {
    localStorage.setItem(ALERTS_ENABLED_KEY, String(alertsEnabled))
  }, [alertsEnabled])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content',
      theme === 'light' ? '#f8fbff' : '#0f1419',
    )
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  useEffect(() => {
    localStorage.removeItem(SUBSCRIPTION_KEY)
  }, [])

  useEffect(() => {
    setSubscription(loadSubscriptionForUser(user))
  }, [user?.email])

  useEffect(() => {
    const storageKey = getSubscriptionStorageKey(user)
    if (!storageKey) return

    const userEmail = normalizeEmail(user?.email)
    const subscriptionEmail = normalizeEmail(subscription.accountEmail)
    if (
      (subscription.plan === 'pro' || subscription.plan === 'family')
      && subscriptionEmail
      && subscriptionEmail !== userEmail
    ) {
      return
    }

    localStorage.setItem(storageKey, JSON.stringify(subscription))
  }, [subscription, user])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const checkout = params.get('checkout')
    const plan = params.get('stripe_plan')
    const cameFromStripe = document.referrer.includes('stripe.com')

    let pending = null
    try {
      const raw = localStorage.getItem(PENDING_SUBSCRIPTION_KEY)
      pending = raw ? JSON.parse(raw) : null
    } catch {
      pending = null
    }

    const pendingEmail = normalizeEmail(pending?.accountEmail)
    const userEmail = normalizeEmail(user?.email)
    const pendingBelongsToUser = pendingEmail && userEmail && pendingEmail === userEmail

    const resolvedPlan =
      checkout === 'success' && pendingBelongsToUser && ['pro', 'family'].includes(pending?.plan)
        ? pending.plan
        : null

    if (!resolvedPlan || !userEmail) return

    const nextSubscription = {
      plan: resolvedPlan,
      accountEmail: userEmail,
      familyMembers: resolvedPlan === 'family' ? pending?.familyMembers || [] : [],
      stripe: {
        status: checkout === 'success' ? 'checkout_returned' : 'stripe_returned',
        returnedPlan: plan || '',
        usedPendingPlan: pending?.plan || '',
        completedAt: new Date().toISOString(),
      },
    }

    setSubscription(nextSubscription)
    localStorage.removeItem(PENDING_SUBSCRIPTION_KEY)
    showToast(resolvedPlan === 'family' ? 'Family subscription activated' : 'Pro subscription activated')

    params.delete('checkout')
    params.delete('stripe_plan')
    const nextUrl = `${window.location.pathname}${params.toString() ? `?${params}` : ''}`
    window.history.replaceState({}, '', nextUrl)
  }, [showToast, user?.email])

  useEffect(() => {
    localStorage.setItem(GROUP_ALARM_SCOPE_KEY, groupAlarmScope)
  }, [groupAlarmScope])

  useEffect(() => {
    setSelectedGroupMember('all')
  }, [activeGroupId])

  useEffect(() => {
    if (activeGroupId) {
      localStorage.setItem(ACTIVE_GROUP_KEY, activeGroupId)
    } else {
      localStorage.removeItem(ACTIVE_GROUP_KEY)
    }
  }, [activeGroupId])

  useEffect(() => {
    if (!hasGroupAccess) {
      setGroups([])
      return () => {}
    }

    return watchUserGroups(
      user,
      (nextGroups) => {
        setGroups(nextGroups)
        if (activeGroupId && !nextGroups.some((group) => group.id === activeGroupId)) {
          setActiveGroupId(null)
        }
      },
      handleDataError,
    )
  }, [activeGroupId, handleDataError, hasGroupAccess, user])

  useEffect(() => {
    return watchAuthState((firebaseUser) => {
      setAuthChecking(false)
      if (!firebaseUser) {
        localStorage.removeItem(USER_KEY)
        localStorage.removeItem(ACTIVE_GROUP_KEY)
        setUser(null)
        setGroups([])
        setActiveGroupId(null)
        return
      }
      localStorage.setItem(USER_KEY, JSON.stringify(firebaseUser))
      setUser(firebaseUser)
      setAuthMode(null)
    })
  }, [])

  useEffect(() => {
    getGoogleRedirectUser()
      .then((redirectUser) => {
        if (!redirectUser) return
        localStorage.setItem(USER_KEY, JSON.stringify(redirectUser))
        setUser(redirectUser)
        setAuthMode(null)
        setAuthChecking(false)
        showToast('Gmail connected')
      })
      .catch((err) => {
        console.error('Google redirect sign-in failed:', err)
        setAuthChecking(false)
        showToast(`Google sign-in failed: ${err?.code || 'unknown error'}`)
      })
  }, [])

  useEffect(() => {
    syncScheduleWorker({ events: alarmEvents, soundEnabled: alertsEnabled })
  }, [alarmEvents, alertsEnabled])

  useEffect(() => {
    if (inAppAlert && alertsEnabled) {
      startAlarmLoop()
      return () => stopAlarmLoop()
    }
    stopAlarmLoop()
    if (!alertsEnabled) setInAppAlert(null)
  }, [inAppAlert, alertsEnabled])

  const handleInAppAlert = useCallback(
    (alert) => {
      if (!alertsEnabled || alert.event.alarmDismissed) return
      setInAppAlert(alert)
    },
    [alertsEnabled],
  )

  const { permission, requestPermission, supported } = useNotifications({
    events: alarmEvents,
    markNotified,
    defaultLeadMinutes: 15,
    enabled: alertsEnabled,
    onInAppAlert: handleInAppAlert,
    ringingEventId,
  })

  const dismissAlert = useCallback(() => {
    const id = inAppAlert?.event?.id
    stopAlarmLoop()
    if (id) {
      stopWorkerRing(id)
      dismissAlarm(id)
    }
    closeAllNotifications()
    setInAppAlert(null)
  }, [inAppAlert, dismissAlarm])

  const handleToggleAlerts = async (next) => {
    if (next) playDing()
    if (next && supported && permission !== 'granted') {
      const result = await requestPermission()
      if (result === 'denied') {
        showToast('Browser notifications blocked. In-app alerts still work.')
      }
    }
    if (!next) {
      stopAlarmLoop()
      stopAllWorkerRings()
      notifySoundOff()
      closeAllNotifications()
      setInAppAlert(null)
    }
    setAlertsEnabled(next)
    showToast(next ? 'Sound enabled' : 'Sound disabled')
  }

  const handleStopAlarm = useCallback(() => {
    const id = inAppAlert?.event?.id
    stopAlarmLoop()
    if (id) stopWorkerRing(id)
    setInAppAlert(null)
    if (id) {
      deleteEvent(id)
      if (editing?.id === id) setEditing(null)
      showToast('Event ended')
    }
  }, [inAppAlert, deleteEvent, editing])

  const handleSubmit = (form) => {
    if (editing) {
      updateEvent(editing.id, form)
      setEditing(null)
      setShowEventForm(false)
      showToast('Event updated')
    } else {
      addEvent(form)
      setShowEventForm(false)
      showToast('Event added')
    }
  }

  const openNewEvent = () => {
    setEditing(null)
    setShowEventForm(true)
  }

  const openEditEvent = (event) => {
    setEditing(event)
    setShowEventForm(true)
  }

  const closeEventForm = () => {
    setEditing(null)
    setShowEventForm(false)
  }

  const handleDelete = (id) => {
    stopWorkerRing(id)
    deleteEvent(id)
    if (editing?.id === id) setEditing(null)
    if (inAppAlert?.event?.id === id) dismissAlert()
    showToast('Event deleted')
  }

  const memberFilteredEvents = useMemo(() => {
    if (!activeGroupId || selectedGroupMember === 'all') return events
    return events.filter((event) => event.ownerId === selectedGroupMember)
  }, [activeGroupId, events, selectedGroupMember])

  const filteredByDate = useMemo(() => {
    if (!selectedDate) return memberFilteredEvents
    return memberFilteredEvents.filter((e) => e.date === selectedDate)
  }, [memberFilteredEvents, selectedDate])

  const todayKey = formatDateKey(new Date())

  const todayCount = useMemo(() => {
    return events.filter((e) => e.date === todayKey && !e.completed).length
  }, [events, todayKey])

  const doneCount = useMemo(() => {
    return events.filter((e) => e.completed).length
  }, [events])

  const upcomingCount = useMemo(
    () =>
      events.filter((e) => {
        const dt = new Date(`${e.date}T${e.time}`)
        return !e.completed && dt >= new Date()
      }).length,
    [events],
  )

  const baseEvents = selectedDate ? filteredByDate : memberFilteredEvents
  const visibleEvents =
    filter === 'upcoming'
      ? baseEvents.filter((e) => {
          const dt = new Date(`${e.date}T${e.time}`)
          return !e.completed && dt >= new Date()
        })
      : filter === 'completed'
        ? baseEvents.filter((e) => e.completed)
        : baseEvents

  const normalizedQuery = query.trim().toLowerCase()
  const listEvents = normalizedQuery
    ? visibleEvents.filter((event) =>
        [event.title, event.description, event.category]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(normalizedQuery)),
      )
    : visibleEvents

  const selectedDateLabel = selectedDate ? formatDisplayDate(selectedDate) : null
  const calendarEvents = memberFilteredEvents.filter((event) => {
    if (!normalizedQuery) return true
    return [event.title, event.description, event.category]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(normalizedQuery))
  })
  const selectedDayEvents = selectedDate
    ? calendarEvents.filter((event) => event.date === selectedDate)
    : []

  const selectToday = () => {
    setSelectedDate(todayKey)
  }

  const handleLogin = (nextUser) => {
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser))
    setUser(nextUser)
    setAuthChecking(false)
    showToast(
      nextUser.provider === 'gmail'
        ? 'Gmail connected'
        : `${nextUser.name} signed in`,
    )
  }

  const handleEmailAuth = ({ mode, name, email, password }) => {
    return mode === 'signup'
      ? signUpWithEmail({ name, email, password })
      : signInWithEmail({ email, password })
  }

  const handleCreateGroup = async (name) => {
    const group = await createGroup({ name, user })
    showToast(`Group created: ${group.name}`)
    return group
  }

  const handleJoinGroup = async (code) => {
    const group = await joinGroupByCode({ code, user })
    showToast(`Joined ${group.name}`)
    return group
  }

  const handleDeleteGroup = async (group) => {
    if (!group) return

    await deleteGroup({ groupId: group.id, user })
    setActiveGroupId(null)
    setGroups((currentGroups) => currentGroups.filter((currentGroup) => currentGroup.id !== group.id))
    showToast(`Deleted group: ${group.name}`)
  }

  const handleStripeCheckout = (nextSubscription) => {
    if (!user) {
      setAuthMode('login')
      showToast('Please log in before subscribing')
      return
    }

    const paymentLink =
      nextSubscription.plan === 'family'
        ? import.meta.env.VITE_STRIPE_FAMILY_PAYMENT_LINK
        : import.meta.env.VITE_STRIPE_PRO_PAYMENT_LINK

    if (!paymentLink) {
      showToast('Stripe payment link is not configured yet')
      return
    }

    localStorage.setItem(PENDING_SUBSCRIPTION_KEY, JSON.stringify({
      ...nextSubscription,
      accountEmail: normalizeEmail(user.email),
      accountId: user.id,
    }))

    const checkoutUrl = new URL(paymentLink)
    checkoutUrl.searchParams.set('client_reference_id', user.id)
    window.location.href = checkoutUrl.toString()
  }

  const handleLogout = async () => {
    try {
      await logoutFirebase()
    } catch {
      // Local sign-outs should still clear the app session.
    }
    localStorage.removeItem(USER_KEY)
    localStorage.removeItem(ACTIVE_GROUP_KEY)
    setUser(null)
    setGroups([])
    setActiveGroupId(null)
    setSelectedGroupMember('all')
    setAuthChecking(false)
    showToast('Logged out')
  }

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <span className="logo-mark" aria-hidden="true">
            <span className="logo-face">
              <span className="logo-hand logo-hand-hour" />
              <span className="logo-hand logo-hand-minute" />
              <span className="logo-dot" />
            </span>
            <span className="logo-spark logo-spark-left" />
            <span className="logo-spark logo-spark-right" />
          </span>
          <div>
            <h1>Schedule Notifier</h1>
            <p>Organize your day and get reminded on time</p>
          </div>
        </div>

        <div className="header-stats">
          <div className="stat">
            <span className="stat-value">{todayCount}</span>
            <span className="stat-label">Today</span>
          </div>
          <div className="stat stat-done">
            <span className="stat-value">{doneCount}</span>
            <span className="stat-label">Done</span>
          </div>
          <div className="stat">
            <span className="stat-value">{upcomingCount}</span>
            <span className="stat-label">Upcoming</span>
          </div>
        </div>

        <NotificationToggle
          enabled={alertsEnabled}
          onChange={handleToggleAlerts}
          supported={supported}
        />

        <button
          type="button"
          className="theme-button"
          onClick={() => setTheme((currentTheme) => (currentTheme === 'dark' ? 'light' : 'dark'))}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? 'Light mode' : 'Dark mode'}
        </button>

        <button
          type="button"
          className={`pro-button ${visiblePlan !== 'free' ? 'active' : ''}`}
          onClick={() => setShowProModal(true)}
        >
          {visiblePlan === 'family'
            ? 'Family'
            : visiblePlan === 'pro'
              ? 'Pro'
              : 'Go Pro'}
        </button>

        {authChecking && !user ? (
          <div className="user-profile auth-loading">
            <span className="user-avatar" aria-hidden="true">?</span>
            <div className="user-profile-text">
              <strong>Checking account</strong>
              <span>Please wait</span>
            </div>
          </div>
        ) : user ? (
          <div className="user-profile">
            <button type="button" className="user-profile-button" aria-label="Account profile">
              {user.photoURL ? (
                <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />
              ) : (
                <span className="user-avatar" aria-hidden="true">
                  {(user.name || user.email || 'U').charAt(0).toUpperCase()}
                </span>
              )}
              <span className="user-profile-text">
                <strong>
                  {user.name || 'Signed in'}
                  {hasGroupAccess && (
                    <em className={`profile-plan-badge ${visiblePlan}`}>
                      {visiblePlan === 'family' ? 'Family' : 'Pro user'}
                    </em>
                  )}
                </strong>
                <span>{user.email || (user.provider === 'gmail' ? 'Gmail connected' : 'Local profile')}</span>
              </span>
            </button>
            <button type="button" className="btn ghost small" onClick={handleLogout}>
              Log out
            </button>
          </div>
        ) : (
          <div className="auth-actions">
            <button type="button" className="btn ghost small" onClick={() => setAuthMode('login')}>
              Log in
            </button>
            <button type="button" className="btn primary small" onClick={() => setAuthMode('signup')}>
              Sign up
            </button>
          </div>
        )}
      </header>

      <main className="calendar-workspace">
        <section className="calendar-stage" aria-label="Calendar">
          <div className="calendar-stage-toolbar">
            <button type="button" className="add-event-fab" onClick={openNewEvent} aria-label="Add event">
              +
            </button>
            <label className="calendar-search">
              <span>Search</span>
              <input
                type="search"
                placeholder="Title, note, category"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <button type="button" className="btn ghost small" onClick={selectToday}>
              Today
            </button>
          </div>

          {activeGroup && (
            <div className="group-schedule-bar">
              <div className="member-tabs" aria-label="Group schedule members">
                <button
                  type="button"
                  className={`member-tab all ${selectedGroupMember === 'all' ? 'active' : ''}`}
                  onClick={() => setSelectedGroupMember('all')}
                >
                  All
                </button>
                {groupMembers.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    className={`member-tab ${selectedGroupMember === member.id ? 'active' : ''}`}
                    onClick={() => setSelectedGroupMember(member.id)}
                    title={member.email || member.name}
                  >
                    <span aria-hidden="true">{member.name.charAt(0).toUpperCase()}</span>
                    <small>{member.name}</small>
                  </button>
                ))}
              </div>

              <label className="alarm-scope-toggle">
                <span>{groupAlarmScope === 'mine' ? 'My alerts' : 'Group alerts'}</span>
                <input
                  type="checkbox"
                  checked={groupAlarmScope === 'all'}
                  onChange={(event) => setGroupAlarmScope(event.target.checked ? 'all' : 'mine')}
                />
                <i aria-hidden="true" />
              </label>
            </div>
          )}

          <MiniCalendar
            events={calendarEvents}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            variant="full"
          />
        </section>

        <details className="group-drawer">
          <summary>Groups and subscription</summary>
          {hasGroupAccess ? (
            <GroupPanel
              user={user}
              groups={groups}
              activeGroupId={activeGroupId}
              onSelectGroup={setActiveGroupId}
              onCreateGroup={handleCreateGroup}
              onJoinGroup={handleJoinGroup}
              onDeleteGroup={handleDeleteGroup}
            />
          ) : (
            <section className="group-panel locked" aria-label="Groups locked">
              <div className="group-panel-heading">
                <div>
                  <span className="section-kicker">Groups</span>
                  <h2>Shared schedule</h2>
                </div>
                <span className="group-code">Pro</span>
              </div>
              <p className="group-empty">
                Groups are a Pro feature. Upgrade to Pro or Family to create shared schedules.
              </p>
              <button type="button" className="btn primary small" onClick={() => setShowProModal(true)}>
                View plans
              </button>
            </section>
          )}
        </details>
      </main>

      {selectedDate && (
        <div className="modal-layer" role="dialog" aria-modal="true" aria-labelledby="day-events-title">
          <section className="sheet-card day-events-sheet">
            <div className="sheet-header">
              <div>
                <span className="section-kicker">Events</span>
                <h2 id="day-events-title">{selectedDateLabel}</h2>
              </div>
              <button type="button" className="auth-close" onClick={() => setSelectedDate(null)} aria-label="Close">
                X
              </button>
            </div>

            <div className="toolbar">
              <div className="filters">
                {[
                  { id: 'upcoming', label: 'Upcoming' },
                  { id: 'all', label: 'All' },
                  { id: 'completed', label: 'Done' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`filter-btn ${filter === f.id ? 'active' : ''}`}
                    onClick={() => setFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button type="button" className="btn primary small" onClick={openNewEvent}>
                Add event
              </button>
            </div>

            <ScheduleList
              events={selectedDayEvents}
              filter={filter}
              onEdit={openEditEvent}
              onDelete={handleDelete}
              onToggle={toggleComplete}
              showOwner={Boolean(activeGroup)}
            />
          </section>
        </div>
      )}

      {showEventForm && (
        <div className="modal-layer" role="dialog" aria-modal="true" aria-labelledby="event-form-title">
          <section className="sheet-card event-form-sheet">
            <div className="sheet-header">
              <div>
                <span className="section-kicker">{editing ? 'Edit' : 'New'}</span>
                <h2 id="event-form-title">{editing ? 'Edit event' : 'New event'}</h2>
              </div>
              <button type="button" className="auth-close" onClick={closeEventForm} aria-label="Close">
                X
              </button>
            </div>
            <ScheduleForm
              editing={editing}
              onSubmit={handleSubmit}
              onCancel={closeEventForm}
              defaultDate={selectedDate || todayKey}
              allowAttachments={hasGroupAccess}
              showDate={false}
            />
          </section>
        </div>
      )}

      <InAppAlert
        alert={inAppAlert}
        onDismiss={dismissAlert}
        onStopAlarm={handleStopAlarm}
      />
      {authMode && (
        <AuthModal
          mode={authMode}
          onClose={() => setAuthMode(null)}
          onSubmit={handleLogin}
          onSwitchMode={setAuthMode}
          onGoogleAuth={signInWithGoogleRedirect}
          onEmailAuth={handleEmailAuth}
        />
      )}
      {showProModal && (
        <ProModal
          subscription={subscription}
          onClose={() => setShowProModal(false)}
          onCheckout={handleStripeCheckout}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
