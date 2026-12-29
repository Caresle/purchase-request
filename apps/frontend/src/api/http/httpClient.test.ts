// @vitest-environment node
import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ApiClient } from '../client'
import { createHttpClient } from './httpClient'
import type { UserRow } from './mappers'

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
