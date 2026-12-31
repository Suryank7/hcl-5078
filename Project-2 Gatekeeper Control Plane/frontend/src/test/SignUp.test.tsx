import { render } from '@testing-library/react'
import { describe, test, expect } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

import { SignUpPage } from '../pages/auth/SignUpPage'

describe('SignUpPage', () => {
  test('explains administrator-provisioned sign-up and links to sign in', () => {
    const { container, getByRole } = render(
      <MemoryRouter>
        <SignUpPage />
      </MemoryRouter>,
    )
    expect(container.textContent).toContain('Create your account')
    expect(container.textContent).toContain('Self-service sign-up is not enabled')
    expect(container.textContent).toContain('Back to sign in')
    const signInLinks = container.querySelectorAll('a[href="/sign-in"]')
    expect(signInLinks.length).toBeGreaterThan(0)
    expect(getByRole('heading', { level: 1, name: /Create your account/i })).toBeTruthy()
  })
})
