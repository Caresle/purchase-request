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

/** The one error shape components deal with, whatever the transport. */
export class ApiError extends Error {
  readonly status: number
  readonly code: ApiErrorCode
  constructor(status: number, code: ApiErrorCode, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError

export const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : 'Something went wrong. Please try again.'
