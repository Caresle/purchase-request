import type { AxiosError } from 'axios'
import { ApiError, type ApiErrorCode } from '../errors'
import { requestId } from './mappers'

/** The API answers errors as { error: "message in English" }. */
export interface ErrorBody {
  error?: string
}

/** API message -> translation key. A message that is not here is shown as it comes. */
const MESSAGES: Record<string, string> = {
  'name is required (max 255 characters)': 'validation.title',
  'needed_by must be a date (YYYY-MM-DD)': 'validation.date',
  'A vendor is required to submit the request': 'validation.vendor',
  'At least one item is required, all with qty and unit_price above 0': 'validation.lines',
  'Request not found': 'errors.requestNotFound',
  'Only draft requests can be changed': 'errors.actionNotAllowed',
  'The request cannot change to that status': 'errors.actionNotAllowed',
  'Wrong email or password': 'errors.wrongCredentials',
  'Email already in use': 'errors.emailTaken',
  'Department not found': 'errors.departmentNotInList',
  'Vendor not found': 'errors.vendorNotInList',
  'Role not found': 'errors.roleNotFound',
  'User not found': 'errors.userNotFound',
}

/** Problems of one item come as "details[2]: qty must be ..." */
const ITEM_FIELDS: Record<string, string> = {
  item_name: 'validation.itemName',
  qty: 'validation.quantity',
  unit_price: 'validation.price',
}
const itemKey = (message: string) => ITEM_FIELDS[/^details\[\d+\]: (\w+)/.exec(message)?.[1] ?? '']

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
  // Some messages name the request, which is in the URL
  const id = /\/requests\/(\d+)/.exec(e.config?.url ?? '')?.[1]
  return new ApiError(
    status,
    code,
    message,
    MESSAGES[message] ?? itemKey(message) ?? key,
    id ? { id: requestId(Number(id)) } : undefined,
  )
}

/** For what the API doesn't have yet: a clear message instead of a fake result. */
export const notAvailable = async (): Promise<never> => {
  throw new ApiError(501, 'not_available', 'The API does not have this yet.', 'errors.notAvailable')
}
