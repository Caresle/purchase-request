import type { AxiosError } from 'axios'
import { ApiError, type ApiErrorCode } from '../errors'

/** The API answers errors as { error: "message in English" }. */
export interface ErrorBody {
  error?: string
}

/** API message -> translation key. A message that is not here is shown as it comes. */
const MESSAGES: Record<string, string> = {
  'Wrong email or password': 'errors.wrongCredentials',
  'Email already in use': 'errors.emailTaken',
  'Department not found': 'errors.departmentNotInList',
  'Vendor not found': 'errors.vendorNotInList',
  'Role not found': 'errors.roleNotFound',
  'User not found': 'errors.userNotFound',
}

const BY_STATUS: Record<number, { code: ApiErrorCode; key?: string }> = {
  401: { code: 'unauthenticated', key: 'errors.sessionEnded' },
  403: { code: 'forbidden', key: 'errors.forbidden' },
  404: { code: 'not_found' },
  409: { code: 'conflict' },
}

export function toApiError(e: AxiosError<ErrorBody>): ApiError {
  if (!e.response) return new ApiError(0, 'network', 'Cannot reach the server.', 'errors.network')

  const { status, data } = e.response
  // The Vite proxy also answers 500 when the API is not running
  if (status >= 500) return new ApiError(status, 'server', e.message, 'errors.server')

  const message = data?.error ?? e.message
  const { code, key } = BY_STATUS[status] ?? { code: 'validation' as const }
  return new ApiError(status, code, message, MESSAGES[message] ?? key)
}

/** For what the API doesn't have yet: a clear message instead of a fake result. */
export const notAvailable = async (): Promise<never> => {
  throw new ApiError(501, 'not_available', 'The API does not have this yet.', 'errors.notAvailable')
}
