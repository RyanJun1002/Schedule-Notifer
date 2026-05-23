import { useState } from 'react'

export default function AuthModal({
  mode,
  onClose,
  onSubmit,
  onSwitchMode,
  onGoogleAuth,
  onEmailAuth,
}) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const isSignUp = mode === 'signup'

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    if (error) setError('')
  }

  const completeAuth = (user) => {
    onSubmit(user)
    onClose()
  }

  const handleSubmit = (event) => {
    event.preventDefault()

    const name = form.name.trim()
    const email = form.email.trim()
    const password = form.password

    if (isSignUp && !name) {
      setError('Please enter your name.')
      return
    }

    if (!email.includes('@')) {
      setError('Please enter a valid email.')
      return
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    setLoading(true)
    setError('')

    Promise.resolve(onEmailAuth({ name, email, password, mode }))
      .then((user) => {
        completeAuth(user)
      })
      .catch((err) => {
        console.error('Email sign-in failed:', err)

        if (err?.code === 'auth/email-already-in-use') {
          setError('This email is already signed up. Please log in instead.')
        } else if (err?.code === 'auth/user-not-found' || err?.code === 'auth/invalid-credential') {
          setError('Email or password is incorrect.')
        } else if (err?.code === 'auth/operation-not-allowed') {
          setError('Email/password sign-in is not enabled in Firebase Authentication yet.')
        } else {
          setError(`Firebase sign-in failed: ${err?.code || 'unknown error'}`)
        }

        setLoading(false)
      })
  }

  const handleGmail = () => {
    setError('')
    setLoading(true)

    try {
      const timeoutId = window.setTimeout(() => {
        setLoading(false)
        setError('If Google sign-in did not open, please try again.')
      }, 5000)

      Promise.resolve(onGoogleAuth())
        .then((user) => {
          if (user) {
            window.clearTimeout(timeoutId)
            completeAuth(user)
          }
        })
        .catch((err) => {
          window.clearTimeout(timeoutId)
          console.error('Google sign-in failed:', err)

          if (err?.code === 'auth/popup-closed-by-user') {
            setError('Google sign-in was closed before it finished.')
          } else if (err?.code === 'auth/operation-not-allowed') {
            setError('Google sign-in is not enabled in Firebase Authentication yet.')
          } else if (err?.code === 'auth/unauthorized-domain') {
            setError('This domain is not authorized in Firebase Authentication.')
          } else if (err?.code === 'auth/popup-blocked') {
            setError('The browser blocked the Google sign-in popup.')
          } else {
            setError(`Google sign-in failed: ${err?.code || 'unknown error'}`)
          }

          setLoading(false)
        })
    } catch (err) {
      console.error('Google sign-in failed:', err)

      if (err?.code === 'auth/popup-closed-by-user') {
        setError('Google sign-in was closed before it finished.')
        setLoading(false)
        return
      }

      if (err?.code === 'auth/operation-not-allowed') {
        setError('Google sign-in is not enabled in Firebase Authentication yet.')
        setLoading(false)
        return
      }

      if (err?.code === 'auth/unauthorized-domain') {
        setError('This domain is not authorized in Firebase Authentication.')
        setLoading(false)
        return
      }

      if (err?.code === 'auth/popup-blocked') {
        setError('The browser blocked the Google sign-in popup.')
        setLoading(false)
        return
      }

      setError(`Google sign-in failed: ${err?.code || 'unknown error'}`)
      setLoading(false)
    }
  }

  return (
    <div className="auth-overlay" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <form className="auth-card" onSubmit={handleSubmit}>
        <button type="button" className="auth-close" onClick={onClose} aria-label="Close">
          x
        </button>

        <div className="auth-heading">
          <span className="auth-kicker">Schedule Notifier</span>
          <h2 id="auth-title">{isSignUp ? 'Create account' : 'Log in'}</h2>
          <p>
            {isSignUp
              ? 'Make a profile to keep your schedule connected.'
              : 'Welcome back. Continue with your schedule.'}
          </p>
        </div>

        <button type="button" className="gmail-button" onClick={handleGmail} disabled={loading}>
          <span aria-hidden="true">G</span>
          {loading
            ? 'Opening Google...'
            : isSignUp
              ? 'Sign up with Gmail'
              : 'Continue with Gmail'}
        </button>

        <div className="auth-divider">
          <span>or</span>
        </div>

        {isSignUp && (
          <label>
            Name
            <input
              type="text"
              value={form.name}
              placeholder="Your name"
              autoComplete="name"
              autoFocus
              onChange={(event) => update('name', event.target.value)}
            />
          </label>
        )}

        <label>
          Email
          <input
            type="email"
            value={form.email}
            placeholder="you@gmail.com"
            autoComplete="email"
            autoFocus={!isSignUp}
            onChange={(event) => update('email', event.target.value)}
          />
        </label>

        <label>
          Password
          <input
            type="password"
            value={form.password}
            placeholder="At least 6 characters"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            onChange={(event) => update('password', event.target.value)}
          />
        </label>

        {error && <p className="login-error">{error}</p>}

        <button type="submit" className="btn primary login-submit" disabled={loading}>
          {isSignUp ? 'Sign up' : 'Log in'}
        </button>

        <p className="auth-switch">
          {isSignUp ? 'Already have an account?' : 'New here?'}
          <button
            type="button"
            onClick={() => onSwitchMode(isSignUp ? 'login' : 'signup')}
          >
            {isSignUp ? 'Log in' : 'Sign up'}
          </button>
        </p>
      </form>
    </div>
  )
}
