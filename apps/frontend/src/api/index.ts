import { getToken } from '@/stores/session'
import type { ApiClient } from './client'
import { createHttpClient } from './http/httpClient'
import { createMockClient } from './mock/mockClient'

/** True when the app runs on sample data in the browser, false when it uses the Flask API. */
export const isMock = import.meta.env.VITE_API_MODE !== 'http'

/** The single client every hook uses. */
export const api: ApiClient = isMock
  ? createMockClient(import.meta.env.MODE === 'test' ? { getToken, latencyMs: 0, erpDelayMs: 50 } : { getToken })
  : createHttpClient(import.meta.env.VITE_API_URL ?? '/api', getToken)

export type { ApiClient } from './client'
export { ApiError, isApiError } from './errors'
