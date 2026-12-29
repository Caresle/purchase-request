import axios, { type AxiosInstance } from 'axios'
import type { ApiClient, TokenSource } from '../client'
import { notAvailable, toApiError } from './errors'
import {
  toDepartment,
  toRole,
  toSession,
  toUser,
  toVendor,
  type DepartmentRow,
  type RoleRow,
  type UserRow,
  type VendorRow,
} from './mappers'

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
  const put = async <T>(url: string, body?: unknown) => (await http.put<T>(url, body)).data
  const del = async <T>(url: string) => (await http.delete<T>(url)).data

  const getUser = async (id: string) => toUser(await get<UserRow>(`/users/${id}`))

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
      list: async () => (await get<UserRow[]>('/users/')).map(toUser),
      whoCan: (permission) => get('/users/who-can', { permission }),
      create: async ({ name, email, password, roleId }) => {
        const { user_id } = await post<{ user_id: number }>('/users/', {
          username: name,
          email,
          password,
          role_id: Number(roleId),
        })
        return getUser(String(user_id))
      },
      setRole: async (id, roleId) => {
        // The API updates the whole user, so the other fields are sent as they are
        const user = await getUser(id)
        await put(`/users/${id}`, { username: user.name, email: user.email, role_id: Number(roleId) })
        return { ...user, roleId }
      },
      setActive: async (id, active) => {
        // Inactive users are not in the list, and there is no endpoint to bring them back
        if (active) return notAvailable()
        const user = await getUser(id)
        await del(`/users/${id}`)
        return { ...user, active }
      },
    },
    departments: {
      list: async () => (await get<DepartmentRow[]>('/departments/')).map(toDepartment),
    },
    vendors: {
      list: async () => (await get<VendorRow[]>('/vendors/')).map(toVendor),
    },
    roles: {
      list: async () => (await get<RoleRow[]>('/roles/')).map(toRole),
      create: notAvailable,
      setPermission: notAvailable,
    },
    settings: {
      get: notAvailable,
      update: notAvailable,
      resetSampleData: notAvailable,
    },
    erp: {
      items: async () => [], // no catalog in the API: the items are typed by hand
      sync: notAvailable,
    },
  }
}
