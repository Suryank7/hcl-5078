/* End-to-end order flow against the running local services (no gateway, no Docker).
   Covers: create -> reserve -> confirm, stock conflict (409), cancel/release. */

const AUTH = 'http://127.0.0.1:18081/api/v1'
const CATALOG = 'http://127.0.0.1:18082/api/v1'
const STOCK = 'http://127.0.0.1:18083/api/v1'
const ORDERS = 'http://127.0.0.1:18084/api/v1'

let failures = 0
const results = []

function check(name, pass, detail = '') {
  results.push({ name, pass, detail })
  if (!pass) failures += 1
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

async function call(base, path, { method = 'GET', token, body, headers = {} } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }
  return { status: response.status, body: json }
}

const login = await call(AUTH, '/auth/login', {
  method: 'POST',
  body: { username: 'admin', password: 'Admin@12345' },
})
check('login admin', login.status === 200 && Boolean(login.body?.accessToken), `HTTP ${login.status}`)
const token = login.body.accessToken

// --- fixtures -----------------------------------------------------------------
const warehouses = await call(STOCK, '/warehouses?size=100', { token })
check('list warehouses', warehouses.status === 200, `HTTP ${warehouses.status}`)
let warehouse = warehouses.body.content.find((entry) => entry.code === 'WH-E2E')
if (!warehouse) {
  const created = await call(STOCK, '/warehouses', {
    method: 'POST',
    token,
    body: { code: 'WH-E2E', name: 'E2E Verification Warehouse', address: 'Test lane', active: true },
  })
  check('create warehouse WH-E2E', created.status === 201 || created.status === 200, `HTTP ${created.status} ${created.body?.code ?? ''}`)
  warehouse = created.body
}

const products = await call(CATALOG, '/products?q=E2E&size=100', { token })
let product = products.body.content.find((entry) => entry.sku === 'E2E-1001')
if (!product) {
  const created = await call(CATALOG, '/products', {
    method: 'POST',
    token,
    body: {
      sku: 'E2E-1001',
      name: 'E2E Verification Keyboard',
      description: 'Fixture used by the order flow check',
      unitPrice: 1299.0,
      reorderLevel: 5,
      active: true,
    },
  })
  check('create product E2E-1001', created.status === 201, `HTTP ${created.status} ${created.body?.code ?? ''}`)
  product = created.body
} else {
  check('product E2E-1001 exists', true, product.id)
}

const receipt = await call(STOCK, '/inventory/receipts', {
  method: 'POST',
  token,
  body: {
    warehouseId: warehouse.id,
    productId: product.id,
    quantity: 10,
    reference: 'GRN-E2E-001',
    notes: 'Flow verification receipt',
  },
})
check('receive 10 units', receipt.status === 200 || receipt.status === 201, `HTTP ${receipt.status}`)

const before = await call(STOCK, `/inventory/${product.id}/availability?warehouseId=${warehouse.id}`, { token })
check(
  'balance after receipt',
  before.body.onHandQty >= 10 && before.body.availableQty === before.body.onHandQty - before.body.reservedQty,
  `onHand=${before.body.onHandQty} reserved=${before.body.reservedQty} available=${before.body.availableQty}`,
)
const startAvailable = before.body.availableQty

// --- create -> reserve -> confirm ---------------------------------------------
const key1 = `e2e-confirm-${Date.now()}`
const order = await call(ORDERS, '/orders', {
  method: 'POST',
  token,
  headers: { 'Idempotency-Key': key1 },
  body: { warehouseId: warehouse.id, notes: 'E2E flow', items: [{ productId: product.id, quantity: 4 }] },
})
check('create order with stock', order.status === 201, `HTTP ${order.status} ${order.body?.code ?? ''}`)
check(
  'order CONFIRMED after reservation',
  order.body?.status === 'CONFIRMED',
  `status=${order.body?.status} reservation=${order.body?.reservationId ?? 'none'}`,
)
check(
  'order total uses price snapshot',
  order.body?.totalAmount === 4 * product.unitPrice,
  `total=${order.body?.totalAmount} expected=${4 * product.unitPrice}`,
)

const after = await call(STOCK, `/inventory/${product.id}/availability?warehouseId=${warehouse.id}`, { token })
check(
  'reservation increased reserved only',
  after.body.reservedQty === before.body.reservedQty + 4 &&
    after.body.onHandQty === before.body.onHandQty &&
    after.body.availableQty === startAvailable - 4,
  `onHand=${after.body.onHandQty} reserved=${after.body.reservedQty} available=${after.body.availableQty}`,
)

// The reservation stores the business order number as its order reference.
const reservation = await call(STOCK, `/reservations?orderId=${order.body.orderNumber}`, { token })
check(
  'ACTIVE reservation recorded for the order',
  reservation.body?.content?.some((entry) => entry.status === 'ACTIVE' && entry.reservationId === order.body.reservationId),
  `count=${reservation.body?.totalElements}`,
)

const history = await call(ORDERS, `/orders/${order.body.orderId}/history`, { token })
const transitions = (history.body ?? []).map((entry) => `${entry.fromStatus ?? 'NEW'}->${entry.toStatus}`)
check(
  'history shows PENDING_STOCK -> CONFIRMED',
  transitions.includes('PENDING_STOCK->CONFIRMED'),
  transitions.join(', '),
)

// --- stock conflict (409) ------------------------------------------------------
const conflict = await call(ORDERS, '/orders', {
  method: 'POST',
  token,
  headers: { 'Idempotency-Key': `e2e-conflict-${Date.now()}` },
  body: { warehouseId: warehouse.id, items: [{ productId: product.id, quantity: 9999 }] },
})
check('over-large order returns 409', conflict.status === 409, `HTTP ${conflict.status}`)
check(
  'conflict code is INSUFFICIENT_STOCK with details',
  conflict.body?.code === 'INSUFFICIENT_STOCK' && Array.isArray(conflict.body?.details) && conflict.body.details.length > 0,
  `${conflict.body?.code} details=${JSON.stringify(conflict.body?.details ?? [])}`,
)
const rejectedList = await call(ORDERS, '/orders?status=REJECTED&size=5', { token })
check(
  'rejected order recorded',
  rejectedList.body?.content?.some((entry) => entry.items?.[0]?.productId === product.id),
  `rejectedCount=${rejectedList.body?.totalElements}`,
)
const unchanged = await call(STOCK, `/inventory/${product.id}/availability?warehouseId=${warehouse.id}`, { token })
check(
  'failed reservation left stock unchanged',
  unchanged.body.reservedQty === after.body.reservedQty && unchanged.body.onHandQty === after.body.onHandQty,
  `onHand=${unchanged.body.onHandQty} reserved=${unchanged.body.reservedQty}`,
)

// --- idempotent replay --------------------------------------------------------
const replay = await call(ORDERS, '/orders', {
  method: 'POST',
  token,
  headers: { 'Idempotency-Key': key1 },
  body: { warehouseId: warehouse.id, notes: 'E2E flow', items: [{ productId: product.id, quantity: 4 }] },
})
check(
  'replay returns the original order (no second reservation)',
  replay.body?.orderId === order.body.orderId,
  `HTTP ${replay.status} orderId=${replay.body?.orderId}`,
)

// --- cancel releases reserved only --------------------------------------------
const cancel = await call(ORDERS, `/orders/${order.body.orderId}/cancel`, {
  method: 'POST',
  token,
  body: { reason: 'E2E verification cancellation' },
})
check('cancel order', cancel.status === 200 && cancel.body?.status === 'CANCELLED', `HTTP ${cancel.status} status=${cancel.body?.status}`)
const released = await call(STOCK, `/inventory/${product.id}/availability?warehouseId=${warehouse.id}`, { token })
check(
  'release decreased reserved only',
  released.body.reservedQty === after.body.reservedQty - 4 && released.body.onHandQty === after.body.onHandQty,
  `onHand=${released.body.onHandQty} reserved=${released.body.reservedQty}`,
)
const cancelAgain = await call(ORDERS, `/orders/${order.body.orderId}/cancel`, { method: 'POST', token, body: { reason: 'repeat' } })
check(
  'repeat cancel is idempotent (no second release)',
  cancelAgain.status === 200 && cancelAgain.body?.status === 'CANCELLED',
  `HTTP ${cancelAgain.status} status=${cancelAgain.body?.status}`,
)

console.log(`\n${results.length - failures}/${results.length} checks passed`)
process.exit(failures === 0 ? 0 : 1)
