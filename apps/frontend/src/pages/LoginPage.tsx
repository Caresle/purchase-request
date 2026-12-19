import { LogIn } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Chip } from '@/components/requests/StatusChip'
import { LanguageToggle } from '@/components/layout/LanguageToggle'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { useDemoAccounts, useLogin } from '@/hooks/useApi'
import { roleName, translateError } from '@/i18n/labels'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useSessionStore } from '@/stores/session'

const STEPS = ['request', 'approve', 'po'] as const

export function LoginPage() {
  const { t } = useTranslation()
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
          <p className="text-lg font-semibold opacity-90">{t('login.brand')}</p>
          <h1 className="mt-6 max-w-[12ch] text-[40px] leading-[1.05] font-semibold tracking-tight sm:text-[52px]">
            {t('login.heroTitle')}
          </h1>
          <p className="mt-3 max-w-[40ch] text-white/85">
            {t('login.heroText')}
          </p>
        </div>
        <ol className="grid max-w-[420px] gap-3">
          {STEPS.map((step, i) => (
            <li key={step} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#2dd4bf] font-semibold text-[#042f2e]">
                {i + 1}
              </span>
              <span>
                <b>{t(`login.steps.${step}.title`)}</b>
                <br />
                <span className="text-sm text-white/80">{t(`login.steps.${step}.text`)}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="text-[13px] text-white/70">{t('login.footnote')}</p>
      </section>

      <section className="relative flex flex-col justify-center px-6 py-14 sm:px-10">
        <div className="absolute top-4 right-4 flex gap-2">
          <LanguageToggle variant="outline" />
          <ThemeToggle variant="outline" side="left" />
        </div>
        <div className="mx-auto w-full max-w-[440px]">
          <h2 className="text-[30px] leading-[1.1] font-semibold">{t('login.title')}</h2>
          <p className="mb-5 text-muted-foreground">{t('login.subtitle')}</p>
          <form onSubmit={onSubmit} className="grid gap-3" noValidate>
            <label className="grid gap-1">
              <span className="text-sm text-muted-foreground">{t('login.email')}</span>
              <Input
                type="email"
                autoComplete="username"
                placeholder="name@company.example"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="grid gap-1">
              <span className="text-sm text-muted-foreground">{t('login.password')}</span>
              <Input
                type="password"
                autoComplete="current-password"
                placeholder={t('login.passwordPlaceholder')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {login.isError && (
              <p role="alert" className="text-sm text-bad-foreground">
                {translateError(login.error, t)}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={login.isPending}>
              <LogIn />
              {t('login.submit')}
            </Button>
            <p className="text-center text-sm text-muted-foreground">{t('login.forgot')}</p>
          </form>

          <div className="mt-8 border-t pt-5">
            <h3 className="text-lg font-semibold">{t('login.demoTitle')}</h3>
            <p className="mb-3 text-sm text-muted-foreground">{t('login.demoText')}</p>
            <div className="grid gap-2">
              {demo.data?.map(({ user, roleName: name }) => (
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
                    <b>{user.name}</b> <span className="text-sm text-muted-foreground">
                      · {roleName(t, name ? { id: user.roleId, name } : null)}
                    </span>
                    <br />
                    <span className="text-[13px] text-muted-foreground">{user.email}</span>
                  </span>
                  {!user.active && <Chip className="bg-draft text-draft-foreground">{t('login.inactive')}</Chip>}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
