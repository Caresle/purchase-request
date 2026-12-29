import axios, { type AxiosInstance } from 'axios'
import type { ApiClient, TokenSource } from '../client'
import { ApiError } from '../errors'
import type { RequestAction, RequestStatus } from '../types'
import { notAvailable, toApiError } from './errors'
import {
  requestId,
  toDepartment,
  toRequest,
  toRequestBody,
  toRole,
  toSession,
  toUser,
  toVendor,
  type DepartmentRow,
  type RequestRow,
  type RoleRow,
  type UserRow,
  type VendorRow,
} from './mappers'

/** Approving over the limit is also "approved": the API changes it to "director". */
const NEW_STATUS: Record<Exclude<RequestAction, 'delete' | 'copy' | 'answer' | 'resume'>, RequestStatus> = {
  submit: 'submitted',
  approve: 'approved',
  hold: 'hold',
  reject: 'rejected',
  retry: 'approved',
}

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

  /** "PR-12" -> /requests/12 */
  const requestUrl = (id: string) => {
    const n = /^PR-(\d+)$/i.exec(id)?.[1]
    if (!n) throw new ApiError(404, 'not_found', 'Request not found', 'errors.requestNotFound', { id })
    return `/requests/${n}`
  }
  const getRequest = async (id: string) => toRequest(await get<RequestRow>(requestUrl(id)))
  const setStatus = (id: string, status: RequestStatus) => put(`${requestUrl(id)}/status`, { status })
  const getUser = async (id: string) => toUser(await get<UserRow>(`/users/${id}`))

  const client: ApiClient = {
    auth: {
      login: async (email, password) => {
        const { token, user } = await post<{ token: string; user: UserRow }>('/auth/login', { email, password })
        return toSession(token, user)
      },
      me: async () => toSession(getToken() ?? '', await get<UserRow>('/auth/me')),
      demoAccounts: async () => [],
    },
    requests: {
      list: async () => (await get<RequestRow[]>('/requests/')).map(toRequest),
      get: getRequest,
      create: async (input, submit) => {
        const { request_id } = await post<{ request_id: number }>('/requests/', toRequestBody(input))
        const id = requestId(request_id)
        // Already saved: failing here would make the user send it again and duplicate it
        if (submit) await setStatus(id, 'submitted').catch(() => null)
        return getRequest(id)
      },
      update: async (id, input, submit) => {
        await put(requestUrl(id), toRequestBody(input))
        if (submit) await setStatus(id, 'submitted')
        return getRequest(id)
      },
      act: async (id, action) => {
        switch (action) {
          case 'delete':
            await del(requestUrl(id))
            return null
          case 'copy': {
            const r = await getRequest(id)
            return client.requests.create({ ...r, title: `${r.title.slice(0, 248)} (copy)` }, false)
          }
          case 'answer':
          case 'resume':
            // Back to the review step it was in
            await setStatus(id, (await getRequest(id)).stage ?? 'submitted')
            break
          default:
            await setStatus(id, NEW_STATUS[action])
        }
        return getRequest(id)
      },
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
      // Not in the API yet. The limit is the default of p_pr_status_request.
      get: async () => ({ approvalLimit: 50_000, erpAdapter: 'mock', simulateErpFailure: false }),
      update: notAvailable,
      resetSampleData: notAvailable,
    },
    erp: {
      items: async () => [], // no catalog in the API: the items are typed by hand
      sync: notAvailable,
    },
  }
  return client
}
