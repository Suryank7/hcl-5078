import { render, screen, waitFor } from '@testing-library/react'
import { describe, test, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { AnalyticsOverviewPage } from '../pages/analytics/AnalyticsOverviewPage'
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

describe('AnalyticsOverviewPage', () => {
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
          <AnalyticsOverviewPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
  }

  test('tenant: fetches summary and displays metrics', async () => {
    vi.mocked(analyticsApi.get).mockImplementation(async (url: string) => {
      if (url === '/api/analytics/summary') {
        return { data: { totalRequests: 100, successRequests: 90, failedRequests: 10, clientErrorRequests: 5, serverErrorRequests: 5, rateLimitedRequests: 2, averageLatencyMs: 42.5, successRate: 90, errorRate: 10 } } as never
      }
      if (url === '/api/analytics/timeseries') {
        return { data: [] } as never
      }
      if (url === '/api/analytics/routes') {
        return { data: [] } as never
      }
      if (url === '/api/analytics/status-codes') {
        return { data: [] } as never
      }
      return { data: [] } as never
    })
    renderPage()
    await waitFor(() => expect(screen.getByText('100')).toBeInTheDocument())
    expect(screen.getByText('Tenant summary')).toBeInTheDocument()
  })

  test('tenant: shows time-series chart when data present', async () => {
    vi.mocked(analyticsApi.get).mockImplementation(async (url: string) => {
      if (url === '/api/analytics/summary') {
        return { data: { totalRequests: 10, successRequests: 9, failedRequests: 1, clientErrorRequests: 0, serverErrorRequests: 1, rateLimitedRequests: 0, averageLatencyMs: 12, successRate: 90, errorRate: 10 } } as never
      }
      if (url === '/api/analytics/timeseries') {
        return { data: [{ bucket: '2026-01-01T00:00:00Z', count: 5 }] } as never
      }
      if (url === '/api/analytics/routes') return { data: [] } as never
      if (url === '/api/analytics/status-codes') return { data: [] } as never
      return { data: [] } as never
    })
    renderPage()
    await waitFor(() => expect(screen.getByText(/Time series:/)).toBeInTheDocument())
  })

  test('tenant: empty state for no analytics data', async () => {
    vi.mocked(analyticsApi.get).mockImplementation(async (url: string) => {
      if (url === '/api/analytics/summary') {
        return { data: { totalRequests: 0, successRequests: 0, failedRequests: 0, clientErrorRequests: 0, serverErrorRequests: 0, rateLimitedRequests: 0, averageLatencyMs: 0, successRate: 0, errorRate: 0 } } as never
      }
      if (url === '/api/analytics/timeseries') {
        return { data: [] } as never
      }
      if (url === '/api/analytics/routes') return { data: [] } as never
      if (url === '/api/analytics/status-codes') return { data: [] } as never
      return { data: [] } as never
    })
    renderPage()
    await waitFor(() => expect(screen.getAllByText('Analytics data is not available yet.').length).toBeGreaterThan(0))
  })

  test('tenant: error state', async () => {
    vi.mocked(analyticsApi.get).mockRejectedValue({ response: { status: 500, data: { message: 'Server error' } } })
    renderPage()
    await waitFor(() => expect(screen.getAllByText('Failed to load analytics.').length).toBeGreaterThan(0))
  })

  test('platform: uses platform endpoint and aggregates', async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { username: 'p', role: 'PLATFORM_ADMIN', organizationId: null },
      token: 'x',
      isAuthenticated: true,
      login: vi.fn(),
      logout: vi.fn(),
    } as never)
    vi.mocked(analyticsApi.get).mockImplementation(async (url: string) => {
      if (url === '/api/platform/analytics/organizations') {
        return { data: [{ organizationId: 1, totalRequests: 50, successRequests: 40, clientErrorRequests: 5, serverErrorRequests: 5, rateLimitedRequests: 1, averageLatencyMs: 30 }] } as never
      }
      return { data: [] } as never
    })
    renderPage()
    await waitFor(() => expect(screen.getByText('50')).toBeInTheDocument())
    expect(screen.getByText('Platform summary (aggregated from organization analytics)')).toBeInTheDocument()
    // tenant endpoint not called
    expect(vi.mocked(analyticsApi.get)).not.toHaveBeenCalledWith('/api/analytics/summary')
  })

  test('platform: no analytics api tenant calls', async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { username: 'p', role: 'PLATFORM_ADMIN', organizationId: null },
      token: 'x',
      isAuthenticated: true,
      login: vi.fn(),
      logout: vi.fn(),
    } as never)
    vi.mocked(analyticsApi.get).mockImplementation(async (url: string) => {
      if (url === '/api/platform/analytics/organizations') {
        return { data: [] } as never
      }
      return { data: [] } as never
    })
    renderPage()
    await waitFor(() => expect(screen.getByText('Platform summary (aggregated from organization analytics)')).toBeInTheDocument())
    const calls = vi.mocked(analyticsApi.get).mock.calls.map((c) => c[0])
    expect(calls).not.toContain('/api/analytics/summary')
    expect(calls).not.toContain('/api/analytics/routes')
  })

  test('platform: 403 handling', async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { username: 'p', role: 'PLATFORM_ADMIN', organizationId: null },
      token: 'x',
      isAuthenticated: true,
      login: vi.fn(),
      logout: vi.fn(),
    } as never)
    vi.mocked(analyticsApi.get).mockRejectedValue({ response: { status: 403, data: { message: 'Forbidden' } } })
    renderPage()
    await waitFor(() => expect(screen.getAllByText('Failed to load platform analytics.').length).toBeGreaterThan(0))
  })
})