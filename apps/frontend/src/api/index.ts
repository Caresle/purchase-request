import { getToken } from '@/stores/session'
import type { ApiClient } from './client'
import { createHttpClient } from './http/httpClient'
import { createMockClient } from './mock/mockClient'

/** The single client every hook uses. Set VITE_API_MODE=http once FastAPI is running. */
export const api: ApiClient =
  import.meta.env.VITE_API_MODE === 'http'
    ? createHttpClient(import.meta.env.VITE_API_URL ?? '/api', getToken)
    : createMockClient(
        import.meta.env.MODE === 'test' ? { getToken, latencyMs: 0, erpDelayMs: 50 } : { getToken },
      )

export type { ApiClient } from './client'
export { ApiError, errorMessage, isApiError } from './errors'
