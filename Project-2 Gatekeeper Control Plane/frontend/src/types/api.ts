// Auth
export interface LoginRequest {
  username: string
  password: string
  mfaCode?: string
}

export interface LoginResponse {
  token: string
  tokenType: string
  expiresInSeconds: number
  role: string
  organizationId: number | null
}

export interface ErrorResponse {
  status: number
  message: string
  errors: Record<string, string> | null
  timestamp: string
}

// Organization
export type OrganizationStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'DELETED'

export interface OrganizationResponse {
  id: number
  name: string
  slug: string
  status: OrganizationStatus
  createdAt: string
  updatedAt: string
}

export interface OrganizationCreateRequest {
  name: string
  slug: string
}

export interface OrganizationStatusRequest {
  status: OrganizationStatus
}

export interface TenantAdminResponse {
  id: number
  organizationId: number
  username: string
  enabled: boolean
}

export interface TenantAdminRequest {
  username: string
  password: string
  enabled: boolean
}

// Route
export interface HeaderRuleRequest {
  direction: 'REQUEST' | 'RESPONSE'
  action: 'ADD' | 'REMOVE'
  headerName: string
  headerValue?: string
}

export interface HeaderRuleResponse {
  id: number
  direction: string
  action: string
  headerName: string
  headerValue: string | null
}

export interface RouteRequest {
  routeId: string
  name: string
  pathPattern: string
  targetBaseUrl: string
  targetPathPrefix: string
  requestsPerMinute: number | null
  responseTimeoutMs: number
  idempotencyEnabled: boolean
  apiKeyRequired: boolean
  active: boolean
  allowedMethods: string[]
  headerRules: HeaderRuleRequest[]
}

export interface RouteResponse {
  id: number
  organizationId: number
  routeId: string
  name: string
  pathPattern: string
  targetBaseUrl: string
  targetPathPrefix: string
  requestsPerMinute: number | null
  responseTimeoutMs: number
  idempotencyEnabled: boolean
  apiKeyRequired: boolean
  active: boolean
  configurationVersion: number
  allowedMethods: string[]
  headerRules: HeaderRuleResponse[]
  createdAt: string
  updatedAt: string
}

export interface RouteVersionResponse {
  id: number
  routeId: string
  versionNumber: number
  changeType: string
  configurationSnapshot: string
  createdAt: string
}

export interface AuditRecordResponse {
  id: number
  actor: string
  action: string
  resourceType: string
  resourceId: string
  correlationId: string | null
  durationMs: number | null
  result: string
  details: string | null
  createdAt: string
}

export interface ApiKeyResponse {
  id: number
  name: string
  routeId: string
  keyPrefix: string
  createdAt: string
  revokedAt: string | null
  lastUsedAt?: string | null
}

export interface ApiKeyCreatedResponse {
  id: number
  name: string
  routeId: string
  keyPrefix: string
  apiKey: string
  createdAt: string
}

export interface TestConnectionResponse {
  reachable: boolean
  statusCode: number | null
  durationMs: number
  message: string
  policyViolations: string[]
  policyMode: 'AUDIT' | 'ENFORCE'
}

export interface RouteStatusRequest {
  active: boolean
}

// Analytics
export interface SummaryResponse {
  totalRequests: number
  successRequests: number
  failedRequests: number
  clientErrorRequests: number
  serverErrorRequests: number
  rateLimitedRequests: number
  averageLatencyMs: number
  successRate: number
  errorRate: number
}

export interface RouteAnalyticsResponse {
  routeId: string
  totalRequests: number
  averageLatencyMs: number
}

export interface StatusCodeCountResponse {
  statusCode: number
  count: number
}

export interface TimeSeriesPointResponse {
  bucket: string
  count: number
}

export interface OrganizationAnalyticsResponse {
  organizationId: number
  totalRequests: number
  successRequests: number
  clientErrorRequests: number
  serverErrorRequests: number
  rateLimitedRequests: number
  averageLatencyMs: number
}

export interface AccessEvent {
  eventId: string
  schemaVersion: number
  occurredAt: string
  correlationId: string | null
  organizationId: number
  routeId: string
  routeName: string | null
  configurationVersion: number
  requestMethod: string
  routePath: string
  responseStatus: number | null
  outcome: string
  rateLimited: boolean
  durationMs: number
  rateLimitLimit: string | null
  rateLimitRemaining: string | null
}

export interface Page<T> {
  content: T[]
  totalElements: number
  totalPages: number
  size: number
  number: number
  first: boolean
  last: boolean
  empty: boolean
}

// Health
export interface ManagementHealthResponse {
  serviceStatusdbStatus: string
  dbStatus: string
  timestamp: string
}

export interface ServiceHealthResponse {
  serviceName: string
  serviceDescription: string
  appStatus: string
}