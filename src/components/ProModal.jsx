import { useState } from 'react'

const FAMILY_SLOTS = 3

export default function ProModal({ subscription, onClose, onCheckout }) {
  const [familyEmails, setFamilyEmails] = useState(
    subscription.familyMembers?.length
      ? [...subscription.familyMembers, '', '', ''].slice(0, FAMILY_SLOTS)
      : Array(FAMILY_SLOTS).fill(''),
  )

  const checkoutPro = () => {
    onCheckout({ plan: 'pro', familyMembers: [] })
  }

  const checkoutFamily = () => {
    onCheckout({
      plan: 'family',
      familyMembers: familyEmails.map((email) => email.trim()).filter(Boolean),
    })
  }

  const updateFamilyEmail = (index, value) => {
    setFamilyEmails((current) =>
      current.map((email, emailIndex) => (emailIndex === index ? value : email)),
    )
  }

  return (
    <div className="auth-overlay" role="dialog" aria-modal="true" aria-labelledby="pro-title">
      <div className="pro-card">
        <button type="button" className="auth-close" onClick={onClose} aria-label="Close">
          x
        </button>

        <div className="auth-heading">
          <span className="auth-kicker">Schedule Notifier Pro</span>
          <h2 id="pro-title">Upgrade your schedule</h2>
          <p>Groups are available with Pro or Family.</p>
        </div>

        <div className="plan-grid">
          <section className="plan-card">
            <span className="plan-name">Pro</span>
            <strong>$3.99 <small>/ month</small></strong>
            <p>Unlock shared groups for your account.</p>
            <button type="button" className="btn primary" onClick={checkoutPro}>
              Checkout with Stripe
            </button>
          </section>

          <section className="plan-card featured">
            <span className="plan-name">Family</span>
            <strong>$11.99 <small>/ month</small></strong>
            <p>Pay once and include up to 3 more people.</p>

            <div className="family-fields">
              {familyEmails.map((email, index) => (
                <label key={index}>
                  Member {index + 1}
                  <input
                    type="email"
                    value={email}
                    placeholder="person@gmail.com"
                    onChange={(event) => updateFamilyEmail(index, event.target.value)}
                  />
                </label>
              ))}
            </div>

            <button type="button" className="btn primary" onClick={checkoutFamily}>
              Checkout with Stripe
            </button>
          </section>
        </div>

        <p className="billing-note">
          You will be redirected to Stripe's secure checkout page.
        </p>
      </div>
    </div>
  )
}
