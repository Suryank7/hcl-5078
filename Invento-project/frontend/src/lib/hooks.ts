import { useQuery } from '@tanstack/react-query'
import { api, buildQuery } from './api'
import type {
  AppNotification,
  Availability,
  Balance,
  Category,
  Movement,
  Order,
  OrderHistory,
  PageResponse,
  Product,
  Reservation,
  Supplier,
  User,
  Warehouse,
} from '../types'

export function useProducts(params: { q?: string; categoryId?: string; active?: boolean; page?: number; size?: number }) {
  return useQuery({
    queryKey: ['products', params],
    queryFn: () =>
      api.get<PageResponse<Product>>(
        `/api/v1/products${buildQuery({
          q: params.q,
          categoryId: params.categoryId,
          active: params.active,
          page: params.page ?? 0,
          size: params.size ?? 20,
          sort: 'name,asc',
        })}`,
      ),
  })
}

export function useProduct(productId: string | undefined) {
  return useQuery({
    queryKey: ['product', productId],
    queryFn: () => api.get<Product>(`/api/v1/products/${productId}`),
    enabled: Boolean(productId),
  })
}

export function useCategories(active?: boolean) {
  return useQuery({
    queryKey: ['categories', active],
    queryFn: () =>
      api.get<PageResponse<Category>>(`/api/v1/categories${buildQuery({ active, size: 100 })}`),
  })
}

export function useSuppliers(active?: boolean) {
  return useQuery({
    queryKey: ['suppliers', active],
    queryFn: () => api.get<PageResponse<Supplier>>(`/api/v1/suppliers${buildQuery({ active, size: 100 })}`),
  })
}

export function useWarehouses(active?: boolean) {
  return useQuery({
    queryKey: ['warehouses', active],
    queryFn: () => api.get<PageResponse<Warehouse>>(`/api/v1/warehouses${buildQuery({ active, size: 100 })}`),
  })
}

export function useInventory(params: {
  productId?: string
  warehouseId?: string
  lowStock?: boolean
  page?: number
  size?: number
}) {
  return useQuery({
    queryKey: ['inventory', params],
    queryFn: () =>
      api.get<PageResponse<Balance>>(
        `/api/v1/inventory${buildQuery({
          productId: params.productId,
          warehouseId: params.warehouseId,
          lowStock: params.lowStock,
          page: params.page ?? 0,
          size: params.size ?? 20,
        })}`,
      ),
  })
}

export function useAvailability(productId: string | undefined, warehouseId: string | undefined) {
  return useQuery({
    queryKey: ['availability', productId, warehouseId],
    queryFn: () =>
      api.get<Availability>(
        `/api/v1/inventory/${productId}/availability${buildQuery({ warehouseId })}`,
      ),
    enabled: Boolean(productId && warehouseId),
  })
}

export function useMovements(params: {
  productId?: string
  warehouseId?: string
  type?: string
  page?: number
  size?: number
}) {
  return useQuery({
    queryKey: ['movements', params],
    queryFn: () =>
      api.get<PageResponse<Movement>>(
        `/api/v1/inventory/movements${buildQuery({
          productId: params.productId,
          warehouseId: params.warehouseId,
          type: params.type,
          page: params.page ?? 0,
          size: params.size ?? 20,
        })}`,
      ),
  })
}

export function useReservations(params: { status?: string; orderId?: string; page?: number; size?: number }) {
  return useQuery({
    queryKey: ['reservations', params],
    queryFn: () =>
      api.get<PageResponse<Reservation>>(
        `/api/v1/reservations${buildQuery({
          status: params.status,
          orderId: params.orderId,
          page: params.page ?? 0,
          size: params.size ?? 20,
        })}`,
      ),
  })
}

export function useOrders(params: { status?: string; orderNumber?: string; page?: number; size?: number }) {
  return useQuery({
    queryKey: ['orders', params],
    queryFn: () =>
      api.get<PageResponse<Order>>(
        `/api/v1/orders${buildQuery({
          status: params.status,
          orderNumber: params.orderNumber,
          page: params.page ?? 0,
          size: params.size ?? 20,
        })}`,
      ),
  })
}

export function useOrder(orderId: string | undefined) {
  return useQuery({
    queryKey: ['order', orderId],
    queryFn: () => api.get<Order>(`/api/v1/orders/${orderId}`),
    enabled: Boolean(orderId),
  })
}

export function useOrderHistory(orderId: string | undefined) {
  return useQuery({
    queryKey: ['order-history', orderId],
    queryFn: () => api.get<OrderHistory[]>(`/api/v1/orders/${orderId}/history`),
    enabled: Boolean(orderId),
  })
}

export function useOrderSummary() {
  return useQuery({
    queryKey: ['order-summary'],
    queryFn: () => api.get<Record<string, number>>('/api/v1/orders/summary'),
  })
}

export function useNotifications(params: { status?: string; page?: number; size?: number }) {
  return useQuery({
    queryKey: ['notifications', params],
    queryFn: () =>
      api.get<PageResponse<AppNotification>>(
        `/api/v1/notifications${buildQuery({
          status: params.status,
          page: params.page ?? 0,
          size: params.size ?? 20,
        })}`,
      ),
  })
}

export function useUsers(params: { q?: string; page?: number; size?: number }) {
  return useQuery({
    queryKey: ['users', params],
    queryFn: () =>
      api.get<PageResponse<User>>(
        `/api/v1/auth/users${buildQuery({ q: params.q, page: params.page ?? 0, size: params.size ?? 20 })}`,
      ),
  })
}
