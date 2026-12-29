import { queryOptions, useMutation, useQuery, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query'
import { useCallback } from 'react'
import { toast } from 'sonner'
import { api, isApiError, isMock } from '@/api'
import type {
  NewRequestInput,
  NewUserInput,
  Permission,
  PurchaseRequest,
  RequestAction,
  RequestQuery,
  Settings,
} from '@/api/types'
import { formatMXN } from '@/domain/money'
import { toDashboard, toPage } from '@/domain/reports'
import i18n from '@/i18n'
import { translateError } from '@/i18n/labels'
import { useSessionStore } from '@/stores/session'
import { useActor } from './useActor'

/** Toasts fire outside React, so they use the i18n instance directly, in the current language. */
const t = i18n.t.bind(i18n)

/** Query keys in one place, so invalidation stays consistent. */
export const qk = {
  me: ['me'] as const,
  demo: ['demo-accounts'] as const,
  allRequests: ['requests'] as const,
  requests: ['requests', 'list'] as const,
  request: (id: string) => ['requests', 'detail', id] as const,
  allUsers: ['users'] as const,
  whoCan: (p: Permission) => ['users', 'who-can', p] as const,
  users: ['users', 'list'] as const,
  departments: ['departments'] as const,
  roles: ['roles'] as const,
  settings: ['settings'] as const,
  vendors: ['vendors'] as const,
  items: ['erp', 'items'] as const,
}

/**
 * While a request is being sent to the ERP, poll so the UI sees the result. Only the mock has an ERP:
 * with the real API an approved request stays approved, and this would never stop.
 */
const ERP_POLL_MS = 800
const pollErp = (...rs: PurchaseRequest[]) => (isMock && rs.some((r) => r.status === 'approved') ? ERP_POLL_MS : false)

/** Refetches what a mutation changed: every query under that key, or all of them without one. */
const refresh = (qc: QueryClient, queryKey?: QueryKey) => qc.invalidateQueries({ queryKey })

// ---- Auth ---------------------------------------------------------------------

export function useMe() {
  const token = useSessionStore((s) => s.token)
  const setSession = useSessionStore((s) => s.setSession)
  return useQuery({
    queryKey: qk.me,
    enabled: !!token,
    queryFn: async () => {
      const s = await api.auth.me()
      setSession(s)
      return s
    },
  })
}

export const useDemoAccounts = () => useQuery({ queryKey: qk.demo, queryFn: api.auth.demoAccounts })

export function useLogin() {
  const qc = useQueryClient()
  const signIn = useSessionStore((s) => s.signIn)
  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) => api.auth.login(email, password),
    onSuccess: (s) => {
      qc.clear()
      signIn(s)
      qc.setQueryData(qk.me, s)
      toast(t('login.signedInAs', { name: s.user.name }))
    },
  })
}

export function useSignOut() {
  const qc = useQueryClient()
  const signOut = useSessionStore((s) => s.signOut)
  return useCallback(() => {
    signOut()
    qc.clear()
  }, [qc, signOut])
}

// ---- Requests -----------------------------------------------------------------

/** One query for the list and the home page: searching or changing the page doesn't call the API again. */
const requestsQuery = queryOptions({
  queryKey: qk.requests,
  queryFn: api.requests.list,
  refetchInterval: (query) => pollErp(...(query.state.data ?? [])),
})

export const useRequests = (q: RequestQuery) => useQuery({ ...requestsQuery, select: (rs) => toPage(rs, q) })

export function useDashboard() {
  const actor = useActor()!
  return useQuery({ ...requestsQuery, select: (rs) => toDashboard(rs, actor) })
}

export const useRequest = (id: string) =>
  useQuery({
    queryKey: qk.request(id),
    queryFn: () => api.requests.get(id),
    refetchInterval: (query) => (query.state.data ? pollErp(query.state.data) : false),
  })

export const useWhoCan = (p: Permission, enabled = true) =>
  useQuery({ queryKey: qk.whoCan(p), queryFn: () => api.users.whoCan(p), enabled })

/** After an approval, wait for the ERP answer and announce it, whatever page is open. */
async function watchErp(qc: QueryClient, id: string) {
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, ERP_POLL_MS))
    const r = await api.requests.get(id).catch(() => null)
    if (!r || r.status === 'approved') continue
    await refresh(qc, qk.allRequests)
    if (r.status === 'sent') toast.success(t('actions.toasts.poCreated', { id: r.id, po: r.poNumber ?? '' }))
    else if (r.status === 'failed') toast.error(t('actions.toasts.erpFailed', { id: r.id }))
    return
  }
}

function actionToast(action: RequestAction, r: PurchaseRequest | null, id: string): string {
  if (!r) return t('actions.toasts.delete', { id })
  if (action === 'approve') return t(r.status === 'director' ? 'actions.toasts.approveDirector' : 'actions.toasts.approve', { id: r.id })
  if (action === 'delete') return t('actions.toasts.delete', { id })
  return t(`actions.toasts.${action}`, { id: r.id })
}

export function useRequestAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; action: RequestAction; comment?: string }) =>
      api.requests.act(v.id, v.action, v.comment),
    onSuccess: async (r, v) => {
      await refresh(qc, qk.allRequests)
      toast(actionToast(v.action, r, v.id))
      if (isMock && r?.status === 'approved') void watchErp(qc, r.id)
    },
    onError: (e) => {
      toast.error(translateError(e))
      // Someone else changed it first: show how it is now
      if (isApiError(e) && (e.status === 404 || e.status === 409)) void refresh(qc, qk.allRequests)
    },
  })
}

/** Creates a request, or saves the changes of a draft when there is an id. The form shows the errors. */
export function useSaveRequest(id?: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { input: NewRequestInput; submit: boolean }) =>
      id ? api.requests.update(id, v.input, v.submit) : api.requests.create(v.input, v.submit),
    onSuccess: async (r, v) => {
      await refresh(qc, qk.allRequests)
      if (!v.submit) toast(t('actions.toasts.draftSaved', { id: r.id }))
      else if (r.status === 'draft') toast.error(t('actions.toasts.submitFailed', { id: r.id }))
      else toast(t('actions.toasts.submit', { id: r.id }))
    },
  })
}

// ---- Departments --------------------------------------------------------------

export const useDepartments = () =>
  useQuery({ queryKey: qk.departments, queryFn: api.departments.list, staleTime: 5 * 60_000 })

// ---- Vendors ------------------------------------------------------------------

export const useVendors = () => useQuery({ queryKey: qk.vendors, queryFn: api.vendors.list, staleTime: 5 * 60_000 })

// ---- ERP catalog --------------------------------------------------------------

export const useCatalog = () => useQuery({ queryKey: qk.items, queryFn: api.erp.items, staleTime: 5 * 60_000 })

// ---- Admin --------------------------------------------------------------------

export const useUsers = () => useQuery({ queryKey: qk.users, queryFn: api.users.list })
export const useRoles = () => useQuery({ queryKey: qk.roles, queryFn: api.roles.list })
export const useSettings = () => useQuery({ queryKey: qk.settings, queryFn: api.settings.get })

interface AdminMutationOptions {
  /** What to refetch after it. Everything by default: a role or a setting can change any page. */
  refetch?: QueryKey
  /** False when the form shows the error itself. */
  toastErrors?: boolean
}

/** Shared shape for admin mutations: refetch, toast the result, toast errors. */
function useAdminMutation<V, R>(
  fn: (v: V) => Promise<R>,
  message: (r: R, v: V) => string,
  { refetch, toastErrors = true }: AdminMutationOptions = {},
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: async (r, v) => {
      await refresh(qc, refetch)
      const m = message(r, v)
      if (m) toast(m)
    },
    onError: toastErrors ? (e) => toast.error(translateError(e)) : undefined,
  })
}

export const useCreateUser = () =>
  useAdminMutation((v: NewUserInput) => api.users.create(v), (u) => t('users.toasts.added', { name: u.name }), {
    refetch: qk.allUsers,
    toastErrors: false,
  })

export const useSetUserRole = () =>
  useAdminMutation(
    (v: { userId: string; roleId: string; roleName: string }) => api.users.setRole(v.userId, v.roleId),
    (u, v) => t('users.toasts.roleChanged', { name: u.name, role: v.roleName }),
    { refetch: qk.allUsers },
  )

export const useSetUserActive = () =>
  useAdminMutation(
    (v: { userId: string; active: boolean }) => api.users.setActive(v.userId, v.active),
    (u) => t(u.active ? 'users.toasts.reactivated' : 'users.toasts.deactivated', { name: u.name }),
    { refetch: qk.allUsers },
  )

export const useCreateRole = () =>
  useAdminMutation((name: string) => api.roles.create(name), (r) => t('roles.toasts.created', { name: r.name }))

export const useSetPermission = () =>
  useAdminMutation(
    (v: { roleId: string; permission: Permission; on: boolean; roleName: string }) =>
      api.roles.setPermission(v.roleId, v.permission, v.on),
    (_r, v) => t(v.on ? 'roles.toasts.added' : 'roles.toasts.removed', { role: v.roleName }),
  )

export const useUpdateSettings = () =>
  useAdminMutation(
    (patch: Partial<Settings>) => api.settings.update(patch),
    (s, patch) =>
      patch.approvalLimit !== undefined
        ? t('settings.toasts.limit', { limit: formatMXN(s.approvalLimit) })
        : patch.simulateErpFailure === undefined
          ? ''
          : t(patch.simulateErpFailure ? 'settings.toasts.failOn' : 'settings.toasts.failOff'),
  )

export const useSyncErp = () =>
  useAdminMutation(() => api.erp.sync(), (r) => t('settings.toasts.synced', { vendors: String(r.vendors), items: String(r.items) }))

export const useResetSampleData = () => useAdminMutation(() => api.settings.resetSampleData(), () => t('settings.toasts.reset'))
