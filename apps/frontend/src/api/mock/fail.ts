import { en } from '@/i18n/locales/en'
import { ApiError, type ApiErrorCode } from '../errors'

/** Looks up a dotted key in the English strings and fills {{params}}: the English log message. */
export function english(key: string, params: Record<string, string> = {}): string {
  const text = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], en)
  return typeof text === 'string' ? text.replace(/\{\{(\w+)\}\}/g, (_, p: string) => params[p] ?? '') : key
}

/** Builds the error the mock server throws, with a translation key for the UI. */
export const fail = (status: number, code: ApiErrorCode, key: string, params?: Record<string, string>) =>
  new ApiError(status, code, english(key, params), key, params)
