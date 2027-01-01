import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, test, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { RouteDetailsPage } from '../pages/routes/RouteDetailsPage'
import { routesApi } from '../api/routes.api'
import { analyticsApi } from '../api/client'
import { useAuth } from '../features/auth/AuthContext'

vi.mock('../api/routes.api', () => ({
  routesApi: {
    get: vi.fn(),
    versions: vi.fn(),
    listApiKeys: vi.fn(),
    createApiKey: vi.fn(),
    revokeApiKey: vi.fn(),
  },
}))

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

const sampleRoute = {
  id: 42,
  organizationId: 7,
  routeId: 'route-abc',
  name: 'My Route',
  pathPattern: '/api/my',
  targetBaseUrl: 'http://svc',
  targetPathPrefix: '/my',
  requestsPerMinute: 5,
  responseTimeoutMs: 2000,
  idempotencyEnabled: true,
  active: true,
  configurationVersion: 3,
  allowedMethods: ['GET'],
  headerRules: [{ id: 1, direction: 'REQUEST', action: 'ADD', headerName: 'X-Test', headerValue: 'v' }],
  createdAt: '2026-01-01T00:00:00',
  updatedAt: '2026-01-02T00:00:00',
}

const sampleVersions = [
  { id: 1, routeId: 'route-abc', versionNumber: 1, changeType: 'CREATE', configurationSnapshot: '{}', createdAt: '2026-01-01T00:00:00' },
]

const sampleTraffic = [
  { routeId: 'route-abc', totalRequests: 12, averageLatencyMs: 45.6 },
  { routeId: 'other-route', totalRequests: 3, averageLatencyMs: 10 },
]

describe('RouteDetailsPage', () => {
  beforeEach(() => {
    vi.mocked(routesApi.get).mockReset()
    vi.mocked(routesApi.versions).mockReset()
    vi.mocked(routesApi.listApiKeys).mockReset()
    vi.mocked(routesApi.createApiKey).mockReset()
    vi.mocked(routesApi.revokeApiKey).mockReset()
    vi.mocked(analyticsApi.get).mockReset()
    vi.mocked(useAuth).mockReturnValue({ user: { username: 't', role: 'TENANT_ADMIN', organizationId: 7 }, token: 'x', isAuthenticated: true, login: vi.fn(), logout: vi.fn() } as never)
  })

  function renderPage(id = '42') {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: 0 } } })
    return render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[`/routes/${id}`]}>
          <Routes>
            <Route path="/routes/:id" element={<RouteDetailsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
  }

  test('retrieves route and displays configuration', async () => {
    vi.mocked(routesApi.get).mockResolvedValue(sampleRoute as never)
    vi.mocked(routesApi.versions).mockResolvedValue(sampleVersions as never)
    renderPage()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'My Route' })).toBeInTheDocument(), { timeout: 5000 })
    expect(screen.getByText('route-abc')).toBeInTheDocument()
    expect(screen.getAllByText('/api/my').length).toBeGreaterThan(0)
    expect(screen.getByText('http://svc/my')).toBeInTheDocument()
  })

  test('preserves actual route ID', async () => {
    vi.mocked(routesApi.get).mockResolvedValue(sampleRoute as never)
    vi.mocked(routesApi.versions).mockResolvedValue([] as never)
    renderPage()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'My Route' })).toBeInTheDocument(), { timeout: 5000 })
    expect(vi.mocked(routesApi.get)).toHaveBeenCalledWith(42)
  })

  test('route-version history', async () => {
    vi.mocked(routesApi.get).mockResolvedValue(sampleRoute as never)
    vi.mocked(routesApi.versions).mockResolvedValue(sampleVersions as never)
    renderPage()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'My Route' })).toBeInTheDocument(), { timeout: 5000 })
    fireEvent.click(screen.getByRole('tab', { name: /Change history/i }))
    await waitFor(() => expect(screen.getByText(/v1/)).toBeInTheDocument())
  })

  test('traffic tab available for tenant admin', async () => {
    vi.mocked(routesApi.get).mockResolvedValue(sampleRoute as never)
    vi.mocked(routesApi.versions).mockResolvedValue([] as never)
    vi.mocked(analyticsApi.get).mockResolvedValue({ data: sampleTraffic } as never)
    renderPage()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'My Route' })).toBeInTheDocument(), { timeout: 5000 })
    fireEvent.click(screen.getByRole('tab', { name: /Traffic/i }))
    await waitFor(() => expect(screen.getByText(/Total requests: 12/)).toBeInTheDocument())
  })

  test('traffic tab unavailable for platform admin', async () => {
    vi.mocked(useAuth).mockReturnValue({ user: { username: 'p', role: 'PLATFORM_ADMIN', organizationId: null }, token: 'x', isAuthenticated: true, login: vi.fn(), logout: vi.fn() } as never)
    vi.mocked(routesApi.get).mockResolvedValue(sampleRoute as never)
    vi.mocked(routesApi.versions).mockResolvedValue([] as never)
    renderPage()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'My Route' })).toBeInTheDocument(), { timeout: 5000 })
    fireEvent.click(screen.getByRole('tab', { name: /Traffic/i }))
    await waitFor(() => expect(screen.getByText('Traffic unavailable')).toBeInTheDocument())
    expect(vi.mocked(analyticsApi.get)).not.toHaveBeenCalled()
  })

  test('missing route state', async () => {
    vi.mocked(routesApi.get).mockRejectedValue({ response: { status: 404, data: { message: 'not found' } } })
    renderPage()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Route not found.' })).toBeInTheDocument())
  })

  test('shows api key management when required', async () => {
    vi.mocked(routesApi.get).mockResolvedValue({ ...sampleRoute, apiKeyRequired: true } as never)
    vi.mocked(routesApi.versions).mockResolvedValue([] as never)
    vi.mocked(routesApi.listApiKeys).mockResolvedValue([
      { id: 1, name: 'partner', routeId: 'route-abc', keyPrefix: 'gk_abcd', createdAt: '2026-01-01T00:00:00', revokedAt: null },
    ] as never)
    renderPage()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'My Route' })).toBeInTheDocument(), { timeout: 5000 })
    expect(screen.getByText('API key required')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('partner')).toBeInTheDocument())
  })

  test('forbidden state', async () => {
    vi.mocked(routesApi.get).mockRejectedValue({ response: { status: 403, data: { message: 'forbidden' } } })
    renderPage()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'You do not have permission to view this route.' })).toBeInTheDocument())
  })
})