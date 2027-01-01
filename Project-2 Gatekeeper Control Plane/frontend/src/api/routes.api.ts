import { managementApi } from './client'
import type { RouteRequest, RouteResponse, RouteVersionResponse, AuditRecordResponse, RouteStatusRequest, TestConnectionResponse, ApiKeyResponse, ApiKeyCreatedResponse } from '../types/api'

export const routesApi = {
  list: async (): Promise<RouteResponse[]> => {
    const res = await managementApi.get<RouteResponse[]>('/api/tenant/routes')
    return res.data
  },
  get: async (id: number): Promise<RouteResponse> => {
    const res = await managementApi.get<RouteResponse>(`/api/tenant/routes/${id}`)
    return res.data
  },
  create: async (body: RouteRequest): Promise<RouteResponse> => {
    const res = await managementApi.post<RouteResponse>('/api/tenant/routes', body)
    return res.data
  },
  update: async (id: number, body: RouteRequest): Promise<RouteResponse> => {
    const res = await managementApi.put<RouteResponse>(`/api/tenant/routes/${id}`, body)
    return res.data
  },
  changeStatus: async (id: number, body: RouteStatusRequest): Promise<RouteResponse> => {
    const res = await managementApi.patch<RouteResponse>(`/api/tenant/routes/${id}/status`, body)
    return res.data
  },
  delete: async (id: number): Promise<void> => {
    await managementApi.delete(`/api/tenant/routes/${id}`)
  },
  testConnection: async (id: number): Promise<TestConnectionResponse> => {
    const res = await managementApi.post<TestConnectionResponse>(
      `/api/tenant/routes/${id}/test-connection`,
    )
    return res.data
  },
  listApiKeys: async (routeId?: string): Promise<ApiKeyResponse[]> => {
    const res = await managementApi.get<ApiKeyResponse[]>('/api/tenant/api-keys', {
      params: routeId ? { routeId } : undefined,
    })
    return res.data
  },
  createApiKey: async (body: { name: string; routeId: string }): Promise<ApiKeyCreatedResponse> => {
    const res = await managementApi.post<ApiKeyCreatedResponse>('/api/tenant/api-keys', body)
    return res.data
  },
  revokeApiKey: async (id: number): Promise<void> => {
    await managementApi.delete(`/api/tenant/api-keys/${id}`)
  },
  versions: async (routeId: string): Promise<RouteVersionResponse[]> => {
    const res = await managementApi.get<RouteVersionResponse[]>(`/api/tenant/route-versions/${routeId}`)
    return res.data
  },
  auditRecords: async (): Promise<AuditRecordResponse[]> => {
    const res = await managementApi.get<AuditRecordResponse[]>('/api/tenant/audit-records')
    return res.data
  },
}