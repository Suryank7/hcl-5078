export type Role = 'ADMIN' | 'INVENTORY_MANAGER' | 'ORDER_MANAGER' | 'VIEWER'

export type OrderStatus =
  | 'PENDING_STOCK'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'

export type ReservationStatus = 'ACTIVE' | 'RELEASED' | 'FULFILLED' | 'EXPIRED'
export type MovementType = 'RECEIVE' | 'ADJUSTMENT' | 'ISSUE' | 'RETURN'

export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  first: boolean
  last: boolean
}

export interface User {
  id: string
  username: string
  email: string
  fullName?: string | null
  enabled: boolean
  roles: Role[]
  createdAt?: string
  lastLoginAt?: string | null
}

export interface LoginResponse {
  accessToken: string
  tokenType: string
  expiresInSeconds: number
  expiresAt: string
  refreshToken?: string
  refreshExpiresAt?: string
  user: User
}

export interface Category {
  id: string
  name: string
  description?: string | null
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface Supplier {
  id: string
  supplierCode: string
  name: string
  email?: string | null
  phone?: string | null
  address?: string | null
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface Product {
  id: string
  sku: string
  name: string
  description?: string | null
  categoryId?: string | null
  categoryName?: string | null
  supplierId?: string | null
  supplierName?: string | null
  unitPrice: number
  reorderLevel: number
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface Warehouse {
  id: string
  code: string
  name: string
  address?: string | null
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface Balance {
  id: string
  productId: string
  sku?: string | null
  productName?: string | null
  warehouseId: string
  warehouseCode?: string | null
  warehouseName?: string | null
  onHandQty: number
  reservedQty: number
  availableQty: number
  reorderLevel?: number | null
  lowStock: boolean
  unitPrice?: number | null
  updatedAt: string
}

export interface Availability {
  productId: string
  warehouseId: string
  onHandQty: number
  reservedQty: number
  availableQty: number
  reorderLevel?: number | null
  lowStock: boolean
}

export interface Movement {
  id: string
  productId: string
  sku?: string | null
  productName?: string | null
  warehouseId: string
  movementType: MovementType
  quantity: number
  referenceType?: string | null
  referenceId?: string | null
  reason?: string | null
  performedBy: string
  performedByName?: string | null
  createdAt: string
}

export interface Reservation {
  reservationId: string
  orderId: string
  status: ReservationStatus
  warehouseId: string
  reservedAt: string
  expiresAt?: string | null
  releasedAt?: string | null
  fulfilledAt?: string | null
  lines: { productId: string; quantity: number }[]
}

export interface OrderItem {
  productId: string
  sku: string
  productName: string
  quantity: number
  unitPrice: number
  lineTotal: number
}

export interface Order {
  orderId: string
  orderNumber: string
  status: OrderStatus
  createdBy: string
  createdByName?: string | null
  warehouseId: string
  currency: string
  subtotal: number
  taxAmount: number
  shippingAmount: number
  totalAmount: number
  reservationId?: string | null
  notes?: string | null
  createdAt: string
  updatedAt: string
  items: OrderItem[]
}

export interface OrderHistory {
  id: string
  fromStatus?: string | null
  toStatus: string
  actorId?: string | null
  actorName?: string | null
  reason?: string | null
  changedAt: string
}

export interface AppNotification {
  id: string
  recipientUserId: string
  eventType: string
  channel: string
  subject: string
  message: string
  status: 'UNREAD' | 'READ'
  referenceId?: string | null
  createdAt: string
}
