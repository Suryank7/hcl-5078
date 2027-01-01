import { managementApi } from './client'

export interface MfaEnrollmentResponse {
  secret: string
  provisioningUri: string
}

export const mfaApi = {
  enroll: async (): Promise<MfaEnrollmentResponse> => {
    const res = await managementApi.post<MfaEnrollmentResponse>('/api/auth/mfa/enroll')
    return res.data
  },
  verify: async (code: string): Promise<void> => {
    await managementApi.post('/api/auth/mfa/verify', { code })
  },
  disable: async (password: string, code: string): Promise<void> => {
    await managementApi.post('/api/auth/mfa/disable', { password, code })
  },
}
