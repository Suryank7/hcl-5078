import { test, expect, type Page, type APIRequestContext } from '@playwright/test'

const TENANT_USER = process.env.E2E_TENANT_USER || 'e2e-admin'
const TENANT_PASSWORD = process.env.E2E_TENANT_PASSWORD || ''
const PLATFORM_USER = process.env.E2E_PLATFORM_USER || 'platform-admin'
const PLATFORM_PASSWORD = process.env.E2E_PLATFORM_PASSWORD || ''
const ORG_SLUG = process.env.E2E_ORG_SLUG || 'e2e-org'
const ROUTE_ID = process.env.E2E_ROUTE_ID || 'e2e-route'
const ROUTE_NAME = 'E2E Route'
const ROUTE_NAME_UPDATED = 'E2E Route Updated'

function field(page: Page, label: string) {
  return page.locator('.form-field').filter({ has: page.locator('label', { hasText: label }) })
}

async function signIn(page: Page, username: string, password: string) {
  await page.goto('/sign-in')
  await page.locator('input[name="username"]').fill(username)
  await page.locator('input[name="password"]').fill(password)
  await page.getByRole('button', { name: 'Continue' }).click()
}

async function fillRouteForm(page: Page, values: { routeId: string; name: string; pathPattern: string }) {
  await page.locator('input[name="routeId"]').fill(values.routeId)
  await page.locator('input[name="name"]').fill(values.name)
  await page.locator('input[name="pathPattern"]').fill(values.pathPattern)
  await page.locator('input[name="targetBaseUrl"]').fill('http://api-management:8081')
  await page.locator('input[name="targetPathPrefix"]').fill('/health')
  await page.locator('input[name="requestsPerMinute"]').fill('100')
  await page.locator('input[name="responseTimeoutMs"]').fill('5000')
}

async function apiLogin(request: APIRequestContext, username: string, password: string) {
  const res = await request.post('/backend/management/api/auth/login', {
    data: { username, password },
  })
  expect(res.status()).toBe(200)
  const body = await res.json()
  return body.token as string
}

test('browser end-to-end flows against the production-like stack', async ({ page, request }) => {
  expect(TENANT_PASSWORD, 'E2E_TENANT_PASSWORD must be set by the E2E runner').not.toBe('')
  expect(PLATFORM_PASSWORD, 'E2E_PLATFORM_PASSWORD must be set by the E2E runner').not.toBe('')

  // 1. Sign-in page loads and protected access redirects.
  await page.goto('/routes')
  await expect(page).toHaveURL(/\/sign-in$/)
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await expect(page.getByText('Gatekeeper').first()).toBeVisible()

  // 2. Invalid credentials show the correct error.
  await signIn(page, TENANT_USER, 'definitely-wrong-password')
  await expect(page.locator('.alert-error')).toContainText('Invalid username or password')

  // 3. Valid tenant login and tenant role context.
  await signIn(page, TENANT_USER, TENANT_PASSWORD)
  await expect(page).toHaveURL(/\/$/)
  await expect(page.locator('.topbar__username')).toHaveText(TENANT_USER)
  await expect(page.locator('.topbar__role')).toHaveText('TENANT_ADMIN')
  await expect(page.getByText('Tenant summary')).toBeVisible()
  await expect(page.getByText('Requests processed').first()).toBeVisible()

  // 4. Route Registry initially loads real backend data (empty or existing).
  await page.locator('#primary-sidebar').getByRole('link', { name: 'API Routes' }).click()
  await expect(page).toHaveURL(/\/routes$/)
  await expect(page.getByRole('heading', { name: 'API Routes' })).toBeVisible()

  // 5. Create route through the UI.
  await page.getByRole('button', { name: 'New route' }).click()
  await expect(page).toHaveURL(/\/routes\/new$/)
  await fillRouteForm(page, {
    routeId: ROUTE_ID,
    name: ROUTE_NAME,
    pathPattern: `/${ORG_SLUG}/health`,
  })
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(/\/routes\/\d+$/)
  await expect(page.getByRole('heading', { name: ROUTE_NAME })).toBeVisible()

  // 6. Edit route through the UI.
  await page.getByRole('button', { name: 'Edit' }).click()
  await expect(page).toHaveURL(/\/routes\/\d+\/edit$/)
  await page.locator('input[name="name"]').fill(ROUTE_NAME_UPDATED)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(/\/routes\/\d+$/)
  await expect(page.getByRole('heading', { name: ROUTE_NAME_UPDATED })).toBeVisible()

  // 7. Route registry lists the real route.
  await page.locator('#primary-sidebar').getByRole('link', { name: 'API Routes' }).click()
  await expect(page.locator('table')).toContainText(ROUTE_NAME_UPDATED)
  await expect(page.locator('table')).toContainText(ROUTE_ID)

  // 8. Backend validation error is displayed in the form.
  await page.getByRole('button', { name: 'New route' }).click()
  await fillRouteForm(page, {
    routeId: ROUTE_ID,
    name: 'Duplicate route attempt',
    pathPattern: `/${ORG_SLUG}/health`,
  })
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('.alert-error')).toContainText('Route ID already exists for this organization')

  // 9. Services & Health calls real health endpoints through the reverse proxy.
  await page.locator('#primary-sidebar').getByRole('link', { name: 'Services' }).click()
  await expect(page).toHaveURL(/\/services$/)
  await expect(page.getByText('Smart Gateway', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('API Management', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Analytics', { exact: true }).first()).toBeVisible()
  await expect(page.locator('.service-card__body .pill-success')).toHaveCount(3, { timeout: 30_000 })
  await expect(page.getByText('Database').first()).toBeVisible()

  // 10. Generate real gateway telemetry through the same-origin proxy.
  await expect
    .poll(async () => {
      const res = await request.get(`/backend/gateway/${ORG_SLUG}/health`, {
        headers: { 'X-Correlation-ID': 'e2e-corr-1' },
      })
      return res.status()
    }, { timeout: 30_000 })
    .toBe(200)
  const gatewayRes = await request.get(`/backend/gateway/${ORG_SLUG}/health`, {
    headers: { 'X-Correlation-ID': 'e2e-corr-1' },
  })
  expect(gatewayRes.status()).toBe(200)
  expect(gatewayRes.headers()['x-correlation-id']).toBe('e2e-corr-1')

  const tenantToken = await apiLogin(request, TENANT_USER, TENANT_PASSWORD)
  await expect
    .poll(async () => {
      const res = await request.get(`/backend/analytics/api/analytics/requests?routeId=${ROUTE_ID}`, {
        headers: { Authorization: `Bearer ${tenantToken}` },
      })
      if (res.status() !== 200) return 0
      const body = await res.json()
      return body.totalElements as number
    }, { timeout: 30_000 })
    .toBeGreaterThan(0)

  // 11. Analytics Overview displays actual telemetry.
  await page.locator('#primary-sidebar').getByRole('link', { name: 'Analytics' }).click()
  await expect(page).toHaveURL(/\/analytics$/)
  await expect(page.getByText('Tenant summary')).toBeVisible()
  await expect(page.getByText('Route breakdown')).toBeVisible()
  await expect(page.locator('.traffic-list').first()).toContainText(ROUTE_ID)
  await expect(page.getByText('Status codes')).toBeVisible()
  const totalValue = await page.locator('.metric-card').filter({ hasText: 'Total requests' }).locator('.metric-card__value').textContent()
  expect(Number(totalValue)).toBeGreaterThan(0)

  // 12. Usage Explorer loads real events and filters.
  await page.getByRole('link', { name: /Usage explorer/i }).click()
  await expect(page).toHaveURL(/\/analytics\/requests$/)
  await expect(page.getByRole('heading', { name: 'Usage explorer' })).toBeVisible()
  await expect(page.locator('table')).toContainText(ROUTE_NAME_UPDATED)
  await field(page, 'Route ID').locator('input').fill(ROUTE_ID)
  await expect(page.locator('table')).toContainText(ROUTE_NAME_UPDATED)
  await field(page, 'Route ID').locator('input').fill('no-such-route')
  await expect(page.getByText('No usage data')).toBeVisible()
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page.locator('table')).toContainText(ROUTE_NAME_UPDATED)

  // 13. Request Details displays the selected event.
  await page.locator('table tbody tr').first().click()
  await expect(page).toHaveURL(/\/analytics\/requests\/[^/]+$/)
  await expect(page.getByText(/^Event [0-9a-f-]+$/)).toBeVisible()
  await expect(page.getByText(`/${ORG_SLUG}/health`).first()).toBeVisible()
  await expect(page.getByText('e2e-corr-1').first()).toBeVisible()

  // 14. Sign-out clears the in-memory session.
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/sign-in$/)
  const storage = await page.evaluate(() => ({
    local: window.localStorage.length,
    session: window.sessionStorage.length,
  }))
  expect(storage.local).toBe(0)
  expect(storage.session).toBe(0)
  await page.goto('/routes')
  await expect(page).toHaveURL(/\/sign-in$/)

  // 15. Platform-admin login, role-specific overview and 403 handling.
  await signIn(page, PLATFORM_USER, PLATFORM_PASSWORD)
  await expect(page).toHaveURL(/\/$/)
  await expect(page.locator('.topbar__role')).toHaveText('PLATFORM_ADMIN')
  await expect(page.getByText('Platform summary (aggregated from organization analytics)')).toBeVisible()
  await page.locator('#primary-sidebar').getByRole('link', { name: 'API Routes' }).click()
  await expect(page.locator('.alert-error')).toContainText('You do not have permission to view routes.')

  // Direct unauthenticated API call returns 401.
  const unauthorized = await request.get('/backend/management/api/tenant/routes')
  expect(unauthorized.status()).toBe(401)

  // Cart / nothing else is left open; sign out again.
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/sign-in$/)
})
