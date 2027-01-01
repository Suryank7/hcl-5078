import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../features/auth/AuthContext'
import { Button } from '../../components/common/Button'
import { Input } from '../../components/common/Input'
import { ErrorAlert } from '../../components/common/ErrorAlert'
import type { ErrorResponse } from '../../types/api'
import { AuthBrandPanel } from './AuthBrandPanel'

export function SignInPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [mfaCode, setMfaCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<ErrorResponse | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({})

  const validate = () => {
    const errs: { username?: string; password?: string } = {}
    if (!username.trim()) errs.username = 'Username is required'
    if (!password) errs.password = 'Password is required'
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setLoading(true)
    setError(null)
    try {
      await login(username.trim(), password, mfaCode.trim() || undefined)
      navigate('/', { replace: true })
    } catch (err: unknown) {
      const ax = err as { response?: { data?: ErrorResponse; status?: number } }
      if (ax.response?.data) {
        setError(ax.response.data)
      } else {
        setError({
          status: 0,
          message: 'Unable to reach the authentication service.',
          errors: null,
          timestamp: new Date().toISOString(),
        })
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="sign-in-page">
      <span className="sign-in-page__badge" aria-hidden="true">Secure access</span>

      <AuthBrandPanel />

      <section className="sign-in-form-section" aria-labelledby="sign-in-heading">
        <div className="sign-in-card">
          <h1 id="sign-in-heading" className="sign-in-card__title">
            <span className="sr-only">Sign in — </span>
            <span className="sign-in-card__welcome">Welcome back</span>
          </h1>
          <p className="sign-in-card__subtitle">Sign in to access the Gatekeeper workspace.</p>

          <form onSubmit={handleSubmit} noValidate>
            <Input
              label="Username"
              name="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              error={fieldErrors.username}
              placeholder="Enter your username"
              autoComplete="username"
            />
            <Input
              label="Password"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              placeholder="Enter your password"
              autoComplete="current-password"
            />
            <Input
              label="MFA code (if enabled)"
              name="mfaCode"
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              placeholder="6-digit code"
              autoComplete="one-time-code"
            />
            <p className="sign-in-hint">
              Authentication provider and token flow are configured by the backend.
            </p>
            <ErrorAlert error={error} />
            <Button type="submit" className="sign-in-submit btn-block" loading={loading} disabled={loading}>
              Continue
            </Button>
          </form>

          <p className="sign-in-card__footer">
            Protected workspace · Secure session required
            <span className="sign-in-card__switch">
              Need an account? <Link to="/sign-up">Sign up</Link>
            </span>
          </p>
        </div>
      </section>
    </div>
  )
}
