import { Inbox, Plus, Users } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Panel, QueryState } from '@/components/common/Panel'
import { StatusChip } from '@/components/requests/StatusChip'
import { can } from '@/domain/permissions'
import { formatMXN } from '@/domain/money'
import { useActor } from '@/hooks/useActor'
import { useDashboard } from '@/hooks/useApi'
import { formatDateTime, plural } from '@/lib/format'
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
            <p className="text-muted-foreground">Good to see you, {actor.user.name.split(' ')[0]}</p>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <h1 className="max-w-[28ch] text-[30px] leading-[1.1] font-semibold sm:text-[36px]">
                {n
                  ? `${plural(n, 'item')} need${n === 1 ? 's' : ''} your attention`
                  : `${plural(d.waiting, 'request')} waiting for approval`}
              </h1>
              <div className="flex flex-wrap gap-2">
                {can(actor, 'create_request') && (
                  <Button asChild>
                    <Link to="/requests/new">
                      <Plus />
                      New request
                    </Link>
                  </Button>
                )}
                {n > 0 && (
                  <Button asChild variant="outline">
                    <Link to="/inbox">
                      <Inbox />
                      Open inbox ({n})
                    </Link>
                  </Button>
                )}
                {can(actor, 'manage_users') && (
                  <Button asChild variant="outline">
                    <Link to="/admin/users">
                      <Users />
                      Manage users
                    </Link>
                  </Button>
                )}
              </div>
            </div>

            <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi label="Waiting for approval" value={d.waiting} sub="Manager or director" />
              <Kpi label="On hold" value={d.onHold} sub="Waiting for more info" tone="text-hold-foreground" />
              <Kpi label="Sent to ERP" value={d.sentCount} sub={formatMXN(d.sentTotal)} />
              <Kpi label="ERP issues" value={d.erpIssues} sub="Need a retry" tone={d.erpIssues ? 'text-bad-foreground' : undefined} />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Panel className="p-5">
                <h2 className="mb-3 text-xl font-semibold">{viewAll ? 'Requests' : 'My requests'} by status</h2>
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
                  <p className="text-muted-foreground">No requests yet.</p>
                )}
              </Panel>
              <Panel className="p-5">
                <h2 className="mb-3 text-xl font-semibold">Spending sent to ERP, by department</h2>
                {d.spendingByDepartment.length ? (
                  <ul>
                    {d.spendingByDepartment.map(({ department, total }) => (
                      <li key={department} className="py-1.5">
                        <div className="flex justify-between text-sm">
                          <span>{department}</span>
                          <b>{formatMXN(total)}</b>
                        </div>
                        <div className="mt-1 h-2.5 rounded-full bg-brand" style={{ width: `${(total / maxDept) * 100}%` }} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">Nothing sent yet.</p>
                )}
              </Panel>
            </div>

            <Panel className="mt-4 p-5">
              <h2 className="mb-2 text-xl font-semibold">Recent activity</h2>
              {d.recentActivity.length ? (
                <ul className="divide-y">
                  {d.recentActivity.map((e) => (
                    <li key={`${e.requestId}-${e.at}-${e.action}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2.5">
                      <Link to={`/requests/${e.requestId}`} className="font-semibold text-brand hover:underline">
                        {e.requestId}
                      </Link>
                      <span>
                        {e.actorName} · {e.action}
                      </span>
                      <span className="ml-auto text-[13px] text-muted-foreground">{formatDateTime(e.at)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">Nothing yet.</p>
              )}
            </Panel>
          </>
        )
      }}
    </QueryState>
  )
}
