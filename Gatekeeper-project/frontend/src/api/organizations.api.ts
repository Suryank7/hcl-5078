import { managementApi } from './client'
import type {
  OrganizationCreateRequest,
  OrganizationResponse,
  OrganizationStatusRequest,
  TenantAdminRequest,
  TenantAdminResponse,
} from '../types/api'

const BASE = '/api/platform/organizations'

export const organizationsApi = {
  list: async (): Promise<OrganizationResponse[]> => {
    const res = await managementApi.get<OrganizationResponse[]>(BASE)
    return res.data
  },
  get: async (id: number): Promise<OrganizationResponse> => {
    const res = await managementApi.get<OrganizationResponse>(`${BASE}/${id}`)
    return res.data
  },
  create: async (body: OrganizationCreateRequest): Promise<OrganizationResponse> => {
    const res = await managementApi.post<OrganizationResponse>(BASE, body)
    return res.data
  },
  update: async (id: number, body: OrganizationCreateRequest): Promise<OrganizationResponse> => {
    const res = await managementApi.put<OrganizationResponse>(`${BASE}/${id}`, body)
    return res.data
  },
  changeStatus: async (
    id: number,
    body: OrganizationStatusRequest,
  ): Promise<OrganizationResponse> => {
    const res = await managementApi.patch<OrganizationResponse>(`${BASE}/${id}/status`, body)
    return res.data
  },
  delete: async (id: number): Promise<void> => {
    await managementApi.delete(`${BASE}/${id}`)
  },
  getTenantAdmin: async (organizationId: number): Promise<TenantAdminResponse> => {
    const res = await managementApi.get<TenantAdminResponse>(
      `${BASE}/${organizationId}/tenant-admin`,
    )
    return res.data
  },
  createTenantAdmin: async (
    organizationId: number,
    body: TenantAdminRequest,
  ): Promise<TenantAdminResponse> => {
    const res = await managementApi.post<TenantAdminResponse>(
      `${BASE}/${organizationId}/tenant-admin`,
      body,
    )
    return res.data
  },
  updateTenantAdmin: async (
    organizationId: number,
    body: TenantAdminRequest,
  ): Promise<TenantAdminResponse> => {
    const res = await managementApi.put<TenantAdminResponse>(
      `${BASE}/${organizationId}/tenant-admin`,
      body,
    )
    return res.data
  },
  deleteTenantAdmin: async (organizationId: number): Promise<void> => {
    await managementApi.delete(`${BASE}/${organizationId}/tenant-admin`)
  },
}
