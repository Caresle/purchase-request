import axios, { AxiosError, type AxiosInstance } from 'axios'
import type { ApiClient, TokenSource } from '../client'
import { ApiError, type ApiErrorCode } from '../errors'

/**
 * Talks to the FastAPI backend. Not used until the backend exists (VITE_API_MODE=http);
 * the endpoint paths below are the contract the backend should implement.
 */
export function createHttpClient(baseURL: string, getToken: TokenSource): ApiClient {
  const http: AxiosInstance = axios.create({ baseURL, timeout: 15_000 })

  http.interceptors.request.use((config) => {
    const token = getToken()
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
  })

  http.interceptors.response.use(undefined, (e: AxiosError<{ code?: ApiErrorCode; detail?: string; key?: string; params?: Record<string, string> }>) => {
    if (!e.response) throw new ApiError(0, 'network', 'Cannot reach the server.', 'errors.network')
    const { status, data } = e.response
    const fallback: ApiErrorCode =
      status === 401 ? 'unauthenticated' : status === 403 ? 'forbidden' : status === 404 ? 'not_found' : status === 409 ? 'conflict' : 'validation'
    // The backend can send a translation key (and params) so messages show in the user's language.
    throw new ApiError(status, data?.code ?? fallback, data?.detail ?? e.message, data?.key, data?.params)
  })

  const get = async <T>(url: string, params?: object) => (await http.get<T>(url, { params })).data
  const post = async <T>(url: string, body?: unknown) => (await http.post<T>(url, body)).data
  const patch = async <T>(url: string, body?: unknown) => (await http.patch<T>(url, body)).data
  const put = async <T>(url: string, body?: unknown) => (await http.put<T>(url, body)).data

  return {
    auth: {
      login: (email, password) => post('/auth/login', { email, password }),
      me: () => get('/auth/me'),
      demoAccounts: () => get('/auth/demo-accounts'),
    },
    requests: {
      list: (q) => get('/requests', q),
      get: (id) => get(`/requests/${id}`),
      create: (input, submit) => post('/requests', { ...input, submit }),
      act: (id, action, comment) => post(`/requests/${id}/actions/${action}`, { comment }),
      inbox: () => get('/inbox'),
      dashboard: () => get('/dashboard'),
    },
    users: {
      list: () => get('/users'),
      whoCan: (permission) => get('/users/who-can', { permission }),
      create: (input) => post('/users', input),
      setRole: (id, roleId) => patch(`/users/${id}`, { roleId }),
      setActive: (id, active) => patch(`/users/${id}`, { active }),
    },
    roles: {
      list: () => get('/roles'),
      create: (name) => post('/roles', { name }),
      setPermission: (roleId, permission, on) => put(`/roles/${roleId}/permissions/${permission}`, { on }),
    },
    settings: {
      get: () => get('/settings'),
      update: (body) => patch('/settings', body),
      resetSampleData: async () => {
        throw new ApiError(404, 'not_found', 'Resetting sample data only works in mock mode.', 'errors.mockOnly')
      },
    },
    erp: {
      vendors: () => get('/erp/vendors'),
      items: () => get('/erp/items'),
      sync: () => post('/erp/sync'),
    },
  }
}
