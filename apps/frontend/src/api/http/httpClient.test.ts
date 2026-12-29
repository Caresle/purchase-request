// @vitest-environment node
import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ApiClient } from '../client'
import type { NewRequestInput } from '../types'
import { createHttpClient } from './httpClient'
import type { RequestRow, UserRow } from './mappers'

type Reply = [status: number, body: unknown]

/** Answers of the fake server by "METHOD /url", and the calls it got. */
let replies: Record<string, Reply | Reply[]>
let calls: { call: string; body: unknown; auth: unknown }[]
let token: string | null
let api: ApiClient

const originalAdapter = axios.defaults.adapter

beforeEach(() => {
  replies = {}
  calls = []
  token = 'a-token'
  axios.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const call = `${config.method!.toUpperCase()} ${axios.getUri({ url: config.url, params: config.params })}`
    calls.push({ call, body: config.data ? JSON.parse(config.data) : undefined, auth: config.headers.Authorization })
    const found = replies[call]
    // A list of replies is used one by one, for calls that are repeated
    const reply = Array.isArray(found?.[0]) ? (found as Reply[]).shift() : (found as Reply | undefined)
    if (!reply) throw new AxiosError(`No reply for ${call}`, 'ERR_NETWORK', config)
    const response = { status: reply[0], data: reply[1], statusText: '', headers: {}, config }
    if (reply[0] >= 400) throw new AxiosError(`Status ${reply[0]}`, 'ERR_BAD_REQUEST', config, null, response)
    return response
  }
  api = createHttpClient('/api', () => token)
})
afterEach(() => {
  axios.defaults.adapter = originalAdapter
})

const error = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e)

const ana: UserRow = {
  user_id: 9,
  username: 'Ana Ruiz',
  email: 'ana.ruiz@company.example',
  role_id: 2,
  role_name: 'requester',
  is_active: true,
  permissions: [{ text_key: 'create_request' }, { text_key: 'something_new' }],
}

describe('auth', () => {
  it('signs in and turns the row of the user into a session', async () => {
    token = null
    replies['POST /auth/login'] = [200, { token: 'new', user: ana }]
    expect(await api.auth.login(ana.email, 'secret')).toEqual({
      token: 'new',
      user: { id: '9', name: 'Ana Ruiz', email: ana.email, department: null, roleId: '2', active: true, lastSignInAt: null },
      role: { id: '2', name: 'requester', description: '', permissions: ['create_request'] },
    })
    expect(calls[0]).toEqual({ call: 'POST /auth/login', body: { email: ana.email, password: 'secret' }, auth: undefined })
  })

  it('sends the token', async () => {
    replies['GET /auth/me'] = [200, ana]
    expect((await api.auth.me()).token).toBe('a-token')
    expect(calls[0].auth).toBe('Bearer a-token')
  })
})

describe('errors', () => {
  it.each([
    [401, { error: 'Wrong email or password' }, { code: 'unauthenticated', key: 'errors.wrongCredentials' }],
    [401, { error: 'You need to sign in' }, { code: 'unauthenticated', key: 'errors.sessionEnded' }],
    [403, { error: "You don't have permission to do this" }, { code: 'forbidden', key: 'errors.forbidden' }],
    [400, { error: 'Something new' }, { code: 'validation', key: undefined, message: 'Something new' }],
    [500, '<html>', { code: 'server', key: 'errors.server' }],
  ])('%i %j', async (status, body, expected) => {
    replies['GET /auth/me'] = [status, body]
    expect(await error(api.auth.me())).toMatchObject({ status, ...expected })
  })

  it('has its own message when there is no connection', async () => {
    expect(await error(api.auth.me())).toMatchObject({ status: 0, code: 'network', key: 'errors.network' })
  })
})

describe('users', () => {
  it('creates a user with the names of the API', async () => {
    replies['POST /users/'] = [201, { message: 'User created', user_id: 9 }]
    replies['GET /users/9'] = [200, ana]
    const u = await api.users.create({ name: 'Ana Ruiz', email: ana.email, password: 'secret', roleId: '2' })
    expect(u.id).toBe('9')
    expect(calls[0].body).toEqual({ username: 'Ana Ruiz', email: ana.email, password: 'secret', role_id: 2 })
  })

  it('explains that the email is taken', async () => {
    replies['POST /users/'] = [409, { error: 'Email already in use' }]
    const e = await error(api.users.create({ name: 'A', email: 'a@b.c', password: 'x', roleId: '2' }))
    expect(e).toMatchObject({ code: 'conflict', key: 'errors.emailTaken' })
  })

  it('changes the role and keeps the other fields, without touching the password', async () => {
    replies['GET /users/9'] = [200, ana]
    replies['PUT /users/9'] = [200, { message: 'User updated' }]
    expect((await api.users.setRole('9', '3')).roleId).toBe('3')
    expect(calls[1].body).toEqual({ username: 'Ana Ruiz', email: ana.email, role_id: 3 })
  })

  it('deactivates with DELETE; reactivating is not in the API', async () => {
    replies['GET /users/9'] = [200, ana]
    replies['DELETE /users/9'] = [200, { message: 'User deleted' }]
    expect((await api.users.setActive('9', false)).active).toBe(false)
    expect(calls.at(-1)?.call).toBe('DELETE /users/9')
    expect(await error(api.users.setActive('9', true))).toMatchObject({ code: 'not_available' })
  })
})

describe('departments', () => {
  it('lists them with text ids', async () => {
    replies['GET /departments/'] = [200, [{ department_id: 10, name: 'Production', is_active: true }]]
    expect(await api.departments.list()).toEqual([{ id: '10', name: 'Production' }])
  })
})

describe('vendors', () => {
  it('lists them with text ids', async () => {
    replies['GET /vendors/'] = [200, [{ vendor_id: 1, name: 'Acme Corporation', is_active: true }]]
    expect(await api.vendors.list()).toEqual([{ id: '1', name: 'Acme Corporation', active: true }])
  })
})

describe('requests', () => {
  const at = (minute: number) => `2026-12-29T20:0${minute}:00.1234567`
  const row = (extra: Partial<RequestRow> = {}): RequestRow => ({
    request_id: 12,
    name: 'Welding supplies',
    department_id: 10,
    department: 'Production',
    vendor_id: 1,
    vendor: 'Acme Corporation',
    description: null,
    status: 'draft',
    user_id: 9,
    username: 'Ana Ruiz',
    created_at: at(0),
    needed_by: '2027-01-15T00:00:00',
    details: [{ item_name: 'Wire', qty: 10, unit_price: 45.5 }],
    history: [],
    ...extra,
  })
  const input: NewRequestInput = {
    title: 'Welding supplies',
    departmentId: '10',
    vendorId: '1',
    neededBy: '2027-01-15',
    justification: '',
    lines: [{ itemId: null, description: 'Wire', quantity: 10, unitPrice: 45.5 }],
  }
  const body = {
    name: 'Welding supplies',
    department_id: 10,
    vendor_id: 1,
    description: null,
    needed_by: '2027-01-15',
    details: [{ item_name: 'Wire', qty: 10, unit_price: 45.5 }],
  }
  const names = () => calls.map((c) => c.call)

  it('turns a row into a request, with the dates as UTC', async () => {
    replies['GET /requests/12'] = [200, row()]
    expect(await api.requests.get('PR-12')).toMatchObject({
      id: 'PR-12',
      title: 'Welding supplies',
      departmentId: '10',
      requesterId: '9',
      vendorName: 'Acme Corporation',
      neededBy: '2027-01-15',
      justification: '',
      lines: input.lines,
      history: [{ at: '2026-12-29T20:00:00.123Z', actorName: 'Ana Ruiz', event: 'created' }],
    })
  })

  it('knows what happened from the status changes, and only who submitted it', async () => {
    const history = (['submitted', 'hold', 'submitted', 'director', 'hold', 'director', 'approved'] as const).map(
      (status, i) => ({ status, created_at: at(i + 1) }),
    )
    replies['GET /requests/12'] = [200, row({ status: 'approved', history })]
    const r = await api.requests.get('PR-12')
    expect(r.history.map((h) => h.event)).toEqual([
      'created',
      'submitted',
      'held',
      'back_in_review',
      'escalated',
      'held',
      'back_in_review',
      'approved_director',
    ])
    expect(r.history.map((h) => h.actorName)).toEqual(['Ana Ruiz', 'Ana Ruiz', '', '', '', '', '', ''])
  })

  it('resumes to the review step it was in', async () => {
    const history = (['submitted', 'director', 'hold'] as const).map((status, i) => ({ status, created_at: at(i + 1) }))
    replies['GET /requests/12'] = [200, row({ status: 'hold', history })]
    replies['PUT /requests/12/status'] = [200, { status: 'director' }]
    expect((await api.requests.get('PR-12')).stage).toBe('director')
    await api.requests.act('PR-12', 'resume')
    expect(calls.find((c) => c.call.startsWith('PUT'))?.body).toEqual({ status: 'director' })
  })

  it('creates and submits', async () => {
    replies['POST /requests/'] = [201, { request_id: 12 }]
    replies['PUT /requests/12/status'] = [200, { status: 'submitted' }]
    replies['GET /requests/12'] = [200, row({ status: 'submitted' })]
    expect((await api.requests.create(input, true)).status).toBe('submitted')
    expect(names()).toEqual(['POST /requests/', 'PUT /requests/12/status', 'GET /requests/12'])
    expect(calls[0].body).toEqual(body)
  })

  it('returns the saved draft when it cannot be submitted, so it is not created twice', async () => {
    replies['POST /requests/'] = [201, { request_id: 12 }]
    replies['PUT /requests/12/status'] = [500, '']
    replies['GET /requests/12'] = [200, row()]
    expect(await api.requests.create(input, true)).toMatchObject({ id: 'PR-12', status: 'draft' })
  })

  it('updates a draft', async () => {
    replies['PUT /requests/12'] = [200, {}]
    replies['GET /requests/12'] = [200, row()]
    await api.requests.update('PR-12', input, false)
    expect(calls[0]).toMatchObject({ call: 'PUT /requests/12', body })
  })

  it('deletes and copies', async () => {
    replies['DELETE /requests/12'] = [200, {}]
    expect(await api.requests.act('PR-12', 'delete')).toBeNull()

    replies['GET /requests/12'] = [200, row({ status: 'rejected' })]
    replies['POST /requests/'] = [201, { request_id: 13 }]
    replies['GET /requests/13'] = [200, row({ request_id: 13 })]
    expect((await api.requests.act('PR-12', 'copy'))?.id).toBe('PR-13')
    expect(calls.find((c) => c.call.startsWith('POST'))?.body).toEqual({ ...body, name: 'Welding supplies (copy)' })
  })

  it.each([
    ['A vendor is required to submit the request', 400, 'validation.vendor'],
    ['details[2]: qty must be a whole number, 0 or more', 400, 'validation.quantity'],
    ['The request cannot change to that status', 409, 'errors.actionNotAllowed'],
  ])('translates "%s"', async (message, status, key) => {
    replies['PUT /requests/12/status'] = [status, { error: message }]
    expect(await error(api.requests.act('PR-12', 'submit'))).toMatchObject({ status, key, params: { id: 'PR-12' } })
  })

  it('does not call the API with an id that cannot exist', async () => {
    expect(await error(api.requests.get('nope'))).toMatchObject({ status: 404 })
    expect(calls).toEqual([])
  })
})
