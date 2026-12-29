export type ApiErrorCode =
  | 'unauthenticated'
  | 'invalid_credentials'
  | 'account_inactive'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'validation'
  | 'comment_required'
  | 'network'
  | 'server'
  | 'not_available'

/**
 * The one error shape components deal with, whatever the transport. `key` and `params` let the UI
 * show the message in the user's language; `message` stays in English for logs.
 */
export class ApiError extends Error {
  readonly status: number
  readonly code: ApiErrorCode
  readonly key?: string
  readonly params?: Record<string, string>
  constructor(status: number, code: ApiErrorCode, message: string, key?: string, params?: Record<string, string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.key = key
    this.params = params
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError
