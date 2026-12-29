import axios, { type AxiosInstance } from 'axios'
import type { ApiClient, TokenSource } from '../client'
import { notAvailable, toApiError } from './errors'
import { toSession, type UserRow } from './mappers'

/** Talks to the Flask API in apps/api. */
export function createHttpClient(baseURL: string, getToken: TokenSource): ApiClient {
  const http: AxiosInstance = axios.create({ baseURL, timeout: 15_000 })

  http.interceptors.request.use((config) => {
    const token = getToken()
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
  })
  http.interceptors.response.use(undefined, (e) => {
    throw toApiError(e)
  })

  // The collection routes end in "/": without it Flask answers with a redirect
  const get = async <T>(url: string, params?: object) => (await http.get<T>(url, { params })).data
  const post = async <T>(url: string, body?: unknown) => (await http.post<T>(url, body)).data

  return {
    auth: {
      login: async (email, password) => {
        const { token, user } = await post<{ token: string; user: UserRow }>('/auth/login', { email, password })
        return toSession(token, user)
      },
      me: async () => toSession(getToken() ?? '', await get<UserRow>('/auth/me')),
      demoAccounts: async () => [],
    },
    requests: {
      list: notAvailable,
      get: notAvailable,
      create: notAvailable,
      act: notAvailable,
      inbox: notAvailable,
      dashboard: notAvailable,
    },
    users: {
      list: notAvailable,
      whoCan: notAvailable,
      create: notAvailable,
      setRole: notAvailable,
      setActive: notAvailable,
    },
    roles: {
      list: notAvailable,
      create: notAvailable,
      setPermission: notAvailable,
    },
    settings: {
      get: notAvailable,
      update: notAvailable,
      resetSampleData: notAvailable,
    },
    erp: {
      vendors: notAvailable,
      items: notAvailable,
      sync: notAvailable,
    },
  }
}
