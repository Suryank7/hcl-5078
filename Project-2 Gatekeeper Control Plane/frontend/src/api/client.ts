import axios from 'axios'
import { MANAGEMENT_API_BASE, GATEWAY_API_BASE, ANALYTICS_API_BASE } from './constants'

export const managementApi = axios.create({ baseURL: MANAGEMENT_API_BASE })
export const gatewayApi = axios.create({ baseURL: GATEWAY_API_BASE })
export const analyticsApi = axios.create({ baseURL: ANALYTICS_API_BASE })

let authToken: string | null = null
let onUnauthorized: (() => void) | null = null

export function setAuthToken(token: string | null) {
  authToken = token
}

export function getAuthToken() {
  return authToken
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler
}

function attachAuth(instance: ReturnType<typeof axios.create>) {
  instance.interceptors.request.use((config) => {
    if (authToken) {
      config.headers = config.headers ?? {}
      config.headers.Authorization = `Bearer ${authToken}`
    }
    return config
  })
  instance.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error?.response?.status === 401 && onUnauthorized) {
        onUnauthorized()
      }
      return Promise.reject(error)
    },
  )
}

attachAuth(managementApi)
attachAuth(gatewayApi)
attachAuth(analyticsApi)