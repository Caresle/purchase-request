import { House, Inbox, List, LogOut, Plus, Repeat, Settings, Shield, Users, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { IconButton } from '@/components/common/IconButton'
import { can } from '@/domain/permissions'
import { showsInbox } from '@/domain/workflow'
import { useActor } from '@/hooks/useActor'
import { useInbox, useSignOut } from '@/hooks/useApi'
import { departmentName, roleName } from '@/i18n/labels'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useSessionStore } from '@/stores/session'
import { LanguageToggle } from './LanguageToggle'
import { ThemeToggle } from './ThemeToggle'

interface Tab {
  to: string
  label: string
  icon: LucideIcon
  badge?: number
  end?: boolean
}

export function AppShell() {
  const { t } = useTranslation()
  const actor = useActor()!
  const role = useSessionStore((s) => s.session?.role)
  const inbox = useInbox()
  const signOut = useSignOut()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const inboxCount = inbox.data?.length ?? 0
  const viewAll = can(actor, 'view_all')

  const tabs: Tab[] = [
    { to: '/', label: t('nav.home'), icon: House, end: true },
    { to: '/requests', label: t(viewAll ? 'nav.allRequests' : 'nav.myRequests'), icon: List },
    ...(can(actor, 'create_request') ? [{ to: '/requests/new', label: t('nav.newRequest'), icon: Plus }] : []),
    ...(showsInbox(actor, inboxCount) ? [{ to: '/inbox', label: t('nav.inbox'), icon: Inbox, badge: inboxCount }] : []),
    ...(can(actor, 'manage_users') ? [{ to: '/admin/users', label: t('nav.users'), icon: Users }] : []),
    ...(can(actor, 'manage_roles') ? [{ to: '/admin/roles', label: t('nav.roles'), icon: Shield }] : []),
    ...(can(actor, 'settings') ? [{ to: '/admin/settings', label: t('nav.settings'), icon: Settings }] : []),
  ]
  // "/requests/new" has its own tab, so the list tab must not light up for it.
  const isActive = (t: Tab) =>
    t.end ? pathname === t.to : t.to === '/requests' ? pathname.startsWith('/requests') && pathname !== '/requests/new' : pathname.startsWith(t.to)

  const leave = (message?: string) => {
    signOut()
    navigate('/login')
    if (message) toast(message)
  }

  return (
    <div className="min-h-screen">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 sm:px-6">
          <div className="flex h-12 items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-[13px] font-bold text-primary-foreground">PR</span>
            <span className="font-semibold tracking-tight">{t('app.name')}</span>
          </div>
          <nav aria-label={t('nav.main')} className="order-last flex w-full gap-1 overflow-x-auto pb-1 lg:order-none lg:w-auto lg:flex-1 lg:pb-0">
            {tabs.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                end={t.end}
                aria-current={isActive(t) ? 'page' : undefined}
                className={cn(
                  'inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors',
                  isActive(t) ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <t.icon className="size-4" aria-hidden />
                {t.label}
                {!!t.badge && (
                  <span className="ml-1 inline-grid h-5 min-w-5 place-items-center rounded-lg bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
                    {t.badge}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-full border bg-muted text-[13px] font-semibold">
              {initials(actor.user.name)}
            </span>
            <span className="hidden leading-tight sm:block">
              <span className="text-sm font-medium">{actor.user.name}</span>
              <br />
              <span className="text-[13px] text-muted-foreground">
                {roleName(t, role)} · {departmentName(t, actor.user.department)}
              </span>
            </span>
            <LanguageToggle />
            <ThemeToggle />
            <IconButton variant="ghost" label={t('nav.switchUser')} icon={<Repeat />} onClick={() => leave()} />
            <IconButton label={t('nav.signOut')} icon={<LogOut />} onClick={() => leave(t('nav.signedOut'))} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6">
        <Outlet />
      </main>
      <footer className="mx-auto max-w-[1240px] px-4 pb-8 text-[13px] text-muted-foreground sm:px-6">
        {t('app.footer')}
      </footer>
    </div>
  )
}
