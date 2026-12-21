export interface ForecastItem {
  productId: string
  issuedInLookback: number
  avgDailyDemand: number
  forecastQty: number
  availableQty: number
  suggestedReorderQty: number
  trendPct: number | null
  recentDailyIssues?: Record<string, number>
}

export interface ForecastResponse {
  days: number
  lookbackDays: number
  method: string
  generatedAt: string
  items: ForecastItem[]
}

export interface Alert {
  severity: string
  type: string
  productId: string | null
  warehouseId: string | null
  referenceId: string | null
  message: string
  detectedAt: string
}

export interface AnomalyResponse {
  generatedAt: string
  total: number
  alerts: Alert[]
}

export interface AllocationCandidate {
  rank: number
  warehouseId: string
  code: string
  name: string
  availableQty: number
  eligible: boolean
  reason: string
}

export interface AllocationResponse {
  productId: string
  requestedQty: number
  chosenWarehouseId: string | null
  chosenCode: string | null
  reason: string
  candidates: AllocationCandidate[]
}