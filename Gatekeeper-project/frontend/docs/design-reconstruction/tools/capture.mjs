import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const BASE = process.env.BASE_URL || 'http://localhost:5173'
const OUT = path.resolve('docs/design-reconstruction/actual')
fs.mkdirSync(OUT, { recursive: true })

const now = Date.now()
const ROUTES = [
  {
    id: 1,
    organizationId: 7,
    routeId: 'orders-route',
    name: 'Order lookup',
    pathPattern: '/v1/orders',
    targetBaseUrl: 'http://orders-service:8083',
    targetPathPrefix: '/orders',
    requestsPerMinute: 120,
    responseTimeoutMs: 5000,
    idempotencyEnabled: true,
    active: true,
    configurationVersion: 3,
    allowedMethods: ['GET', 'POST'],
    headerRules: [{ id: 1, direction: 'REQUEST', action: 'ADD', headerName: 'X-Tenant', headerValue: 'northwind' }],
    createdAt: '2026-11-02T09:15:00Z',
    updatedAt: '2026-12-18T14:22:00Z',
  },
  {
    id: 2,
    organizationId: 7,
    routeId: 'billing-route',
    name: 'Billing events',
    pathPattern: '/v1/billing/events',
    targetBaseUrl: 'http://billing-service:8084',
    targetPathPrefix: '/events',
    requestsPerMinute: 300,
    responseTimeoutMs: 3000,
    idempotencyEnabled: false,
    active: true,
    configurationVersion: 1,
    allowedMethods: ['POST'],
    headerRules: [],
    createdAt: '2026-11-20T11:05:00Z',
    updatedAt: '2026-11-20T11:05:00Z',
  },
  {
    id: 3,
    organizationId: 7,
    routeId: 'status-route',
    name: 'Status endpoint',
    pathPattern: '/v1/status',
    targetBaseUrl: 'http://status-service:8085',
    targetPathPrefix: '/status',
    requestsPerMinute: null,
    responseTimeoutMs: 2500,
    idempotencyEnabled: false,
    active: false,
    configurationVersion: 2,
    allowedMethods: ['GET'],
    headerRules: [],
    createdAt: '2026-10-08T08:40:00Z',
    updatedAt: '2026-12-01T16:30:00Z',
  },
  {
    id: 4,
    organizationId: 7,
    routeId: 'partner-route',
    name: 'Partner data',
    pathPattern: '/partner/v2/data',
    targetBaseUrl: 'http://partner-service:8086',
    targetPathPrefix: '/data',
    requestsPerMinute: 60,
    responseTimeoutMs: 5000,
    idempotencyEnabled: false,
    active: true,
    configurationVersion: 4,
    allowedMethods: ['GET', 'POST'],
    headerRules: [],
    createdAt: '2026-09-14T10:10:00Z',
    updatedAt: '2026-12-10T12:00:00Z',
  },
  {
    id: 5,
    organizationId: 7,
    routeId: 'internal-route',
    name: 'Internal proxy',
    pathPattern: '/internal/**',
    targetBaseUrl: 'http://internal-service:8087',
    targetPathPrefix: '/',
    requestsPerMinute: 200,
    responseTimeoutMs: 4000,
    idempotencyEnabled: true,
    active: true,
    configurationVersion: 2,
    allowedMethods: ['GET', 'POST', 'PUT'],
    headerRules: [],
    createdAt: '2026-08-01T07:00:00Z',
    updatedAt: '2026-11-28T09:45:00Z',
  },
]

const EVENTS = [
  {
    eventId: 'evt-7f3a9c10',
    schemaVersion: 1,
    occurredAt: new Date(now - 4 * 60 * 1000).toISOString(),
    correlationId: 'corr-8ad1f2',
    organizationId: 7,
    routeId: 'orders-route',
    routeName: 'Order lookup',
    configurationVersion: 3,
    requestMethod: 'GET',
    routePath: '/v1/orders',
    responseStatus: 200,
    outcome: 'SUCCESS',
    rateLimited: false,
    durationMs: 84,
    rateLimitLimit: '120',
    rateLimitRemaining: '117',
  },
  {
    eventId: 'evt-5b2e8d44',
    schemaVersion: 1,
    occurredAt: new Date(now - 9 * 60 * 1000).toISOString(),
    correlationId: 'corr-a12c90',
    organizationId: 7,
    routeId: 'billing-route',
    routeName: 'Billing events',
    configurationVersion: 1,
    requestMethod: 'POST',
    routePath: '/v1/billing/events',
    responseStatus: 202,
    outcome: 'SUCCESS',
    rateLimited: false,
    durationMs: 131,
    rateLimitLimit: '300',
    rateLimitRemaining: '298',
  },
  {
    eventId: 'evt-9c1d7e02',
    schemaVersion: 1,
    occurredAt: new Date(now - 18 * 60 * 1000).toISOString(),
    correlationId: 'corr-d4e7b1',
    organizationId: 7,
    routeId: 'status-route',
    routeName: 'Status endpoint',
    configurationVersion: 2,
    requestMethod: 'GET',
    routePath: '/v1/status',
    responseStatus: 503,
    outcome: 'UPSTREAM_ERROR',
    rateLimited: false,
    durationMs: 2120,
    rateLimitLimit: null,
    rateLimitRemaining: null,
  },
  {
    eventId: 'evt-3a6f0b91',
    schemaVersion: 1,
    occurredAt: new Date(now - 32 * 60 * 1000).toISOString(),
    correlationId: 'corr-f0c3aa',
    organizationId: 7,
    routeId: 'partner-route',
    routeName: 'Partner data',
    configurationVersion: 4,
    requestMethod: 'GET',
    routePath: '/partner/v2/data',
    responseStatus: 401,
    outcome: 'SUCCESS',
    rateLimited: false,
    durationMs: 34,
    rateLimitLimit: '60',
    rateLimitRemaining: '58',
  },
  {
    eventId: 'evt-1e4c5a77',
    schemaVersion: 1,
    occurredAt: new Date(now - 58 * 60 * 1000).toISOString(),
    correlationId: 'corr-91b6c2',
    organizationId: 7,
    routeId: 'internal-route',
    routeName: 'Internal proxy',
    configurationVersion: 2,
    requestMethod: 'PUT',
    routePath: '/internal/item',
    responseStatus: 204,
    outcome: 'SUCCESS',
    rateLimited: false,
    durationMs: 109,
    rateLimitLimit: '200',
    rateLimitRemaining: '199',
  },
]

const SUMMARY = {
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

const TIMESERIES = Array.from({ length: 24 }, (_, i) => ({
  bucket: new Date(now - (23 - i) * 3600 * 1000).toISOString().slice(0, 13) + ':00:00Z',
  count: [140, 132, 128, 155, 220, 310, 420, 510, 480, 530, 610, 590, 640, 720, 690, 710, 680, 640, 590, 520, 450, 380, 300, 240][i],
}))

function json(route, data, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(data),
  })
}

async function installMocks(page, opts = {}) {
  const role = opts.role || 'TENANT_ADMIN'
  await page.route('**/backend/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const p = url.pathname
    const method = req.method()

    if (method === 'POST' && p.endsWith('/api/auth/login')) {
      return json(route, {
        token: 'mock-jwt-token',
        tokenType: 'Bearer',
        expiresInSeconds: 3600,
        role,
        organizationId: role === 'PLATFORM_ADMIN' ? null : 7,
      })
    }

    if (p === '/backend/management/api/tenant/routes' && method === 'GET') {
      if (role === 'PLATFORM_ADMIN') {
        return json(route, { status: 403, message: 'Forbidden', errors: null, timestamp: new Date().toISOString() }, 403)
      }
      return json(route, ROUTES)
    }
    if (p.match(/\/backend\/management\/api\/tenant\/routes\/\d+$/) && method === 'GET') {
      const id = Number(p.split('/').pop())
      return json(route, ROUTES.find((r) => r.id === id) || ROUTES[0])
    }
    if (p.includes('/backend/management/api/tenant/route-versions/')) {
      return json(route, [
        {
          id: 1,
          routeId: 'orders-route',
          versionNumber: 3,
          changeType: 'UPDATED',
          configurationSnapshot: '{}',
          createdAt: '2026-12-18T14:22:00Z',
        },
        {
          id: 2,
          routeId: 'orders-route',
          versionNumber: 2,
          changeType: 'UPDATED',
          configurationSnapshot: '{}',
          createdAt: '2026-12-02T10:00:00Z',
        },
        {
          id: 3,
          routeId: 'orders-route',
          versionNumber: 1,
          changeType: 'CREATED',
          configurationSnapshot: '{}',
          createdAt: '2026-11-02T09:15:00Z',
        },
      ])
    }

    if (p.startsWith('/backend/analytics/api/analytics/summary')) return json(route, SUMMARY)
    if (p.startsWith('/backend/analytics/api/analytics/timeseries')) return json(route, TIMESERIES)
    if (p.startsWith('/backend/analytics/api/analytics/routes')) {
      return json(route, [
        { routeId: 'orders-route', totalRequests: 7820, averageLatencyMs: 96 },
        { routeId: 'billing-route', totalRequests: 3110, averageLatencyMs: 142 },
        { routeId: 'partner-route', totalRequests: 1290, averageLatencyMs: 131 },
        { routeId: 'internal-route', totalRequests: 620, averageLatencyMs: 88 },
      ])
    }
    if (p.startsWith('/backend/analytics/api/analytics/status-codes')) {
      return json(route, [
        { statusCode: 200, count: 9620 },
        { statusCode: 202, count: 2912 },
        { statusCode: 204, count: 620 },
        { statusCode: 401, count: 171 },
        { statusCode: 404, count: 72 },
        { statusCode: 503, count: 94 },
      ])
    }
    if (p.startsWith('/backend/analytics/api/analytics/requests/')) {
      const id = decodeURIComponent(p.split('/').pop())
      const ev = EVENTS.find((e) => e.eventId === id) || EVENTS[0]
      return json(route, ev)
    }
    if (p.startsWith('/backend/analytics/api/analytics/requests')) {
      const routeId = url.searchParams.get('routeId')
      const outcome = url.searchParams.get('outcome')
      const methodFilter = url.searchParams.get('method')
      const pageNum = Number(url.searchParams.get('page') || 0)
      const size = Number(url.searchParams.get('size') || 20)
      let rows = EVENTS
      if (routeId === 'no-such-route') rows = []
      else if (routeId) rows = rows.filter((e) => e.routeId.includes(routeId) || e.eventId.includes(routeId))
      if (outcome) rows = rows.filter((e) => e.outcome === outcome)
      if (methodFilter) rows = rows.filter((e) => e.requestMethod === methodFilter)
      const total = opts.paginate ? 37 : rows.length
      const totalPages = opts.paginate ? 2 : 1
      const content = opts.paginate ? EVENTS.slice(0, size) : rows.slice(pageNum * size, pageNum * size + size)
      return json(route, {
        content,
        totalElements: total,
        totalPages,
        size,
        number: opts.paginate ? pageNum : 0,
        first: pageNum === 0,
        last: pageNum + 1 >= totalPages,
        empty: content.length === 0,
      })
    }

    if (p.startsWith('/backend/platform/analytics/organizations')) {
      return json(route, [
        {
          organizationId: 1,
          totalRequests: 6120,
          successRequests: 5980,
          clientErrorRequests: 110,
          serverErrorRequests: 30,
          rateLimitedRequests: 8,
          averageLatencyMs: 104,
        },
        {
          organizationId: 2,
          totalRequests: 3810,
          successRequests: 3710,
          clientErrorRequests: 70,
          serverErrorRequests: 30,
          rateLimitedRequests: 5,
          averageLatencyMs: 126,
        },
      ])
    }

    if (p === '/backend/management/health') {
      return json(route, { serviceStatusdbStatus: 'UP', dbStatus: 'UP', timestamp: new Date(now - 30000).toISOString() })
    }
    if (p === '/backend/gateway/health') {
      return json(route, { serviceName: 'Smart Gateway', serviceDescription: 'Edge gateway', appStatus: 'UP' })
    }
    if (p === '/backend/analytics/health') {
      return json(route, { serviceName: 'Analytics', serviceDescription: 'Analytics module', appStatus: 'UP' })
    }

    return json(route, { status: 404, message: 'Not mocked: ' + p, errors: null, timestamp: new Date().toISOString() }, 404)
  })
}

async function signIn(page, role = 'TENANT_ADMIN') {
  await page.goto(BASE + '/sign-in')
  await page.fill('input[name="username"]', role === 'PLATFORM_ADMIN' ? 'platform-admin' : 'northwind-admin')
  await page.fill('input[name="password"]', 'mock-password')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.waitForURL(BASE + '/')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
}

async function navigate(page, to) {
  await page.evaluate((p) => {
    window.history.pushState({}, '', p)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, to)
  await page.waitForTimeout(800)
  await page.evaluate(() => document.fonts.ready)
}

const GEOMETRY = {}

async function collectGeometry(page, name, selectors) {
  GEOMETRY[name] = await page.evaluate((sels) => {
    const out = {}
    for (const sel of sels) {
      const el = document.querySelector(sel)
      if (!el) {
        out[sel] = null
        continue
      }
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      out[sel] = {
        x: Math.round(r.x),
        y: Math.round(r.y + window.scrollY),
        w: Math.round(r.width),
        h: Math.round(r.height),
        font: cs.fontSize,
      }
    }
    return out
  }, selectors)
}

const SCREEN_GEOMETRY = {
  '01-sign-in': ['.sign-in-brand', '.sign-in-card', '.sign-in-card__title', '.sign-in-card form'],
  '02-overview': ['.page-header', '.metric-card', '.grid-overview', '.overview-activity', '.overview-components'],
  '03-route-registry': ['.page-header', '.filter-strip', '.registry-card', '.registry-card .data-table thead', '.registry-card .data-table tbody tr'],
  '04-route-details': ['.page-header', '.identity-card', '.tabs', '.grid-details'],
  '05-route-form': ['.page-header', '.route-form-layout', '.route-form-layout > *:first-child', '.route-form-layout > *:last-child', '.before-saving-actions'],
  '06-analytics-overview': ['.page-header', '.analytics-filters', '.metric-grid', '.metric-card', '.grid-analytics', '.chart-card'],
  '07-usage-explorer': ['.page-header', '.usage-filter-card', '.usage-filter-grid .form-field', '.usage-table-card', '.usage-table-card .data-table tbody tr'],
  '08-request-details': ['.page-header', '.identity-card--request', '.grid-request', '.request-summary-card', '.diagnostic-card', '.definition-row'],
  '09-services': ['.page-header', '.service-card', '.service-card__main', '.service-card__details', '.services-callout'],
}

const SCREENS = [
  { name: '01-sign-in', path: '/sign-in', auth: false },
  { name: '02-overview', path: '/' },
  { name: '03-route-registry', path: '/routes' },
  { name: '04-route-details', path: '/routes/1' },
  { name: '05-route-form', path: '/routes/new' },
  { name: '06-analytics-overview', path: '/analytics' },
  { name: '07-usage-explorer', path: '/analytics/requests' },
  { name: '08-request-details', path: '/analytics/requests/evt-7f3a9c10' },
  { name: '09-services', path: '/services' },
]

const browser = await chromium.launch({
  executablePath: fs.existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
    ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
    : undefined,
  headless: true,
})

const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 })
const page = await context.newPage()
await installMocks(page)

for (const screen of SCREENS) {
  if (screen.auth === false) {
    await page.goto(BASE + screen.path)
    await page.waitForTimeout(800)
    await page.evaluate(() => document.fonts.ready)
  } else {
    await signIn(page)
    if (screen.path !== '/') await navigate(page, screen.path)
  }
  await page.screenshot({ path: path.join(OUT, `${screen.name}.png`), fullPage: false })
  await collectGeometry(page, screen.name, SCREEN_GEOMETRY[screen.name] || [])
  console.log('captured', screen.name)
}

fs.writeFileSync(path.resolve('docs/design-reconstruction/tools/geometry.json'), JSON.stringify(GEOMETRY, null, 2))

// Responsive verification matrix
const responsive = [
  { width: 1280, height: 900, name: 'overview-1280', path: '/', auth: true },
  { width: 1280, height: 900, name: 'route-registry-1280', path: '/routes', auth: true },
  { width: 1024, height: 900, name: 'services-1024', path: '/services', auth: true },
  { width: 1024, height: 900, name: 'route-form-1024', path: '/routes/new', auth: true },
  { width: 768, height: 1000, name: 'overview-768', path: '/', auth: true },
  { width: 768, height: 1000, name: 'usage-explorer-768', path: '/analytics/requests', auth: true },
  { width: 390, height: 844, name: 'sign-in-390', path: '/sign-in', auth: false },
  { width: 390, height: 844, name: 'overview-390', path: '/', auth: true },
  { width: 390, height: 844, name: 'route-registry-390', path: '/routes', auth: true },
  { width: 390, height: 844, name: 'usage-explorer-390', path: '/analytics/requests', auth: true },
  { width: 390, height: 844, name: 'services-390', path: '/services', auth: true },
]

for (const vp of responsive) {
  const c = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 })
  const p = await c.newPage()
  await installMocks(p)
  if (!vp.auth) {
    await p.goto(BASE + vp.path)
    await p.waitForTimeout(700)
  } else {
    await signIn(p)
    if (vp.path !== '/') await navigate(p, vp.path)
  }
  if (vp.name === 'route-registry-390') {
    // capture drawer open state
    await p.getByRole('button', { name: 'Open navigation menu' }).click()
    await p.waitForTimeout(350)
  }
  await p.screenshot({ path: path.join(OUT, `${vp.name}.png`), fullPage: false })
  console.log('captured', vp.name)
  await c.close()
}

await browser.close()
console.log('done')
