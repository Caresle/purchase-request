import { LogIn } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { errorMessage } from '@/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Chip } from '@/components/requests/StatusChip'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { useDemoAccounts, useLogin } from '@/hooks/useApi'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useSessionStore } from '@/stores/session'

const STEPS = [
  ['Request', 'An employee lists the items, vendor and date'],
  ['Approve', 'The manager approves; large amounts also go to the director'],
  ['Purchase order', 'The ERP gets the purchase order automatically'],
] as const

export function LoginPage() {
  const token = useSessionStore((s) => s.token)
  const lastEmail = useSessionStore((s) => s.lastEmail)
  const [email, setEmail] = useState(lastEmail)
  const [password, setPassword] = useState('')
  const login = useLogin()
  const demo = useDemoAccounts()
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/'

  if (token && !login.isPending) return <Navigate to={from} replace />

  const signIn = (address: string) => {
    setEmail(address)
    login.mutate({ email: address, password }, { onSuccess: () => navigate(from, { replace: true }) })
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    signIn(email)
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="flex flex-col justify-between gap-8 border-r bg-[#161b33] px-6 py-10 text-white sm:px-10">
        <div>
          <p className="text-lg font-semibold opacity-90">Company Purchasing</p>
          <h1 className="mt-6 max-w-[12ch] text-[40px] leading-[1.05] font-semibold tracking-tight sm:text-[52px]">
            Purchase requests
          </h1>
          <p className="mt-3 max-w-[40ch] text-white/85">
            Ask for what you need, get it approved and turned into a purchase order in the ERP.
          </p>
        </div>
        <ol className="grid max-w-[420px] gap-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#2dd4bf] font-semibold text-[#042f2e]">
                {i + 1}
              </span>
              <span>
                <b>{title}</b>
                <br />
                <span className="text-sm text-white/80">{text}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="text-[13px] text-white/70">Portfolio project · sample data</p>
      </section>

      <section className="relative flex flex-col justify-center px-6 py-14 sm:px-10">
        <div className="absolute top-4 right-4">
          <ThemeToggle variant="outline" side="left" />
        </div>
        <div className="mx-auto w-full max-w-[440px]">
          <h2 className="text-[30px] leading-[1.1] font-semibold">Sign in</h2>
          <p className="mb-5 text-muted-foreground">Use your work email.</p>
          <form onSubmit={onSubmit} className="grid gap-3" noValidate>
            <label className="grid gap-1">
              <span className="text-sm text-muted-foreground">Email</span>
              <Input
                type="email"
                autoComplete="username"
                placeholder="name@company.example"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="grid gap-1">
              <span className="text-sm text-muted-foreground">Password</span>
              <Input
                type="password"
                autoComplete="current-password"
                placeholder="Any password works in mock mode"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {login.isError && (
              <p role="alert" className="text-sm text-bad-foreground">
                {errorMessage(login.error)}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={login.isPending}>
              <LogIn />
              Sign in
            </Button>
            <p className="text-center text-sm text-muted-foreground">Forgot your password? Ask your system admin.</p>
          </form>

          <div className="mt-8 border-t pt-5">
            <h3 className="text-lg font-semibold">Demo accounts</h3>
            <p className="mb-3 text-sm text-muted-foreground">Tap one to sign in as that person.</p>
            <div className="grid gap-2">
              {demo.data?.map(({ user, roleName }) => (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => signIn(user.email)}
                  disabled={login.isPending}
                  className={cn(
                    'flex items-center gap-3 rounded-xl border bg-card p-2.5 text-left shadow-sm transition-colors hover:bg-muted',
                    !user.active && 'opacity-60',
                  )}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted font-semibold text-primary">
                    {initials(user.name)}
                  </span>
                  <span className="flex-1">
                    <b>{user.name}</b> <span className="text-sm text-muted-foreground">· {roleName ?? 'No role'}</span>
                    <br />
                    <span className="text-[13px] text-muted-foreground">{user.email}</span>
                  </span>
                  {!user.active && <Chip className="bg-draft text-draft-foreground">Inactive</Chip>}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
