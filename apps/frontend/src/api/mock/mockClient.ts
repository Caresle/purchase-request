import { ZodError } from 'zod'
import { requestTotal } from '@/domain/money'
import { can, isLockedPermission, toActor, togglePermission, whoCan, type Actor } from '@/domain/permissions'
import {
  assertAllowed,
  canView,
  completeErp,
  isInInbox,
  lastActivity,
  matchesFilter,
  transition,
  WorkflowError,
  type WorkflowContext,
} from '@/domain/workflow'
import type { ApiClient, TokenSource } from '../client'
import { ApiError } from '../errors'
import { draftRequestSchema, firstIssue, newUserSchema, roleNameSchema, settingsSchema, submitRequestSchema } from '../schemas'
import {
  DEPARTMENTS,
  REQUEST_STATUSES,
  type DashboardStats,
  type Permission,
  type PurchaseRequest,
  type Role,
  type StatusFilter,
  type User,
} from '../types'
import { clone, createDb, type MockDb } from './db'
import { ErpError, MockErp } from './erp/MockErp'
import { issueToken, verifyToken } from './token'

export interface MockClientOptions {
  getToken: TokenSource
  /** Simulated network latency per call. */
  latencyMs?: number
  /** Time the Mock ERP takes to answer after an approval (the mockup uses 1.4 s). */
  erpDelayMs?: number
  now?: () => Date
}

export interface MockClient extends ApiClient {
  /** Resolves once every pending ERP call has finished. For tests. */
  idle(): Promise<void>
  /** Direct access to the state. For tests only; components never import it. */
  readonly db: MockDb
}

const STATUS_FILTERS: StatusFilter[] = ['all', 'draft', 'wait', 'hold', 'rejected', 'sent', 'failed']
const sleep = (ms: number) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve())

export function createMockClient(opts: MockClientOptions): MockClient {
  const latency = opts.latencyMs ?? 150
  const erpDelay = opts.erpDelayMs ?? 1400
  const now = opts.now ?? (() => new Date())

  let db = createDb(now().getTime())
  let erp = makeErp(db)
  const pending = new Set<Promise<void>>()

  function makeErp(d: MockDb) {
    return new MockErp({ vendors: d.vendors, items: d.catalog, shouldFail: () => d.settings.simulateErpFailure })
  }

  const ctx = (): WorkflowContext => ({ approvalLimit: db.settings.approvalLimit, now })

  /** Runs a handler like a server would: latency, auth, error mapping, copied results. */
  async function handle<T>(fn: () => T | Promise<T>): Promise<T> {
    await sleep(latency)
    try {
      return clone(await fn())
    } catch (e) {
      if (e instanceof WorkflowError) {
        throw new ApiError(e.code === 'forbidden' ? 403 : 422, e.code === 'invalid' ? 'validation' : e.code, e.message)
      }
      if (e instanceof ZodError) throw new ApiError(422, 'validation', firstIssue(e))
      throw e
    }
  }

  async function currentActor(permission?: Permission): Promise<Actor> {
    const userId = await verifyToken(opts.getToken())
    const user = db.users.find((u) => u.id === userId)
    if (!user || !user.active) throw new ApiError(401, 'unauthenticated', 'Your session has ended. Please sign in again.')
    const actor = toActor(user, db.roles)
    if (permission && !can(actor, permission)) {
      throw new ApiError(403, 'forbidden', "You don't have permission to do that.")
    }
    return actor
  }

  const roleOf = (u: User) => db.roles.find((r) => r.id === u.roleId) ?? null

  function findRequest(id: string, actor: Actor): PurchaseRequest {
    const r = db.requests.find((x) => x.id === id)
    // Hidden requests answer 404, so their IDs don't leak.
    if (!r || !canView(r, actor)) throw new ApiError(404, 'not_found', `Request ${id} was not found.`)
    return r
  }

  function save(r: PurchaseRequest) {
    db.requests = db.requests.map((x) => (x.id === r.id ? r : x))
  }

  const visible = (actor: Actor) => db.requests.filter((r) => canView(r, actor))

  /** Sends an approved request to the ERP after a delay, like a background job on the server. */
  function queueErp(id: string) {
    const job = (async () => {
      await sleep(erpDelay)
      const current = db.requests.find((r) => r.id === id)
      if (!current || current.status !== 'approved') return
      try {
        const order = await erp.create_purchase_order(current)
        save(completeErp(current, { ok: true, order }, ctx()))
      } catch (e) {
        const err = e instanceof ErpError ? e : new ErpError(`Mock ERP: ${String(e)}`, 'Unexpected ERP error.')
        save(completeErp(current, { ok: false, error: err.message, note: err.note }, ctx()))
      }
    })()
    pending.add(job)
    void job.finally(() => pending.delete(job))
  }

  function nextRequestId() {
    return `PR-${db.nextRequestNumber++}`
  }

  function history(actor: Actor, action: string, note = '') {
    return { at: now().toISOString(), actorId: actor.user.id, actorName: actor.user.name, action, note }
  }

  const client: MockClient = {
    get db() {
      return db
    },
    async idle() {
      while (pending.size) await Promise.all([...pending])
    },

    auth: {
      login: (email, _password) =>
        handle(async () => {
          // Mock mode: any password works.
          const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase())
          if (!user) throw new ApiError(401, 'invalid_credentials', 'No account with that email.')
          if (!user.active) {
            throw new ApiError(403, 'account_inactive', `${user.name}'s account is deactivated. Ask your system admin.`)
          }
          user.lastSignInAt = now().toISOString()
          return { token: await issueToken(user), user, role: roleOf(user) }
        }),
      me: () =>
        handle(async () => {
          const actor = await currentActor()
          return { token: opts.getToken()!, user: actor.user, role: roleOf(actor.user) }
        }),
      demoAccounts: () => handle(() => db.users.map((user) => ({ user, roleName: roleOf(user)?.name ?? null }))),
    },

    requests: {
      list: (q = {}) =>
        handle(async () => {
          const actor = await currentActor()
          const mine = visible(actor)
          const search = (q.search ?? '').trim().toLowerCase()
          const status = q.status ?? 'all'
          const perPage = q.perPage ?? 5
          const matches = mine
            .filter((r) => matchesFilter(r, status))
            .filter(
              (r) =>
                !search ||
                `${r.id} ${r.title} ${r.vendorName} ${r.requesterName}`.toLowerCase().includes(search),
            )
            .sort((a, b) => lastActivity(b).localeCompare(lastActivity(a)))
          const pageCount = Math.max(1, Math.ceil(matches.length / perPage))
          const page = Math.min(Math.max(1, q.page ?? 1), pageCount)
          const counts = Object.fromEntries(
            STATUS_FILTERS.map((f) => [f, mine.filter((r) => matchesFilter(r, f)).length]),
          ) as Record<StatusFilter, number>
          return {
            items: matches.slice((page - 1) * perPage, page * perPage),
            total: matches.length,
            page,
            perPage,
            pageCount,
            counts,
          }
        }),

      get: (id) => handle(async () => findRequest(id, await currentActor())),

      create: (input, submit) =>
        handle(async () => {
          const actor = await currentActor('create_request')
          const data = submit ? submitRequestSchema.parse(input) : draftRequestSchema.parse(input)
          const vendor = data.vendorId ? db.vendors.find((v) => v.id === data.vendorId) : null
          if (data.vendorId && !vendor) throw new ApiError(422, 'validation', 'Choose a vendor from the list.')
          const r: PurchaseRequest = {
            id: nextRequestId(),
            title: data.title,
            department: data.department,
            requesterId: actor.user.id,
            requesterName: actor.user.name,
            vendorId: vendor?.id ?? null,
            vendorName: vendor?.name ?? '—',
            neededBy: data.neededBy || null,
            justification: data.justification,
            lines: data.lines.filter((l) => l.description),
            status: 'draft',
            stage: null,
            poNumber: null,
            erpError: null,
            history: [history(actor, 'Created draft')],
          }
          db.requests = [r, ...db.requests]
          if (!submit) return r
          const submitted = transition(r, 'submit', actor, ctx()).request
          save(submitted)
          return submitted
        }),

      act: (id, action, comment) =>
        handle(async () => {
          const actor = await currentActor()
          const r = findRequest(id, actor)
          if (action === 'delete') {
            assertAllowed(r, action, actor)
            db.requests = db.requests.filter((x) => x.id !== id)
            return null
          }
          if (action === 'copy') {
            assertAllowed(r, action, actor)
            const copy: PurchaseRequest = {
              ...clone(r),
              id: nextRequestId(),
              title: `${r.title} (copy)`,
              status: 'draft',
              stage: null,
              poNumber: null,
              erpError: null,
              history: [history(actor, 'Created draft', `Copied from ${r.id}`)],
            }
            db.requests = [copy, ...db.requests]
            return copy
          }
          const { request, sendToErp } = transition(r, action, actor, ctx(), comment)
          save(request)
          if (sendToErp) queueErp(request.id)
          return request
        }),

      inbox: () =>
        handle(async () => {
          const actor = await currentActor()
          return db.requests.filter((r) => isInInbox(r, actor))
        }),

      dashboard: () =>
        handle(async (): Promise<DashboardStats> => {
          const actor = await currentActor()
          const R = visible(actor)
          const sent = R.filter((r) => r.status === 'sent' || r.status === 'approved')
          return {
            waiting: R.filter((r) => r.status === 'submitted' || r.status === 'director').length,
            onHold: R.filter((r) => r.status === 'hold').length,
            sentCount: sent.length,
            sentTotal: sent.reduce((a, r) => a + requestTotal(r), 0),
            erpIssues: R.filter((r) => r.status === 'failed').length,
            inboxCount: db.requests.filter((r) => isInInbox(r, actor)).length,
            byStatus: REQUEST_STATUSES.map((status) => ({ status, count: R.filter((r) => r.status === status).length })).filter(
              (x) => x.count > 0,
            ),
            spendingByDepartment: DEPARTMENTS.map((department) => ({
              department,
              total: sent.filter((r) => r.department === department).reduce((a, r) => a + requestTotal(r), 0),
            }))
              .filter((x) => x.total > 0)
              .sort((a, b) => b.total - a.total),
            recentActivity: R.flatMap((r) => r.history.map((h) => ({ ...h, requestId: r.id })))
              .sort((a, b) => b.at.localeCompare(a.at))
              .slice(0, 7),
          }
        }),
    },

    users: {
      list: () =>
        handle(async () => {
          await currentActor('manage_users')
          return db.users
        }),
      whoCan: (permission) =>
        handle(async () => {
          await currentActor()
          return whoCan(permission, db.users, db.roles).map((u) => u.name)
        }),
      create: (input) =>
        handle(async () => {
          await currentActor('manage_users')
          const data = newUserSchema.parse(input)
          if (db.users.some((u) => u.email.toLowerCase() === data.email)) {
            throw new ApiError(409, 'conflict', 'A user with that email already exists.')
          }
          if (!db.roles.some((r) => r.id === data.roleId)) throw new ApiError(422, 'validation', 'Choose a role.')
          const user: User = { id: `u${db.nextUserNumber++}`, ...data, active: true, lastSignInAt: null }
          db.users = [...db.users, user]
          return user
        }),
      setRole: (userId, roleId) =>
        handle(async () => {
          const actor = await currentActor('manage_users')
          if (userId === actor.user.id) throw new ApiError(409, 'conflict', "You can't change your own role.")
          if (!db.roles.some((r) => r.id === roleId)) throw new ApiError(404, 'not_found', 'Role not found.')
          return updateUser(userId, { roleId })
        }),
      setActive: (userId, active) =>
        handle(async () => {
          const actor = await currentActor('manage_users')
          if (userId === actor.user.id) throw new ApiError(409, 'conflict', "You can't deactivate yourself.")
          return updateUser(userId, { active })
        }),
    },

    roles: {
      list: () =>
        handle(async () => {
          await currentActor()
          return db.roles
        }),
      create: (name) =>
        handle(async () => {
          await currentActor('manage_roles')
          const role: Role = {
            id: `custom-${db.nextRoleNumber++}`,
            name: roleNameSchema.parse(name),
            description: 'Custom role',
            permissions: [],
          }
          db.roles = [...db.roles, role]
          return role
        }),
      setPermission: (roleId, permission, on) =>
        handle(async () => {
          await currentActor('manage_roles')
          const role = db.roles.find((r) => r.id === roleId)
          if (!role) throw new ApiError(404, 'not_found', 'Role not found.')
          if (!on && isLockedPermission(roleId, permission)) {
            throw new ApiError(409, 'conflict', 'Admin always keeps “Edit roles and permissions”.')
          }
          const next = { ...role, permissions: togglePermission(role, permission, on) }
          db.roles = db.roles.map((r) => (r.id === roleId ? next : r))
          return next
        }),
    },

    settings: {
      get: () =>
        handle(async () => {
          await currentActor()
          return db.settings
        }),
      update: (patch) =>
        handle(async () => {
          await currentActor('settings')
          db.settings = settingsSchema.parse({ ...db.settings, ...patch })
          return db.settings
        }),
      resetSampleData: () =>
        handle(async () => {
          await currentActor('settings')
          db = createDb(now().getTime())
          erp = makeErp(db)
        }),
    },

    erp: {
      vendors: () =>
        handle(async () => {
          await currentActor()
          return erp.list_vendors()
        }),
      items: () =>
        handle(async () => {
          await currentActor()
          return erp.list_items()
        }),
      sync: () =>
        handle(async () => {
          await currentActor('settings')
          const [vendors, items] = await Promise.all([erp.list_vendors(), erp.list_items()])
          return { vendors: vendors.length, items: items.length, at: now().toISOString() }
        }),
    },
  }

  function updateUser(userId: string, patch: Partial<User>): User {
    const user = db.users.find((u) => u.id === userId)
    if (!user) throw new ApiError(404, 'not_found', 'User not found.')
    const next = { ...user, ...patch }
    db.users = db.users.map((u) => (u.id === userId ? next : u))
    return next
  }

  return client
}
