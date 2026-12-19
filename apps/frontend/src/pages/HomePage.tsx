import { Inbox, Plus, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Panel, QueryState } from '@/components/common/Panel'
import { StatusChip } from '@/components/requests/StatusChip'
import { can } from '@/domain/permissions'
import { formatMXN } from '@/domain/money'
import { useActor } from '@/hooks/useActor'
import { useDashboard } from '@/hooks/useApi'
import { actorName, departmentName, historyEvent } from '@/i18n/labels'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'

function Kpi({ label, value, sub, tone }: { label: string; value: number; sub: string; tone?: string }) {
  return (
    <Panel as="div" className="p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn('text-[34px] leading-tight font-semibold tracking-tight', tone)}>{value}</p>
      <p className="text-[13px] text-muted-foreground">{sub}</p>
    </Panel>
  )
}

export function HomePage() {
  const { t } = useTranslation()
  const actor = useActor()!
  const dash = useDashboard()
  const viewAll = can(actor, 'view_all')

  return (
    <QueryState isPending={dash.isPending} error={dash.error}>
      {() => {
        const d = dash.data!
        const n = d.inboxCount
        const maxStatus = Math.max(1, ...d.byStatus.map((s) => s.count))
        const maxDept = Math.max(1, ...d.spendingByDepartment.map((s) => s.total))
        return (
          <>
            <p className="text-muted-foreground">{t('home.greeting', { name: actor.user.name.split(' ')[0] })}</p>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <h1 className="max-w-[28ch] text-[30px] leading-[1.1] font-semibold sm:text-[36px]">
                {n ? t('home.attention', { count: n }) : t('home.waiting', { count: d.waiting })}
              </h1>
              <div className="flex flex-wrap gap-2">
                {can(actor, 'create_request') && (
                  <Button asChild>
                    <Link to="/requests/new">
                      <Plus />
                      {t('nav.newRequest')}
                    </Link>
                  </Button>
                )}
                {n > 0 && (
                  <Button asChild variant="outline">
                    <Link to="/inbox">
                      <Inbox />
                      {t('home.openInbox', { count: n })}
                    </Link>
                  </Button>
                )}
                {can(actor, 'manage_users') && (
                  <Button asChild variant="outline">
                    <Link to="/admin/users">
                      <Users />
                      {t('home.manageUsers')}
                    </Link>
                  </Button>
                )}
              </div>
            </div>

            <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi label={t('home.kpi.waiting')} value={d.waiting} sub={t('home.kpi.waitingSub')} />
              <Kpi label={t('home.kpi.hold')} value={d.onHold} sub={t('home.kpi.holdSub')} tone="text-hold-foreground" />
              <Kpi label={t('home.kpi.sent')} value={d.sentCount} sub={formatMXN(d.sentTotal)} />
              <Kpi
                label={t('home.kpi.issues')}
                value={d.erpIssues}
                sub={t('home.kpi.issuesSub')}
                tone={d.erpIssues ? 'text-bad-foreground' : undefined}
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Panel className="p-5">
                <h2 className="mb-3 text-xl font-semibold">{t(viewAll ? 'home.byStatusAll' : 'home.byStatusMine')}</h2>
                {d.byStatus.length ? (
                  <ul>
                    {d.byStatus.map(({ status, count }) => (
                      <li key={status} className="grid grid-cols-[minmax(0,11em)_minmax(0,1fr)_2em] items-center gap-3 py-1.5">
                        <span>
                          <StatusChip status={status} />
                        </span>
                        <div className="h-2.5 rounded-full bg-brand" style={{ width: `${(count / maxStatus) * 100}%` }} />
                        <b className="text-right">{count}</b>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">{t('home.noRequests')}</p>
                )}
              </Panel>
              <Panel className="p-5">
                <h2 className="mb-3 text-xl font-semibold">{t('home.spending')}</h2>
                {d.spendingByDepartment.length ? (
                  <ul>
                    {d.spendingByDepartment.map(({ department, total }) => (
                      <li key={department} className="py-1.5">
                        <div className="flex justify-between text-sm">
                          <span>{departmentName(t, department)}</span>
                          <b>{formatMXN(total)}</b>
                        </div>
                        <div className="mt-1 h-2.5 rounded-full bg-brand" style={{ width: `${(total / maxDept) * 100}%` }} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">{t('home.nothingSent')}</p>
                )}
              </Panel>
            </div>

            <Panel className="mt-4 p-5">
              <h2 className="mb-2 text-xl font-semibold">{t('home.activity')}</h2>
              {d.recentActivity.length ? (
                <ul className="divide-y">
                  {d.recentActivity.map((e) => (
                    <li key={`${e.requestId}-${e.at}-${e.event}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2.5">
                      <Link to={`/requests/${e.requestId}`} className="font-semibold text-brand hover:underline">
                        {e.requestId}
                      </Link>
                      <span>
                        {actorName(t, e)} · {historyEvent(t, e)}
                      </span>
                      <span className="ml-auto text-[13px] text-muted-foreground">{formatDateTime(e.at)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">{t('home.nothingYet')}</p>
              )}
            </Panel>
          </>
        )
      }}
    </QueryState>
  )
}
