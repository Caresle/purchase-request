// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import type { Actor } from '@/domain/permissions'
import { toDashboard, toPage } from '@/domain/reports'
import { isInInbox } from '@/domain/workflow'
import { ApiError } from '../errors'
import type { NewRequestInput, RequestQuery } from '../types'
import { createMockClient, type MockClient } from './mockClient'

let token: string | null = null
let api: MockClient

const signIn = async (email: string) => {
  token = (await api.auth.login(email, 'anything')).token
}
const ANA = 'ana.ruiz@company.example'
const LUIS = 'luis.ortega@company.example'
const MARTA = 'marta.silva@company.example'
const DIEGO = 'diego.paz@company.example'
const SOFIA = 'sofia.herrera@company.example'

const draft = (extra: Partial<NewRequestInput> = {}): NewRequestInput => ({
  title: 'Safety gloves',
  departmentId: 'd-production',
  vendorId: 'v-omega',
  neededBy: null,
  justification: '',
  lines: [{ itemId: 'i-gloves', description: 'Nitrile safety gloves (box of 100)', quantity: 2, unitPrice: 420 }],
  ...extra,
})

// What the pages show, calculated over the requests the API returns
const list = async (q: RequestQuery = {}) => toPage(await api.requests.list(), q)
const actor = async (): Promise<Actor> => {
  const { user, role } = await api.auth.me()
  return { user, permissions: new Set(role?.permissions) }
}
const dashboard = async () => toDashboard(await api.requests.list(), await actor())
const inbox = async () => {
  const me = await actor()
  return (await api.requests.list()).filter((r) => isInInbox(r, me)).map((r) => r.id)
}

const rejects = async (p: Promise<unknown>, status: number, code?: string) => {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  )
  expect(e).toBeInstanceOf(ApiError)
  expect((e as ApiError).status).toBe(status)
  if (code) expect((e as ApiError).code).toBe(code)
}

beforeEach(() => {
  token = null
  api = createMockClient({ getToken: () => token, latencyMs: 0, erpDelayMs: 0 })
})

describe('auth', () => {
  it('signs in with any password and returns a JWT with the user id', async () => {
    const s = await api.auth.login(ANA, 'whatever')
    expect(s.user.name).toBe('Ana Ruiz')
    expect(s.role?.id).toBe('requester')
    expect(s.token.split('.')).toHaveLength(3)
  })

  it('rejects unknown emails', async () => {
    await rejects(api.auth.login('nobody@company.example', 'x'), 401, 'invalid_credentials')
  })

  it('rejects deactivated users with a clear message', async () => {
    const e = await api.auth.login('carmen.rios@company.example', 'x').catch((err: ApiError) => err)
    expect(e).toMatchObject({ status: 403, code: 'account_inactive' })
    expect((e as ApiError).message).toMatch(/deactivated/)
    expect(e).toMatchObject({ key: 'errors.inactive', params: { name: 'Carmen Ríos' } })
  })

  it('refuses calls without a token, or with a tampered one', async () => {
    await rejects(list(), 401)
    await signIn(ANA)
    token = token!.slice(0, -2) + (token!.endsWith('A') ? 'BB' : 'AA')
    await rejects(api.auth.me(), 401)
  })

  it('ends the session of a user who gets deactivated', async () => {
    await signIn(ANA)
    const anaToken = token
    await signIn(DIEGO)
    await api.users.setActive('u1', false)
    token = anaToken
    await rejects(api.auth.me(), 401)
  })
})

describe('visibility', () => {
  it('requesters only see their own requests', async () => {
    await signIn(ANA)
    const page = await list({ perPage: 20 })
    expect(page.items.every((r) => r.requesterName === 'Ana Ruiz')).toBe(true)
    await rejects(api.requests.get('PR-1047'), 404)
  })

  it('view_all sees everything', async () => {
    await signIn(LUIS)
    expect((await list({ perPage: 20 })).total).toBe(8)
  })
})

describe('list', () => {
  beforeEach(() => signIn(LUIS))

  it('paginates and clamps the page', async () => {
    const p = await list({ perPage: 5, page: 9 })
    expect(p).toMatchObject({ page: 2, pageCount: 2, total: 8 })
    expect(p.items).toHaveLength(3)
  })

  it('filters by grouped status and returns counts for every filter', async () => {
    const p = await list({ status: 'wait' })
    expect(p.items.map((r) => r.id).sort()).toEqual(['PR-1047', 'PR-1048'])
    expect(p.counts).toMatchObject({ all: 8, wait: 2, sent: 2, draft: 1, failed: 1 })
  })

  it('searches id, title, vendor and requester', async () => {
    expect((await list({ search: 'tecnored' })).total).toBe(2)
    expect((await list({ search: 'pr-1043' })).items[0].id).toBe('PR-1043')
  })

  it('sorts by latest activity first', async () => {
    const p = await list({ perPage: 20 })
    expect(p.items[0].id).toBe('PR-1042')
  })
})

describe('create', () => {
  it('validates a submission: vendor and priced items are required', async () => {
    await signIn(ANA)
    await rejects(api.requests.create(draft({ title: ' ' }), false), 422)
    await rejects(api.requests.create(draft({ departmentId: null }), false), 422)
    await rejects(api.requests.create(draft({ departmentId: 'nope' }), false), 422)
    await rejects(api.requests.create(draft({ vendorId: null }), true), 422)
    await rejects(
      api.requests.create(draft({ lines: [{ itemId: null, description: 'x', quantity: 1, unitPrice: 0 }] }), true),
      422,
    )
  })

  it('saves a draft with just a title and a department', async () => {
    await signIn(ANA)
    const r = await api.requests.create(draft({ vendorId: null, lines: [] }), false)
    expect(r).toMatchObject({ id: 'PR-1049', status: 'draft', vendorName: '—' })
  })

  it('submitting logs both steps', async () => {
    await signIn(ANA)
    const r = await api.requests.create(draft(), true)
    expect(r.status).toBe('submitted')
    expect(r.history.map((h) => h.event)).toEqual(['created', 'submitted'])
  })

  it('changes a draft and submits it, only for its requester', async () => {
    await signIn(ANA)
    const r = await api.requests.update('PR-1042', draft({ title: 'Lights' }), false)
    expect(r).toMatchObject({ id: 'PR-1042', title: 'Lights', status: 'draft', requesterName: 'Ana Ruiz' })
    expect((await api.requests.update('PR-1042', draft(), true)).status).toBe('submitted')
    await rejects(api.requests.update('PR-1042', draft(), false), 403)
    await signIn(LUIS)
    await rejects(api.requests.update('PR-1042', draft(), false), 403)
  })

  it('needs create_request', async () => {
    await signIn(MARTA)
    await rejects(api.requests.create(draft(), false), 403)
  })
})

describe('workflow through the API', () => {
  it('runs the full path: submit → manager → director → ERP purchase order', async () => {
    await signIn(SOFIA)
    const big = await api.requests.create(
      draft({ lines: [{ itemId: 'i-laptop', description: 'Laptop', quantity: 3, unitPrice: 18_500 }] }),
      true,
    )
    await signIn(LUIS)
    expect((await api.requests.act(big.id, 'approve'))?.status).toBe('director')
    await signIn(MARTA)
    expect((await api.requests.act(big.id, 'approve'))?.status).toBe('approved')
    await api.idle()
    const done = await api.requests.get(big.id)
    expect(done.status).toBe('sent')
    expect(done.poNumber).toBe('PO-5232')
  })

  it('refuses to let a manager approve their own request', async () => {
    await signIn(LUIS)
    const own = await api.requests.create(draft(), true)
    await rejects(api.requests.act(own.id, 'approve'), 403, 'forbidden')
  })

  it('requires a comment to hold or reject', async () => {
    await signIn(LUIS)
    await rejects(api.requests.act('PR-1048', 'hold', ''), 422, 'comment_required')
    expect((await api.requests.act('PR-1048', 'hold', 'Quantity?'))?.status).toBe('hold')
  })

  it('fails the ERP sync when simulated, then succeeds on retry', async () => {
    await signIn(DIEGO)
    await api.settings.update({ simulateErpFailure: true })
    await signIn(LUIS)
    await api.requests.act('PR-1048', 'approve')
    await api.idle()
    const failed = await api.requests.get('PR-1048')
    expect(failed.status).toBe('failed')
    expect(failed.erpError).toMatch(/timed out/)

    await signIn(DIEGO)
    await api.settings.update({ simulateErpFailure: false })
    await api.requests.act('PR-1048', 'retry')
    await api.idle()
    expect((await api.requests.get('PR-1048')).status).toBe('sent')
  })

  it('deletes a draft and copies a rejected request', async () => {
    await signIn(ANA)
    expect(await api.requests.act('PR-1042', 'delete')).toBeNull()
    await rejects(api.requests.get('PR-1042'), 404)

    await signIn('jorge.mendez@company.example')
    const copy = await api.requests.act('PR-1043', 'copy')
    expect(copy).toMatchObject({ status: 'draft', title: 'Pallet jack for shipping dock (copy)' })
    expect(copy?.history).toMatchObject([{ event: 'copied', params: { from: 'PR-1043' } }])
  })

  it('returns copies, so callers cannot change server state', async () => {
    await signIn(LUIS)
    const r = await api.requests.get('PR-1048')
    r.status = 'sent'
    expect((await api.requests.get('PR-1048')).status).toBe('submitted')
  })
})

describe('inbox and dashboard', () => {
  it("lists what each person has to act on", async () => {
    await signIn(LUIS)
    expect((await inbox()).sort()).toEqual(['PR-1046', 'PR-1048'])
    await signIn(MARTA)
    expect(await inbox()).toEqual(['PR-1047'])
    await signIn(DIEGO)
    expect(await inbox()).toEqual(['PR-1044'])
    await signIn('jorge.mendez@company.example')
    expect(await inbox()).toEqual(['PR-1046'])
  })

  it('computes KPIs over visible requests', async () => {
    await signIn(LUIS)
    const d = await dashboard()
    expect(d).toMatchObject({ waiting: 2, onHold: 1, sentCount: 2, erpIssues: 1, inboxCount: 2 })
    expect(d.sentTotal).toBe(20 * 3900 + 2 * 980)
    expect(d.spendingByDepartment[0]).toEqual({ department: 'Production', total: 79_960 })
    expect(d.recentActivity).toHaveLength(7)
  })
})

describe('admin', () => {
  it('users: create, change role, deactivate; not on yourself', async () => {
    await signIn(DIEGO)
    const u = await api.users.create({ name: 'Pedro Lara', email: 'Pedro@Company.example', password: 'x', roleId: 'requester' })
    expect(u.email).toBe('pedro@company.example')
    expect(u).not.toHaveProperty('password')
    await rejects(api.users.create({ name: 'X', email: 'pedro@company.example', password: 'x', roleId: 'requester' }), 409)
    expect((await api.users.setRole(u.id, 'manager')).roleId).toBe('manager')
    expect((await api.users.setActive(u.id, false)).active).toBe(false)
    await rejects(api.users.setActive('u6', false), 409)
    await rejects(api.users.setRole('u6', 'requester'), 409)
  })

  it('users and roles admin needs the right permission', async () => {
    await signIn(LUIS)
    await rejects(api.users.list(), 403)
    await rejects(api.roles.create('Auditor'), 403)
    await rejects(api.settings.update({ approvalLimit: 1 }), 403)
  })

  it('roles: create, toggle permissions, admin keeps manage_roles', async () => {
    await signIn(DIEGO)
    const role = await api.roles.create('  Auditor ')
    expect(role).toMatchObject({ name: 'Auditor', permissions: [] })
    expect((await api.roles.setPermission(role.id, 'view_all', true)).permissions).toEqual(['view_all'])
    await rejects(api.roles.setPermission('admin', 'manage_roles', false), 409)
  })

  it('permission changes apply on the next call', async () => {
    await signIn(DIEGO)
    await api.roles.setPermission('requester', 'view_all', true)
    await signIn(ANA)
    expect((await list({ perPage: 20 })).total).toBe(8)
  })

  it('settings: the approval limit changes who needs a director', async () => {
    await signIn(DIEGO)
    await api.settings.update({ approvalLimit: 10_000 })
    await rejects(api.settings.update({ approvalLimit: -1 }), 422)
    await signIn(LUIS)
    expect((await api.requests.act('PR-1048', 'approve'))?.status).toBe('director') // total 24,720
  })

  it('reset restores the sample data', async () => {
    await signIn(DIEGO)
    await api.users.setActive('u1', false)
    await api.settings.resetSampleData()
    await signIn(ANA)
    expect((await api.auth.me()).user.active).toBe(true)
  })
})
