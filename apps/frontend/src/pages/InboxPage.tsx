import { ArrowUpRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { EmptyState, PageTitle, Panel, QueryState } from '@/components/common/Panel'
import { IconButton } from '@/components/common/IconButton'
import { ActionBar } from '@/components/requests/ActionBar'
import { StatusChip } from '@/components/requests/StatusChip'
import { can } from '@/domain/permissions'
import { formatMXN, requestTotal } from '@/domain/money'
import { useActor } from '@/hooks/useActor'
import { useInbox, useSettings } from '@/hooks/useApi'
import { departmentName } from '@/i18n/labels'
import { formatDate } from '@/lib/format'


export function InboxPage() {
  const { t, i18n } = useTranslation()
  const actor = useActor()!
  const inbox = useInbox()
  const settings = useSettings()
  const navigate = useNavigate()
  const limit = formatMXN(settings.data?.approvalLimit ?? 50_000)

  const parts = [
    can(actor, 'approve_l1') && t('inbox.partL1'),
    can(actor, 'approve_l2') && t('inbox.partL2', { limit }),
    can(actor, 'retry_erp') && t('inbox.partRetry'),
    t('inbox.partHold'),
  ].filter(Boolean)
  // "a, b, and c" / "a, b y c" in the user's language.
  const list = new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(parts as string[])

  return (
    <>
      <PageTitle>{t('inbox.title')}</PageTitle>
      <p className="mb-4 text-muted-foreground">{t('inbox.shows', { parts: list })}</p>
      <QueryState isPending={inbox.isPending} error={inbox.error}>
        {() =>
          inbox.data!.length ? (
            <div className="grid gap-3">
              {inbox.data!.map((r) => {
                const note =
                  r.status === 'failed'
                    ? r.erpError
                    : r.status === 'hold'
                      ? r.history.filter((h) => h.event === 'held').at(-1)?.note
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
                          {r.requesterName} · {departmentName(t, r.department)} · {r.vendorName} ·{' '}
                          {t('inbox.neededBy', { date: formatDate(r.neededBy) })}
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
                      <IconButton label={t('inbox.open')} icon={<ArrowUpRight />} onClick={() => navigate(`/requests/${r.id}`)} />
                    </div>
                  </Panel>
                )
              })}
            </div>
          ) : (
            <EmptyState>{t('inbox.empty')}</EmptyState>
          )
        }
      </QueryState>
    </>
  )
}
