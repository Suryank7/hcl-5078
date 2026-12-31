import { render } from '@testing-library/react'
import { describe, test, expect } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../features/auth/AuthContext'

import { AppShell } from '../layouts/AppShell.tsx'

describe('AppShell', () => {
  test('renders navigation links', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </MemoryRouter>,
    )
    expect(container.textContent).toContain('Overview')
    expect(container.textContent).toContain('API Routes')
    expect(container.textContent).toContain('Analytics')
    expect(container.textContent).toContain('Services')
  })

  test('active navigation state', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/routes']}>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </MemoryRouter>,
    )
    const activeLink = container.querySelector('a.active')
    expect(activeLink).not.toBeNull()
    expect(activeLink?.textContent).toContain('API Routes')
  })
})