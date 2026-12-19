import { ArrowUpRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { EmptyState, PageTitle, Panel, QueryState } from '@/components/common/Panel'
import { IconButton } from '@/components/common/IconButton'
import { ActionBar } from '@/components/requests/ActionBar'
import { StatusChip } from '@/components/requests/StatusChip'
import { can } from '@/domain/permissions'
import { formatMXN, requestTotal } from '@/domain/money'
import { useActor } from '@/hooks/useActor'
import { useInbox, useSettings } from '@/hooks/useApi'
import { formatDate } from '@/lib/format'


export function InboxPage() {
  const actor = useActor()!
  const inbox = useInbox()
  const settings = useSettings()
  const navigate = useNavigate()
  const limit = settings.data ? formatMXN(settings.data.approvalLimit) : 'the limit'

  const parts = [
    can(actor, 'approve_l1') && 'requests waiting for your manager approval',
    can(actor, 'approve_l2') && `requests over ${limit} waiting for director approval`,
    can(actor, 'retry_erp') && 'approved requests that failed to reach the ERP',
    'your requests that an approver put on hold',
  ].filter(Boolean)

  return (
    <>
      <PageTitle>Inbox</PageTitle>
      <p className="mb-4 text-muted-foreground">Shows {parts.join(', ')}.</p>
      <QueryState isPending={inbox.isPending} error={inbox.error}>
        {() =>
          inbox.data!.length ? (
            <div className="grid gap-3">
              {inbox.data!.map((r) => {
                const note =
                  r.status === 'failed'
                    ? r.erpError
                    : r.status === 'hold'
                      ? r.history.filter((h) => h.action === 'Put on hold').at(-1)?.note
                      : null
                return (
                  <Panel as="article" key={r.id} className="p-4" aria-labelledby={`inbox-${r.id}`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 id={`inbox-${r.id}`} className="text-base">
                          <Link to={`/requests/${r.id}`} className="font-semibold text-brand hover:underline">
                            {r.id}
                          </Link>{' '}
                          <b>{r.title}</b>
                        </h2>
                        <p className="text-sm text-muted-foreground">
                          {r.requesterName} · {r.department} · {r.vendorName} · needed by {formatDate(r.neededBy)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[22px] font-semibold tracking-tight">{formatMXN(requestTotal(r))}</p>
                        <StatusChip status={r.status} />
                      </div>
                    </div>
                    {note != null ? (
                      <p className="mt-2 rounded-xl bg-muted p-2.5 text-sm">{note}</p>
                    ) : (
                      <p className="mt-2 text-sm">{r.justification}</p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <ActionBar request={r} className="contents" />
                      <IconButton label="Open request" icon={<ArrowUpRight />} onClick={() => navigate(`/requests/${r.id}`)} />
                    </div>
                  </Panel>
                )
              })}
            </div>
          ) : (
            <EmptyState>Nothing waiting. You're all caught up.</EmptyState>
          )
        }
      </QueryState>
    </>
  )
}
