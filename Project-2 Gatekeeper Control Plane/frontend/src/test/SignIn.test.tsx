import { render } from '@testing-library/react'
import { describe, test, expect } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

import { AuthProvider } from '../features/auth/AuthContext'
import { SignInPage } from '../pages/auth/SignInPage'

describe('SignInPage', () => {
  test('renders username and password fields', () => {
    const { container } = render(
      <MemoryRouter>
        <AuthProvider>
          <SignInPage />
        </AuthProvider>
      </MemoryRouter>,
    )
    expect(container.textContent).toContain('Username')
    expect(container.textContent).toContain('Password')
    expect(container.textContent).toContain('Continue')
  })
})