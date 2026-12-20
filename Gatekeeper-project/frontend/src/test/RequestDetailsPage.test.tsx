import { render, screen, waitFor } from '@testing-library/react'
import { describe, test, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { RequestDetailsPage } from '../pages/analytics/RequestDetailsPage'
import { analyticsApi } from '../api/client'
import { useAuth } from '../features/auth/AuthContext'

vi.mock('../api/client', () => ({
  analyticsApi: {
    get: vi.fn(),
  },
  managementApi: { get: vi.fn(), post: vi.fn() },
  gatewayApi: { get: vi.fn() },
}))

vi.mock('../features/auth/AuthContext', () => ({
  useAuth: vi.fn(),
}))

describe('RequestDetailsPage', () => {
  beforeEach(() => {
    vi.mocked(analyticsApi.get).mockReset()
    vi.mocked(useAuth).mockReturnValue({
      user: { username: 't', role: 'TENANT_ADMIN', organizationId: 7 },
      token: 'x',
      isAuthenticated: true,
      login: vi.fn(),
      logout: vi.fn(),
    } as never)
  })

  function renderPage(eventId?: string) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: 0 } } })
    const initialPath = eventId ? `/analytics/requests/${eventId}` : '/analytics/requests'
    return render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route path="/analytics/requests/:eventId" element={<RequestDetailsPage />} />
            <Route path="/analytics/requests" element={<RequestDetailsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
  }

  test('displays event details on success', async () => {
    vi.mocked(analyticsApi.get).mockResolvedValue({
      data: {
        eventId: 'e1',
        occurredAt: '2026-01-01T00:00:00Z',
        correlationId: 'c1',
        organizationId: 7,
        routeId: 'r1',
        routeName: 'Route One',
        configurationVersion: 1,
        requestMethod: 'GET',
        routePath: '/api/one',
        responseStatus: 200,
        outcome: 'SUCCESS',
        rateLimited: false,
        durationMs: 12,
        rateLimitLimit: '100',
        rateLimitRemaining: '99',
      } as never,
    } as never)
    renderPage('e1')
    await waitFor(() => expect(screen.getByText('Event details')).toBeInTheDocument())
    expect(screen.getByText('e1')).toBeInTheDocument()
    expect(screen.getByText('GET')).toBeInTheDocument()
    expect(screen.getByText('/api/one')).toBeInTheDocument()
    expect(screen.getByText('200')).toBeInTheDocument()
  })

  test('404 event not found', async () => {
    vi.mocked(analyticsApi.get).mockRejectedValue({ response: { status: 404, data: { message: 'Not found' } } })
    renderPage('e1')
    await waitFor(() => expect(screen.getAllByText('Event not found.').length).toBeGreaterThan(0))
  })

  test('403 forbidden', async () => {
    vi.mocked(analyticsApi.get).mockRejectedValue({ response: { status: 403, data: { message: 'Forbidden' } } })
    renderPage('e1')
    await waitFor(() => expect(screen.getAllByText('You do not have permission to view this event.').length).toBeGreaterThan(0))
  })

  test('401 unauthorized', async () => {
    vi.mocked(analyticsApi.get).mockRejectedValue({ response: { status: 401, data: { message: 'Unauthorized' } } })
    renderPage('e1')
    await waitFor(() => expect(screen.getAllByText('Sign in required to view this event.').length).toBeGreaterThan(0))
  })

  test('400 organization context required', async () => {
    vi.mocked(analyticsApi.get).mockRejectedValue({ response: { status: 400, data: { message: 'Organization context is required' } } })
    renderPage('e1')
    await waitFor(() => expect(screen.getAllByText('Organization context is required to view this event.').length).toBeGreaterThan(0))
  })

  test('no event selected shows empty state', () => {
    renderPage()
    expect(screen.getByText('No event selected')).toBeInTheDocument()
    expect(screen.getByText('Select an event from the usage explorer.')).toBeInTheDocument()
  })
})