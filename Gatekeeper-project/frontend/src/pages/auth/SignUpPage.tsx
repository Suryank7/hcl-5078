import { Link } from 'react-router-dom'
import { KeyRound, ShieldCheck, UserPlus } from 'lucide-react'
import { AuthBrandPanel } from './AuthBrandPanel'

const STEPS = [
  {
    icon: UserPlus,
    title: 'Organization is created',
    text: 'A platform administrator registers your organization in the Gatekeeper control plane.',
  },
  {
    icon: ShieldCheck,
    title: 'Tenant admin is provisioned',
    text: 'Your platform administrator issues a tenant administrator username and temporary password.',
  },
  {
    icon: KeyRound,
    title: 'Sign in and manage your edge',
    text: 'Use the issued credentials on the sign-in screen to configure routes and inspect analytics.',
  },
]

export function SignUpPage() {
  return (
    <div className="sign-in-page sign-up-page">
      <span className="sign-in-page__badge" aria-hidden="true">Admin-provisioned</span>

      <AuthBrandPanel
        chip="Access provisioning"
        headline="Your workspace starts with a provisioned account."
        copy="Gatekeeper uses administrator-issued accounts so every route and analytics view stays scoped to your organization."
        footer="Admin-provisioned access · No public self-registration"
      />

      <section className="sign-in-form-section" aria-labelledby="sign-up-heading">
        <div className="sign-in-card sign-in-card--signup">
          <h1 id="sign-up-heading" className="sign-in-card__title">
            <span className="sr-only">Sign up — </span>
            <span className="sign-in-card__welcome">Create your account</span>
          </h1>
          <p className="sign-in-card__subtitle">
            Gatekeeper accounts are provisioned by a platform administrator.
          </p>

          <div className="sign-up-notice" role="note">
            <span className="sign-up-notice__icon" aria-hidden="true">
              <ShieldCheck size={20} />
            </span>
            <div>
              <p className="sign-up-notice__title">Self-service sign-up is not enabled</p>
              <p className="sign-up-notice__text">
                The API management service does not expose public registration. Accounts must be
                provisioned by an administrator before first sign-in.
              </p>
            </div>
          </div>

          <ol className="sign-up-steps" aria-label="How account provisioning works">
            {STEPS.map(({ icon: Icon, title, text }, index) => (
              <li key={title} className="sign-up-step">
                <span className="sign-up-step__num" aria-hidden="true">
                  {index + 1}
                </span>
                <span className="sign-up-step__icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <div className="sign-up-step__text">
                  <p className="sign-up-step__title">{title}</p>
                  <p className="sign-up-step__copy">{text}</p>
                </div>
              </li>
            ))}
          </ol>

          <Link to="/sign-in" className="btn btn-primary btn-block sign-in-submit sign-up-back">
            Back to sign in
          </Link>

          <p className="sign-in-card__footer">
            Already have credentials? <Link to="/sign-in">Sign in</Link>
          </p>
        </div>
      </section>
    </div>
  )
}
