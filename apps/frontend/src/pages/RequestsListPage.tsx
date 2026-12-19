import { Plus, Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import type { PerPage, StatusFilter } from '@/api/types'
import { EmptyState, PageTitle, QueryState } from '@/components/common/Panel'
import { Pagination } from '@/components/requests/Pagination'
import { RequestsTable } from '@/components/requests/RequestsTable'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { can } from '@/domain/permissions'
import { useActor } from '@/hooks/useActor'
import { useRequests } from '@/hooks/useApi'

const FILTERS: StatusFilter[] = ['all', 'draft', 'wait', 'hold', 'rejected', 'sent', 'failed']
const isFilter = (v: string | null): v is StatusFilter => FILTERS.includes(v as StatusFilter)
const isPerPage = (n: number): n is PerPage => n === 5 || n === 10 || n === 20

export function RequestsListPage() {
  const { t } = useTranslation()
  const actor = useActor()!
  const [params, setParams] = useSearchParams()
  const search = params.get('q') ?? ''
  const rawStatus = params.get('status')
  const status: StatusFilter = isFilter(rawStatus) ? rawStatus : 'all'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const perRaw = Number(params.get('per'))
  const perPage: PerPage = isPerPage(perRaw) ? perRaw : 5

  const list = useRequests({ search, status, page, perPage })

  /** Updates the URL; any change other than the page goes back to page 1. */
  const update = (patch: Record<string, string | number | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '' || (k === 'status' && v === 'all')) next.delete(k)
      else next.set(k, String(v))
    }
    if (!('page' in patch)) next.delete('page')
    setParams(next, { replace: true })
  }

  const viewAll = can(actor, 'view_all')
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <PageTitle>{t(viewAll ? 'nav.allRequests' : 'nav.myRequests')}</PageTitle>
        {can(actor, 'create_request') && (
          <Button asChild>
            <Link to="/requests/new">
              <Plus />
              {t('nav.newRequest')}
            </Link>
          </Button>
        )}
      </div>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            className="pl-9"
            placeholder={t('list.search')}
            aria-label={t('list.searchLabel')}
            value={search}
            onChange={(e) => update({ q: e.target.value })}
          />
        </div>
        <Select value={status} onValueChange={(v) => update({ status: v })}>
          <SelectTrigger className="w-full sm:w-[240px]" aria-label={t('list.filterLabel')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FILTERS.map((f) => (
              <SelectItem key={f} value={f}>
                {t(`filters.${f}`)}
                {list.data ? ` (${list.data.counts[f]})` : ''}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <QueryState isPending={list.isPending} error={list.error}>
        {() => {
          const d = list.data!
          if (!d.total) return <EmptyState>{t('list.empty')}</EmptyState>
          return (
            <>
              <RequestsTable rows={d.items} />
              <Pagination
                page={d.page}
                pageCount={d.pageCount}
                perPage={perPage}
                total={d.total}
                onPage={(p) => update({ page: p })}
                onPerPage={(n) => update({ per: n })}
              />
            </>
          )
        }}
      </QueryState>
    </>
  )
}
