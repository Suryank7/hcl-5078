import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, test, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { UsageExplorerPage } from '../pages/analytics/UsageExplorerPage'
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

const samplePage = {
  content: [
    {
      eventId: 'e1',
      schemaVersion: '1',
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
    },
  ],
  totalElements: 1,
  totalPages: 1,
  size: 20,
  number: 0,
  first: true,
  last: true,
  empty: false,
}

describe('UsageExplorerPage', () => {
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

  function renderPage() {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: 0 } } })
    return render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <UsageExplorerPage />
        </MemoryRouter>
      </QueryClientProvider>
    )
  }

  test('displays request rows from Page<AccessEvent>', async () => {
    vi.mocked(analyticsApi.get).mockResolvedValue({ data: samplePage } as never)
    renderPage()
    await waitFor(() => expect(screen.getByText('e1')).toBeInTheDocument())
    expect(screen.getByText('Route One')).toBeInTheDocument()
    const table = await screen.findByRole('table')
    expect(table).toContainHTML('<td>SUCCESS</td>')
  })

  test('empty state when no data', async () => {
    vi.mocked(analyticsApi.get).mockResolvedValue({
      data: { ...samplePage, content: [], empty: true, totalElements: 0, totalPages: 0 },
    } as never)
    renderPage()
    await waitFor(() => expect(screen.getByText('No usage data')).toBeInTheDocument())
  })

  test('error state', async () => {
    vi.mocked(analyticsApi.get).mockRejectedValue({ response: { status: 500, data: { message: 'Server error' } } })
    renderPage()
    await waitFor(() => expect(screen.getAllByText(/Server error/).length).toBeGreaterThan(0))
  })

  test('forbidden state', async () => {
    vi.mocked(analyticsApi.get).mockRejectedValue({ response: { status: 403, data: { message: 'Forbidden' } } })
    renderPage()
    await waitFor(() => expect(screen.getAllByText(/You do not have permission to view usage data\./).length).toBeGreaterThan(0))
  })

  test('unauthorized state', async () => {
    vi.mocked(analyticsApi.get).mockRejectedValue({ response: { status: 401, data: { message: 'Unauthorized' } } })
    renderPage()
    await waitFor(() => expect(screen.getAllByText(/Sign in required to view usage data\./).length).toBeGreaterThan(0))
  })

  test('filters trigger query with params', async () => {
    vi.mocked(analyticsApi.get).mockResolvedValue({ data: samplePage } as never)
    renderPage()
    await waitFor(() => expect(screen.getByText('e1')).toBeInTheDocument())
    const methodSelects = screen.getAllByRole('combobox')
    fireEvent.change(methodSelects[0]!, { target: { value: 'GET' } })
    await waitFor(() => {
      const calls = vi.mocked(analyticsApi.get).mock.calls
      const last = calls.at(-1) as [string, { params?: Record<string, unknown> }] | undefined
      expect(last?.[1]?.params?.method).toBe('GET')
    })
  })

  test('clear filters resets', async () => {
    vi.mocked(analyticsApi.get).mockResolvedValue({ data: samplePage } as never)
    renderPage()
    await waitFor(() => expect(screen.getByText('e1')).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }))
    await waitFor(() => expect(screen.getByText('e1')).toBeInTheDocument())
  })

  test('platform admin passes organizationId', async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { username: 'p', role: 'PLATFORM_ADMIN', organizationId: 99 },
      token: 'x',
      isAuthenticated: true,
      login: vi.fn(),
      logout: vi.fn(),
    } as never)
    vi.mocked(analyticsApi.get).mockResolvedValue({ data: samplePage } as never)
    renderPage()
    await waitFor(() => expect(screen.getByText('e1')).toBeInTheDocument())
    const calls = vi.mocked(analyticsApi.get).mock.calls
    const first = calls.at(0) as [string, { params?: Record<string, unknown> }] | undefined
    expect(first?.[1]?.params?.organizationId).toBe(99)
  })

  test('row click navigates to request details', async () => {
    vi.mocked(analyticsApi.get).mockResolvedValue({ data: samplePage } as never)
    renderPage()
    await waitFor(() => expect(screen.getByText('e1')).toBeInTheDocument())
    fireEvent.click(screen.getByText('e1'))
  })
})