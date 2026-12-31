// Creates disposable browser-test data through the real application APIs.
// Usage (from frontend/):
//   E2E_PLATFORM_PASSWORD=... E2E_TENANT_PASSWORD=... node e2e/seed-test-data.mjs
// Never prints passwords or tokens.
const base = process.env.E2E_BASE_URL || 'http://127.0.0.1:8088'
const orgSlug = process.env.E2E_ORG_SLUG || 'e2e-org'
const orgName = process.env.E2E_ORG_NAME || 'E2E Org'
const tenantUser = process.env.E2E_TENANT_USER || 'e2e-admin'
const platformUser = process.env.E2E_PLATFORM_USER || 'platform-admin'
const platformPassword = process.env.E2E_PLATFORM_PASSWORD || ''
const tenantPassword = process.env.E2E_TENANT_PASSWORD || ''

if (!platformPassword || !tenantPassword) {
  console.error('E2E_PLATFORM_PASSWORD and E2E_TENANT_PASSWORD are required')
  process.exit(1)
}

async function api(method, path, token, body) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  let data = null
  if (text) {
    try { data = JSON.parse(text) } catch { data = text }
  }
  if (!res.ok) {
    throw new Error(`${method} ${path} failed: HTTP ${res.status} ${typeof data === 'string' ? data : JSON.stringify(data)}`)
  }
  return data
}

const login = await api('POST', '/backend/management/api/auth/login', null, {
  username: platformUser,
  password: platformPassword,
})
const platformToken = login.token
if (!platformToken) throw new Error('Platform login did not return a token')

const orgs = await api('GET', '/backend/management/api/platform/organizations', platformToken)
let org = orgs.find((o) => o.slug === orgSlug)
if (!org) {
  org = await api('POST', '/backend/management/api/platform/organizations', platformToken, {
    name: orgName,
    slug: orgSlug,
  })
} else if (org.name !== orgName) {
  throw new Error(`Organization slug ${orgSlug} exists with unexpected name`)
}
if (org.status !== 'ACTIVE') {
  org = await api('PATCH', `/backend/management/api/platform/organizations/${org.id}/status`, platformToken, {
    status: 'ACTIVE',
  })
}

let tenantAdmin = null
try {
  tenantAdmin = await api('GET', `/backend/management/api/platform/organizations/${org.id}/tenant-admin`, platformToken)
} catch (err) {
  if (!String(err.message).includes('HTTP 404')) throw err
}
if (!tenantAdmin) {
  tenantAdmin = await api('POST', `/backend/management/api/platform/organizations/${org.id}/tenant-admin`, platformToken, {
    username: tenantUser,
    password: tenantPassword,
    enabled: true,
  })
} else {
  tenantAdmin = await api('PUT', `/backend/management/api/platform/organizations/${org.id}/tenant-admin`, platformToken, {
    username: tenantUser,
    password: tenantPassword,
    enabled: true,
  })
}

console.log(JSON.stringify({
  organizationId: org.id,
  organizationStatus: org.status,
  tenantAdminId: tenantAdmin.id,
  tenantAdminUsername: tenantAdmin.username,
}))
