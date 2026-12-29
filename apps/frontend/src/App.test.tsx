import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// jose's HMAC key check fails under jsdom (cross-realm Uint8Array); browsers and the Node-environment
// API tests use the real signing. Here an unsigned token with the same claims stands in for it.
vi.mock('@/api/mock/token', () => {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
  return {
    issueToken: async (u: { id: string }) =>
      `${b64({ alg: 'none' })}.${b64({ sub: u.id, exp: Math.floor(Date.now() / 1000) + 3600 })}.x`,
    verifyToken: async (t: string | null) => (t ? JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub : null),
  }
})

/** Fresh modules per test: new mock database, new stores, signed out. */
async function renderApp(path = '/') {
  vi.resetModules()
  localStorage.clear()
  window.history.pushState({}, '', path)
  const { default: App } = await import('@/App')
  const user = userEvent.setup()
  render(<App />)
  return user
}

async function signInAs(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
  await user.click(await screen.findByRole('button', { name }))
}

beforeEach(() => {
  document.documentElement.className = ''
})

describe('app smoke tests', () => {
  it('lists demo accounts and refuses a deactivated user', async () => {
    const user = await renderApp('/login')
    await signInAs(user, /Carmen Ríos/)
    expect(await screen.findByRole('alert')).toHaveTextContent("Carmen Ríos's account is deactivated")
  })

  it('a requester sees their own requests and no admin tabs', async () => {
    const user = await renderApp()
    await signInAs(user, /Ana Ruiz/)
    expect(await screen.findByText(/Good to see you, Ana/)).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(within(nav).getByRole('link', { name: /My requests/ })).toBeInTheDocument()
    expect(within(nav).queryByRole('link', { name: /Users/ })).not.toBeInTheDocument()
  })

  it('a manager must give a comment to put a request on hold', async () => {
    const user = await renderApp('/requests/PR-1048')
    await signInAs(user, /Luis Ortega/)
    await user.click(await screen.findByRole('button', { name: 'Put on hold' }))

    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Put on hold' }))
    expect(within(dialog).getByText('This field is required.')).toBeInTheDocument()

    await user.type(within(dialog).getByRole('textbox'), 'How many spools are left?')
    await user.click(within(dialog).getByRole('button', { name: 'Put on hold' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByText('PR-1048 on hold')).toBeInTheDocument()
  })

  it('approving sends the request to the Mock ERP and shows the PO number', async () => {
    const user = await renderApp('/requests/PR-1048')
    await signInAs(user, /Luis Ortega/)
    await user.click(await screen.findByRole('button', { name: 'Approve' }))
    const po = await screen.findByText('PO-5232', { selector: 'b' }, { timeout: 4000 })
    expect(po.closest('p')).toHaveTextContent('Purchase order PO-5232 created in Mock ERP.')
    expect(await screen.findByText('PR-1048: PO-5232 created in Mock ERP')).toBeInTheDocument()
  })

  it('switches the whole app to Spanish and remembers it', async () => {
    const user = await renderApp()
    await signInAs(user, /Luis Ortega/)
    await user.click(await screen.findByRole('button', { name: 'Language: English (switch to Español)' }))

    const nav = screen.getByRole('navigation', { name: 'Principal' })
    expect(within(nav).getByRole('link', { name: 'Inicio' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Todas las solicitudes' })).toBeInTheDocument()
    expect(await screen.findByText('2 pendientes requieren tu atención')).toBeInTheDocument()
    expect(screen.getByText('Gerente · Producción')).toBeInTheDocument()
    expect(localStorage.getItem('pr-lang')).toBe('es')
    expect(document.documentElement.lang).toBe('es')

    // Statuses and validation messages are translated too.
    await user.click(within(nav).getByRole('link', { name: /Nueva solicitud/ }))
    await user.click(await screen.findByRole('button', { name: 'Enviar para aprobación' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Agrega un título corto.')
  })

  it('lists everything wrong with a new request and marks the fields', async () => {
    const user = await renderApp('/requests/new')
    await signInAs(user, /Ana Ruiz/)
    await user.type(await screen.findByLabelText('Unit price for item 1'), '10')
    await user.clear(screen.getByLabelText('Quantity for item 1'))
    await user.type(screen.getByLabelText('Quantity for item 1'), '1.5')
    await user.click(screen.getByRole('button', { name: 'Submit for approval' }))

    const alert = await screen.findByRole('alert')
    expect(within(alert).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Add a short title.',
      'Choose a vendor.',
      'The quantity must be a whole number.',
      'Write the name of the item.',
    ])
    expect(screen.getByLabelText('What do you need?')).toBeInvalid()
    expect(screen.getByLabelText('Quantity for item 1')).toBeInvalid()
    expect(screen.getByLabelText('Unit price for item 1')).toBeValid()
  })

  it('changes a draft and submits it', async () => {
    const user = await renderApp('/requests/PR-1042')
    await signInAs(user, /Ana Ruiz/)
    await user.click(await screen.findByRole('link', { name: 'Edit draft' }))
    const title = await screen.findByLabelText('What do you need?')
    expect(title).toHaveValue('Shop lights for area C')
    await user.clear(title)
    await user.type(title, 'Lights for area D')
    await user.click(screen.getByRole('button', { name: 'Submit for approval' }))
    expect(await screen.findByRole('heading', { name: 'Lights for area D' })).toBeInTheDocument()
    expect(await screen.findByText('PR-1042 sent for manager approval')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Edit draft' })).not.toBeInTheDocument()
  })

  it('a new user needs a name, an email, and a password', async () => {
    const user = await renderApp('/admin/users')
    await signInAs(user, /Diego Paz/)
    await user.click(await screen.findByRole('button', { name: 'Add user' }))
    await user.click(screen.getByRole('button', { name: 'Create user' }))
    const alert = await screen.findByRole('alert')
    expect(within(alert).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Enter a name.',
      'Enter a valid email.',
      'Enter a password.',
    ])
  })

  it('the theme button cycles system → light → dark and remembers it', async () => {
    const user = await renderApp('/login')
    await user.click(await screen.findByRole('button', { name: /Theme: system/ }))
    expect(localStorage.getItem('pr-theme')).toBe('light')
    await user.click(screen.getByRole('button', { name: /Theme: light/ }))
    expect(localStorage.getItem('pr-theme')).toBe('dark')
    expect(document.documentElement).toHaveClass('dark')
  })
})
