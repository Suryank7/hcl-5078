import { useQuery } from '@tanstack/react-query'
import { gatewayApi, managementApi, analyticsApi } from '../../api/client'

export type HealthStatus = 'not-checked' | 'checking' | 'reachable' | 'unavailable' | 'timeout'

export interface HealthResult {
  serviceName: string
  serviceDescription: string | null
  appStatus: string | null
  dbStatus: string | null
  timestamp: string | null
  raw: unknown
}

export interface ServiceConfig {
  key: string
  name: string
  port: number
  api: typeof gatewayApi
  path: string
}

export const SERVICES: ServiceConfig[] = [
  { key: 'gateway', name: 'Smart Gateway', port: 8080, api: gatewayApi, path: '/health' },
  { key: 'management', name: 'API Management', port: 8081, api: managementApi, path: '/health' },
  { key: 'analytics', name: 'Analytics', port: 8082, api: analyticsApi, path: '/health' },
]

export function normalizeHealth(key: string, data: unknown): HealthResult {
  const d = (data ?? {}) as Record<string, unknown>
  if (key === 'management') {
    return {
      serviceName: 'API Management',
      serviceDescription: null,
      appStatus: (d.serviceStatusdbStatus as string) ?? null,
      dbStatus: (d.dbStatus as string) ?? null,
      timestamp: (d.timestamp as string) ?? null,
      raw: data,
    }
  }
  return {
    serviceName: (d.serviceName as string) ?? '',
    serviceDescription: (d.serviceDescription as string) ?? null,
    appStatus: (d.appStatus as string) ?? null,
    dbStatus: null,
    timestamp: null,
    raw: data,
  }
}

export function useServiceHealth(service: ServiceConfig) {
  return useQuery({
    queryKey: ['health', service.key],
    queryFn: async () => {
      const res = await service.api.get(service.path)
      return normalizeHealth(service.key, res.data)
    },
    retry: 0,
    staleTime: 0,
  })
}