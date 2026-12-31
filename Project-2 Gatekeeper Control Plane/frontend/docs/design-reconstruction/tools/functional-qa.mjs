import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const BASE = process.env.BASE_URL || 'http://localhost:5173'
const OUT = path.resolve('docs/design-reconstruction/tools')
const now = Date.now()

const routeBase = {
  organizationId: 7,
  targetPathPrefix: '/resources',
  requestsPerMinute: 120,
  responseTimeoutMs: 5000,
  idempotencyEnabled: false,
  headerRules: [],
  createdAt: '2026-11-02T09:15:00Z',
  updatedAt: '2026-12-18T14:22:00Z',
}

let routes = [
  {
    ...routeBase,
    id: 1,
    routeId: 'orders-route',
    name: 'Order lookup',
    pathPattern: '/v1/orders',
    targetBaseUrl: 'http://orders-service:8083',
    allowedMethods: ['GET', 'POST'],
    active: true,
    configurationVersion: 3,
  },
  {
    ...routeBase,
    id: 2,
    routeId: 'billing-route',
    name: 'Billing events',
    pathPattern: '/v1/billing/events',
    targetBaseUrl: 'http://billing-service:8084',
    allowedMethods: ['POST'],
    active: false,
    configurationVersion: 1,
  },
]

const events = Array.from({ length: 5 }, (_, i) => ({
  eventId: `evt-qa-${i + 1}`,
  schemaVersion: 1,
  occurredAt: new Date(now - (i + 1) * 60000).toISOString(),
  correlationId: `corr-qa-${i + 1}`,
  organizationId: 7,
  routeId: i % 2 === 0 ? 'orders-route' : 'billing-route',
  routeName: i % 2 === 0 ? 'Order lookup' : 'Billing events',
  configurationVersion: 3,
  requestMethod: i % 2 === 0 ? 'GET' : 'POST',
  routePath: i % 2 === 0 ? '/v1/orders' : '/v1/billing/events',
  responseStatus: i === 2 ? 503 : 200,
  outcome: i === 2 ? 'UPSTREAM_ERROR' : 'SUCCESS',
  rateLimited: false,
  durationMs: 80 + i * 10,
  rateLimitLimit: 120,
  rateLimitRemaining: 110 - i,
}))

const summary = {
  totalRequests: 12840,
  successRequests: 12532,
  failedRequests: 308,
  clientErrorRequests: 214,
  serverErrorRequests: 94,
  rateLimitedRequests: 18,
  averageLatencyMs: 118,
  successRate: 97.6,
  errorRate: 2.4,
}

const timeseries = Array.from({ length: 8 }, (_, i) => ({
  bucket: new Date(now - (7 - i) * 3600000).toISOString().slice(0, 13) + ':00:00Z',
  count: 100 + i * 17,
}))

const requestLog = []
const failures = []
const results = []

function json(route, body, status = 200) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
}

async function step(name, fn) {
  try {
    await fn()
    results.push({ name, status: 'passed' })
    console.log('PASS', name)
  } catch (error) {
    failures.push({ name, error: error?.message ?? String(error) })
    results.push({ name, status: 'failed', error: error?.message ?? String(error) })
    console.log('FAIL', name, error?.message ?? error)
    throw error
  }
}

async function installMocks(page) {
  await page.route('**/backend/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const p = url.pathname
    const method = req.method()
    requestLog.push({ method, path: p + url.search, at: Date.now() })

    if (method === 'POST' && p.endsWith('/api/auth/login')) {
      return json(route, {
        token: 'mock-jwt',
        tokenType: 'Bearer',
        expiresInSeconds: 3600,
        role: 'TENANT_ADMIN',
        organizationId: 7,
      })
    }

    if (p === '/backend/management/api/tenant/routes' && method === 'GET') return json(route, routes)
    if (p === '/backend/management/api/tenant/routes' && method === 'POST') {
      const body = req.postDataJSON()
      const created = {
        ...routeBase,
        ...body,
        id: 99,
        configurationVersion: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      routes.push(created)
      return json(route, created, 201)
    }
    if (p.match(/\/backend\/management\/api\/tenant\/routes\/\d+$/)) {
      const id = Number(p.split('/').pop())
      const existing = routes.find((r) => r.id === id)
      if (!existing) return json(route, { status: 404, message: 'Route not found' }, 404)
      if (method === 'GET') return json(route, existing)
      if (method === 'PUT') {
        const body = req.postDataJSON()
        Object.assign(existing, body, { configurationVersion: existing.configurationVersion + 1 })
        return json(route, existing)
      }
      if (method === 'DELETE') {
        routes = routes.filter((r) => r.id !== id)
        return route.fulfill({ status: 204, body: '' })
      }
    }
    if (p.match(/\/backend\/management\/api\/tenant\/routes\/\d+\/status$/) && method === 'PATCH') {
      const id = Number(p.split('/')[6])
      const existing = routes.find((r) => r.id === id)
      const body = req.postDataJSON()
      existing.active = Boolean(body.active)
      return json(route, existing)
    }
    if (p.includes('/backend/management/api/tenant/route-versions/')) {
      return json(route, [
        { id: 1, routeId: 'orders-route', versionNumber: 3, changeType: 'UPDATED', configurationSnapshot: '{}', createdAt: new Date(now - 3600000).toISOString() },
        { id: 2, routeId: 'orders-route', versionNumber: 1, changeType: 'CREATED', configurationSnapshot: '{}', createdAt: new Date(now - 86400000).toISOString() },
      ])
    }

    if (p.startsWith('/backend/analytics/api/analytics/summary')) return json(route, summary)
    if (p.startsWith('/backend/analytics/api/analytics/timeseries')) return json(route, timeseries)
    if (p.startsWith('/backend/analytics/api/analytics/routes')) {
      return json(route, [
        { routeId: 'orders-route', totalRequests: 7820, averageLatencyMs: 96 },
        { routeId: 'qa-route', totalRequests: 7820, averageLatencyMs: 96 },
      ])
    }
    if (p.startsWith('/backend/analytics/api/analytics/status-codes')) {
      return json(route, [
        { statusCode: 200, count: 9620 },
        { statusCode: 401, count: 171 },
        { statusCode: 503, count: 94 },
      ])
    }
    if (p.startsWith('/backend/analytics/api/analytics/requests/')) {
      const id = decodeURIComponent(p.split('/').pop())
      if (id === 'missing-event') return json(route, { status: 404, message: 'Event not found.' }, 404)
      const ev = events.find((e) => e.eventId === id) || events[0]
      return json(route, ev)
    }
    if (p.startsWith('/backend/analytics/api/analytics/requests')) {
      const pageNum = Number(url.searchParams.get('page') || 0)
      const routeId = url.searchParams.get('routeId')
      const outcome = url.searchParams.get('outcome')
      const methodFilter = url.searchParams.get('method')
      let filtered = events
      if (methodFilter) filtered = filtered.filter((e) => e.requestMethod === methodFilter)
      if (outcome) filtered = filtered.filter((e) => e.outcome === outcome)
      if (routeId && !filtered.some((e) => e.routeId.includes(routeId))) filtered = []
      if (routeId === 'orders-route') filtered = filtered.filter((e) => e.routeId.includes(routeId))
      const content = filtered.slice(0, 5)
      return json(route, {
        content,
        totalElements: 25,
        totalPages: filtered.length ? 2 : 0,
        size: 5,
        number: pageNum,
        first: pageNum === 0,
        last: pageNum >= 1,
        empty: content.length === 0,
      })
    }

    if (p === '/backend/management/health') {
      return json(route, { serviceName: 'API Management', appStatus: 'UP', dbStatus: 'UP', timestamp: new Date().toISOString() })
    }
    if (p === '/backend/gateway/health') {
      return json(route, { serviceName: 'Smart Gateway', appStatus: 'UP', timestamp: new Date().toISOString() })
    }
    if (p === '/backend/analytics/health') {
      return json(route, { serviceName: 'Analytics', appStatus: 'UP', timestamp: new Date().toISOString() })
    }

    return json(route, { status: 404, message: 'Unmocked ' + p }, 404)
  })
}

const browser = await chromium.launch({
  executablePath: fs.existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
    ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
    : undefined,
  headless: true,
})
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
const page = await context.newPage()
await installMocks(page)

let createdId = null

try {
  await step('Unauthenticated protected route redirects to sign-in', async () => {
    await page.goto(BASE + '/routes')
    await page.waitForURL('**/sign-in')
    await page.getByRole('heading', { name: /Welcome back/i }).waitFor()
  })

  await step('Tenant login through in-memory auth contract', async () => {
    await page.getByLabel('Username').fill('tenant-admin')
    await page.getByLabel('Password').fill('secret-pass')
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.waitForURL(BASE + '/')
    await page.getByRole('heading', { name: 'Overview' }).waitFor()
    assert.equal(await page.locator('.topbar__username').innerText(), 'tenant-admin')
    assert.match(await page.locator('.topbar__role').innerText(), /TENANT_ADMIN/)
    const kpi = await page.locator('.metric-card__value').nth(1).innerText()
    assert.match(kpi, /12\.8K/)
  })

  await step('Sidebar navigation and route registry filters', async () => {
    await page.getByRole('link', { name: 'API Routes' }).click()
    await page.waitForURL('**/routes')
    await page.getByRole('heading', { name: 'API Routes' }).waitFor()
    await page.locator('tbody tr').first().waitFor()
    assert.equal(await page.locator('tbody tr').count(), 2)
    await page.locator('.filter-strip input').first().fill('Billing')
    await page.waitForTimeout(250)
    assert.equal(await page.locator('tbody tr').count(), 1)
    await page.getByRole('button', { name: 'Clear filters' }).click()
    assert.equal(await page.locator('tbody tr').count(), 2)
    await page.locator('.filter-strip select').first().selectOption('GET')
    assert.equal(await page.locator('tbody tr').count(), 1)
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await page.locator('.filter-strip select').nth(1).selectOption('inactive')
    assert.equal(await page.locator('tbody tr').count(), 1)
    await page.getByRole('button', { name: 'Clear filters' }).click()
    assert.equal(await page.locator('tbody tr').count(), 2)
  })

  await step('Create route and persist via management API', async () => {
    await page.getByRole('button', { name: 'New route' }).click()
    await page.waitForURL('**/routes/new')
    await page.getByLabel('Route ID').fill('qa-route')
    await page.getByLabel('Route display name').fill('QA route')
    await page.getByLabel('Public path').fill('/v1/qa')
    await page.getByLabel('Upstream target').fill('http://qa-service:8090')
    await page.getByLabel('Target path prefix').fill('/qa')
    await page.getByRole('button', { name: 'Save' }).click()
    await page.waitForURL(/\/routes\/99$/)
    await page.getByRole('heading', { name: 'QA route' }).waitFor()
    createdId = 99
    assert.ok(requestLog.some((r) => r.method === 'POST' && r.path.endsWith('/api/tenant/routes')))
  })

  await step('Edit route and inspect detail tabs', async () => {
    await page.getByRole('button', { name: 'Edit' }).click()
    await page.waitForURL('**/routes/99/edit')
    await page.getByLabel('Route ID').waitFor()
    await page.waitForTimeout(150)
    assert.equal(await page.getByLabel('Route ID').evaluate((el) => el.disabled), true)
    await page.getByLabel('Route display name').fill('QA route updated')
    await page.getByRole('button', { name: 'Save' }).click()
    await page.waitForURL(/\/routes\/99$/)
    await page.getByRole('heading', { name: 'QA route updated' }).waitFor()
    assert.ok(requestLog.some((r) => r.method === 'PUT' && r.path.includes('/api/tenant/routes/99')))

    await page.getByRole('tab', { name: 'Traffic' }).click()
    await page.getByText('Total requests: 7820').waitFor()
    await page.getByRole('tab', { name: 'Change history' }).click()
    await page.getByText(/UPDATED/i).first().waitFor()
    await page.getByRole('tab', { name: 'Configuration' }).click()
    await page.getByText('/v1/qa').waitFor()
  })

  await step('Analytics filters update tenant queries', async () => {
    await page.getByRole('link', { name: 'Analytics' }).click()
    await page.waitForURL('**/analytics')
    await page.getByText('Tenant summary').waitFor()
    assert.ok(await page.getByText('Route breakdown').isVisible())
    assert.ok(await page.getByText('Status codes').isVisible())
    const before = requestLog.filter((r) => r.path.includes('/api/analytics/summary')).length
    await page.locator('.analytics-filters .time-range-menu__trigger').click()
    await page.getByRole('option', { name: 'Last 7 days' }).click()
    await page.waitForTimeout(500)
    assert.ok(requestLog.filter((r) => r.path.includes('/api/analytics/summary')).length > before)
    await page.locator('.analytics-filters select').selectOption('day')
    await page.waitForTimeout(500)
    assert.ok(requestLog.some((r) => r.path.includes('/api/analytics/timeseries') && r.path.includes('interval=day')))
    await page.getByRole('link', { name: 'Usage explorer' }).click()
  })

  await step('Usage explorer filters, pair of pages, row navigation and request details', async () => {
    await page.waitForURL('**/analytics/requests')
    await page.getByRole('heading', { name: 'Usage explorer' }).waitFor()
    await page.locator('.usage-table-card tbody tr').first().waitFor()
    assert.equal(await page.locator('.usage-table-card tbody tr').count(), 5)
    await page.getByLabel('Route ID').fill('orders-route')
    await page.waitForTimeout(350)
    const routeRows = await page.locator('.usage-table-card tbody tr').count()
    assert.ok(routeRows > 0)
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await page.getByLabel('Method').selectOption('POST')
    await page.waitForTimeout(350)
    const methodRows = await page.locator('.usage-table-card tbody tr').count()
    assert.ok(methodRows > 0)
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await page.waitForTimeout(350)

    await page.getByRole('button', { name: 'Next' }).click()
    await page.waitForTimeout(350)
    await page.getByText('Page 2 of 2').waitFor()
    assert.ok(requestLog.some((r) => r.path.includes('/api/analytics/requests') && r.path.includes('page=1')))
    await page.getByRole('button', { name: 'Previous' }).click()
    await page.waitForTimeout(300)
    await page.getByText('Page 1 of 2').waitFor()

    await page.locator('.usage-table-card tbody tr').first().click()
    await page.waitForURL(/\/analytics\/requests\/evt-qa-/)
    await page.getByText('Request summary').waitFor()
    await page.getByText('Diagnostic context').waitFor()
    await page.getByText('GET').first().waitFor()
    await page.getByText('/v1/orders').first().waitFor()
    await page.getByText('corr-qa-1').waitFor()
  })

  await step('Usage explorer empty state', async () => {
    await page.locator('.sidebar a[href="/analytics"]').click()
    await page.waitForURL('**/analytics')
    await page.getByRole('link', { name: 'Usage explorer' }).click()
    await page.waitForURL('**/analytics/requests')
    await page.getByLabel('Route ID').fill('no-such-route')
    await page.getByText('No usage data').waitFor()
  })

  await step('Request details 404 error state', async () => {
    await page.evaluate(() => {
      window.history.pushState({}, '', '/analytics/requests/missing-event')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    await page.getByText('Event not found.').waitFor()
  })

  await step('Services health refresh and details', async () => {
    await page.getByRole('link', { name: 'Services' }).click()
    await page.waitForURL('**/services')
    await page.getByRole('heading', { name: 'Services' }).waitFor()
    assert.equal(await page.locator('.service-card').count(), 3)
    assert.equal(await page.locator('.service-card__body .pill-success').count(), 3)
    await page.getByText('Database').first().waitFor()
    const before = requestLog.filter((r) => r.path.endsWith('/health')).length
    await page.getByRole('button', { name: 'Refresh Smart Gateway health' }).click()
    await page.waitForTimeout(400)
    assert.ok(requestLog.filter((r) => r.path.endsWith('/health')).length > before)
    const beforeAll = requestLog.filter((r) => r.path.endsWith('/health')).length
    await page.getByRole('button', { name: 'Refresh all' }).click()
    await page.waitForTimeout(500)
    assert.ok(requestLog.filter((r) => r.path.endsWith('/health')).length >= beforeAll + 3)
  })

  await step('Mobile drawer navigation works', async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('button', { name: 'Open navigation menu' }).click()
    await page.locator('#primary-sidebar.open').waitFor()
    await page.getByRole('link', { name: 'Overview' }).click()
    await page.waitForURL(BASE + '/')
    await page.locator('#primary-sidebar.open').waitFor({ state: 'detached' }).catch(() => {})
    assert.equal(await page.locator('#primary-sidebar.open').count(), 0)
    await page.setViewportSize({ width: 1440, height: 1000 })
  })

  await step('Logout clears session and protects routes', async () => {
    await page.getByRole('button', { name: 'Sign out' }).click()
    await page.waitForURL('**/sign-in')
    await page.goto(BASE + '/routes')
    await page.waitForURL('**/sign-in')
  })
} catch {
  // failure already recorded
}

await browser.close()

const report = {
  executedAt: new Date().toISOString(),
  baseUrl: BASE,
  total: results.length,
  passed: results.filter((r) => r.status === 'passed').length,
  failed: failures.length,
  results,
  failures,
  requestCount: requestLog.length,
}
fs.writeFileSync(path.join(OUT, 'functional-qa-results.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify({ passed: report.passed, failed: report.failed, total: report.total }))
process.exit(failures.length ? 1 : 0)
