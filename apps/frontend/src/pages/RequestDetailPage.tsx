import { ArrowLeft } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { Link, Navigate, useParams } from 'react-router'
import { isApiError, isMock } from '@/api'
import type { PurchaseRequest } from '@/api/types'
import { Panel, QueryState } from '@/components/common/Panel'
import { ActionBar } from '@/components/requests/ActionBar'
import { StatusChip } from '@/components/requests/StatusChip'
import { Stepper } from '@/components/requests/Stepper'
import { formatMXN, lineSubtotal, requestTotal } from '@/domain/money'
import { availableActions, progressSteps } from '@/domain/workflow'
import { useActor } from '@/hooks/useActor'
import { useRequest, useSettings, useWhoCan } from '@/hooks/useApi'
import { actorName, departmentName, historyEvent, historyNote, joinParts } from '@/i18n/labels'
import { formatDate, formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Explains who has to act next when the current user can't. */
function WaitingHint({ request: r }: { request: PurchaseRequest }) {
  const { t, i18n } = useTranslation()
  const names = (list: string[] | undefined) =>
    list?.length ? new Intl.ListFormat(i18n.language, { type: 'disjunction' }).format(list) : t('detail.nobody')
  const s = r.status
  const l1 = useWhoCan('approve_l1', s === 'submitted')
  const l2 = useWhoCan('approve_l2', s === 'director')
  const retry = useWhoCan('retry_erp', s === 'failed')
  const text =
    s === 'draft'
      ? t('detail.hints.draft', { name: r.requesterName })
      : s === 'submitted'
        ? t('detail.hints.waiting', { names: names(l1.data) })
        : s === 'director'
          ? t('detail.hints.waiting', { names: names(l2.data) })
          : s === 'hold'
            ? t('detail.hints.hold', { name: r.requesterName })
            : s === 'failed'
              ? t('detail.hints.failed', { names: names(retry.data) })
              : s === 'approved' && isMock
                ? t('detail.hints.approved')
                : ''
  return text ? <p className="mt-3 text-sm text-muted-foreground">{text}</p> : null
}

export function RequestDetailPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const actor = useActor()!
  const query = useRequest(id)
  const settings = useSettings()

  // Missing or not visible: back to the list, like the mockup.
  if (query.error && isApiError(query.error) && query.error.status === 404) return <Navigate to="/requests" replace />

  return (
    <QueryState isPending={query.isPending || settings.isPending} error={query.error ?? settings.error}>
      {() => {
        const r = query.data!
        const total = requestTotal(r)
        const canAct = availableActions(r, actor).length > 0
        return (
          <>
            <Link to="/requests" className="mb-3 inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand hover:underline">
              <ArrowLeft className="size-4" aria-hidden />
              {t('detail.back')}
            </Link>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-muted-foreground">
                  {r.id} · {departmentName(t, r.department)}
                </p>
                <h1 className="text-[30px] leading-[1.1] font-semibold">{r.title}</h1>
              </div>
              <div className="text-right">
                <p className="text-[30px] leading-tight font-semibold tracking-tight">{formatMXN(total)}</p>
                <StatusChip status={r.status} />
              </div>
            </div>

            <Panel className="mb-4 p-4" aria-label={t('detail.progress')}>
              <Stepper steps={progressSteps(r, settings.data!.approvalLimit)} />
              {r.status === 'sent' && (
                <p className="mt-3">
                  <Trans i18nKey="detail.poCreated" values={{ po: r.poNumber }} components={{ b: <b /> }} />
                </p>
              )}
              {r.status === 'failed' && <p className="mt-3 text-bad-foreground">{r.erpError}</p>}
              {canAct ? <ActionBar request={r} className="mt-4 flex flex-wrap gap-2" /> : <WaitingHint request={r} />}
            </Panel>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <div className="grid content-start gap-4">
                <Panel className="p-4">
                  <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                    {[
                      [t('detail.requester'), r.requesterName],
                      [t('detail.vendor'), r.vendorName],
                      [t('detail.neededBy'), formatDate(r.neededBy)],
                      ...(isMock ? [[t('detail.erp'), 'Mock ERP']] : []),
                    ].map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-muted-foreground">{k}</dt>
                        <dd className="font-semibold">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-3 text-sm text-muted-foreground">{t('detail.justification')}</p>
                  <p>{r.justification || '—'}</p>
                </Panel>

                <Panel className="overflow-x-auto">
                  <table className="w-full text-left">
                    <caption className="sr-only">{t('detail.lineItems')}</caption>
                    <thead className="bg-muted text-sm">
                      <tr>
                        <th scope="col" className="p-3">{t('detail.item')}</th>
                        <th scope="col" className="p-3 text-right">{t('detail.qty')}</th>
                        <th scope="col" className="p-3 text-right">{t('detail.unitPrice')}</th>
                        <th scope="col" className="p-3 text-right">{t('detail.subtotal')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {r.lines.map((l, i) => (
                        <tr key={i}>
                          <td className="p-3">{l.description}</td>
                          <td className="p-3 text-right">{l.quantity}</td>
                          <td className="p-3 text-right whitespace-nowrap">{formatMXN(l.unitPrice)}</td>
                          <td className="p-3 text-right font-semibold whitespace-nowrap">{formatMXN(lineSubtotal(l))}</td>
                        </tr>
                      ))}
                      <tr>
                        <td className="p-3 font-semibold" colSpan={3}>{t('common.total')}</td>
                        <td className="p-3 text-right font-semibold whitespace-nowrap">{formatMXN(total)}</td>
                      </tr>
                    </tbody>
                  </table>
                </Panel>
              </div>

              <Panel className="content-start p-4">
                <h2 className="mb-2 text-xl font-semibold">{t('history.title')}</h2>
                <ol className="ml-1.5 border-l-2">
                  {[...r.history].reverse().map((e, i) => {
                    const note = historyNote(t, e)
                    return (
                    <li key={i} className="relative pb-4 pl-4">
                      <span
                        className={cn(
                          'absolute top-1.5 -left-[7px] size-3 rounded-full',
                          e.actorId ? 'bg-brand' : 'bg-muted-foreground',
                        )}
                        aria-hidden
                      />
                      <p className="leading-snug font-semibold">{historyEvent(t, e)}</p>
                      <p className="text-[13px] text-muted-foreground">
                        {joinParts(actorName(t, e), formatDateTime(e.at))}
                      </p>
                      {note && <p className="mt-1 rounded-xl bg-muted px-2.5 py-1.5 text-sm">{note}</p>}
                    </li>
                    )
                  })}
                </ol>
              </Panel>
            </div>
          </>
        )
      }}
    </QueryState>
  )
}
