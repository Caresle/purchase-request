import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { toast } from 'sonner'
import { api, errorMessage } from '@/api'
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
import { useSessionStore } from '@/stores/session'

/** Query keys in one place, so invalidation stays consistent. */
export const qk = {
  me: ['me'] as const,
  demo: ['demo-accounts'] as const,
  requests: (q: RequestQuery) => ['requests', 'list', q] as const,
  request: (id: string) => ['requests', 'detail', id] as const,
  inbox: ['requests', 'inbox'] as const,
  dashboard: ['requests', 'dashboard'] as const,
  whoCan: (p: Permission) => ['users', 'who-can', p] as const,
  users: ['users', 'list'] as const,
  roles: ['roles'] as const,
  settings: ['settings'] as const,
  vendors: ['erp', 'vendors'] as const,
  items: ['erp', 'items'] as const,
}

const hasApproved = (rs: PurchaseRequest[] | undefined) => !!rs?.some((r) => r.status === 'approved')
/** While a request is being sent to the ERP, poll so the UI sees the result. */
const ERP_POLL_MS = 800

/** Everything server-side may have changed: refetch it all (cheap with the mock). */
export const refreshAll = (qc: QueryClient) => qc.invalidateQueries()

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
      toast(`Signed in as ${s.user.name}`)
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

export const useRequests = (q: RequestQuery) =>
  useQuery({
    queryKey: qk.requests(q),
    queryFn: () => api.requests.list(q),
    placeholderData: keepPreviousData,
    refetchInterval: (query) => (hasApproved(query.state.data?.items) ? ERP_POLL_MS : false),
  })

export const useRequest = (id: string) =>
  useQuery({
    queryKey: qk.request(id),
    queryFn: () => api.requests.get(id),
    refetchInterval: (query) => (query.state.data?.status === 'approved' ? ERP_POLL_MS : false),
  })

export const useInbox = () =>
  useQuery({
    queryKey: qk.inbox,
    queryFn: api.requests.inbox,
    refetchInterval: (query) => (hasApproved(query.state.data) ? ERP_POLL_MS : false),
  })

export const useDashboard = () =>
  useQuery({
    queryKey: qk.dashboard,
    queryFn: api.requests.dashboard,
    refetchInterval: (query) => (query.state.data?.byStatus.some((s) => s.status === 'approved') ? ERP_POLL_MS : false),
  })

export const useWhoCan = (p: Permission, enabled = true) =>
  useQuery({ queryKey: qk.whoCan(p), queryFn: () => api.users.whoCan(p), enabled })

/** After an approval, wait for the ERP answer and announce it, whatever page is open. */
async function watchErp(qc: QueryClient, id: string) {
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, ERP_POLL_MS))
    const r = await api.requests.get(id).catch(() => null)
    if (!r || r.status === 'approved') continue
    await refreshAll(qc)
    if (r.status === 'sent') toast.success(`${r.id}: ${r.poNumber} created in Mock ERP`)
    else if (r.status === 'failed') toast.error(`${r.id}: ERP sync failed`)
    return
  }
}

const ACTION_TOAST: Partial<Record<RequestAction, (r: PurchaseRequest) => string>> = {
  submit: (r) => `${r.id} sent for manager approval`,
  approve: (r) => (r.status === 'director' ? `${r.id} moved to director approval` : `${r.id} approved · sending to ERP`),
  hold: (r) => `${r.id} on hold`,
  reject: (r) => `${r.id} rejected`,
  answer: (r) => `${r.id} sent back for review`,
  resume: (r) => `${r.id} back in review`,
  retry: (r) => `Retrying ${r.id}`,
  copy: (r) => `${r.id} created as a draft`,
}

export function useRequestAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; action: RequestAction; comment?: string }) =>
      api.requests.act(v.id, v.action, v.comment),
    onSuccess: async (r, v) => {
      await refreshAll(qc)
      toast(r ? (ACTION_TOAST[v.action]?.(r) ?? 'Done') : `${v.id} deleted`)
      if (r?.status === 'approved') void watchErp(qc, r.id)
    },
    onError: (e) => toast.error(errorMessage(e)),
  })
}

export function useCreateRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { input: NewRequestInput; submit: boolean }) => api.requests.create(v.input, v.submit),
    onSuccess: async (r, v) => {
      await refreshAll(qc)
      toast(v.submit ? `${r.id} sent for manager approval` : `${r.id} saved as a draft`)
    },
  })
}

// ---- ERP catalog --------------------------------------------------------------

export const useVendors = () => useQuery({ queryKey: qk.vendors, queryFn: api.erp.vendors, staleTime: 5 * 60_000 })
export const useCatalog = () => useQuery({ queryKey: qk.items, queryFn: api.erp.items, staleTime: 5 * 60_000 })

// ---- Admin --------------------------------------------------------------------

export const useUsers = () => useQuery({ queryKey: qk.users, queryFn: api.users.list })
export const useRoles = () => useQuery({ queryKey: qk.roles, queryFn: api.roles.list })
export const useSettings = () => useQuery({ queryKey: qk.settings, queryFn: api.settings.get })

/** Shared shape for admin mutations: refetch everything, toast the result, toast errors. */
function useAdminMutation<V, R>(fn: (v: V) => Promise<R>, message: (r: R, v: V) => string, toastErrors = true) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: async (r, v) => {
      await refreshAll(qc)
      const m = message(r, v)
      if (m) toast(m)
    },
    onError: toastErrors ? (e) => toast.error(errorMessage(e)) : undefined,
  })
}

export const useCreateUser = () =>
  useAdminMutation((v: NewUserInput) => api.users.create(v), (u) => `${u.name} added · they can sign in now`, false)

export const useSetUserRole = () =>
  useAdminMutation(
    (v: { userId: string; roleId: string; roleName: string }) => api.users.setRole(v.userId, v.roleId),
    (u, v) => `${u.name} is now ${v.roleName}`,
  )

export const useSetUserActive = () =>
  useAdminMutation(
    (v: { userId: string; active: boolean }) => api.users.setActive(v.userId, v.active),
    (u) => `${u.name} ${u.active ? 'reactivated' : 'deactivated'}`,
  )

export const useCreateRole = () =>
  useAdminMutation((name: string) => api.roles.create(name), (r) => `Role “${r.name}” created`)

export const useSetPermission = () =>
  useAdminMutation(
    (v: { roleId: string; permission: Permission; on: boolean }) => api.roles.setPermission(v.roleId, v.permission, v.on),
    (r, v) => `${r.name}: permission ${v.on ? 'added' : 'removed'}`,
  )

export const useUpdateSettings = () =>
  useAdminMutation(
    (patch: Partial<Settings>) => api.settings.update(patch),
    (s, patch) =>
      patch.approvalLimit !== undefined
        ? `Director approval now needed above ${formatMXN(s.approvalLimit)}`
        : patch.simulateErpFailure === undefined
          ? ''
          : patch.simulateErpFailure
            ? 'ERP failures on: approvals will fail to sync'
            : 'ERP failures off',
  )

export const useSyncErp = () =>
  useAdminMutation(() => api.erp.sync(), (r) => `Synced ${r.vendors} vendors and ${r.items} items from Mock ERP`)

export const useResetSampleData = () => useAdminMutation(() => api.settings.resetSampleData(), () => 'All sample data reset')
