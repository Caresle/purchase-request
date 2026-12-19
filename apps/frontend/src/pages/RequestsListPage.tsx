import { Plus, Search } from 'lucide-react'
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

export const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'wait', label: 'Waiting for approval' },
  { value: 'hold', label: 'On hold' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'sent', label: 'Sent to ERP' },
  { value: 'failed', label: 'ERP sync failed' },
]
const isFilter = (v: string | null): v is StatusFilter => FILTERS.some((f) => f.value === v)
const isPerPage = (n: number): n is PerPage => n === 5 || n === 10 || n === 20

export function RequestsListPage() {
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
        <PageTitle>{viewAll ? 'All requests' : 'My requests'}</PageTitle>
        {can(actor, 'create_request') && (
          <Button asChild>
            <Link to="/requests/new">
              <Plus />
              New request
            </Link>
          </Button>
        )}
      </div>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            className="pl-9"
            placeholder="Search by ID, title, vendor or requester"
            aria-label="Search requests"
            value={search}
            onChange={(e) => update({ q: e.target.value })}
          />
        </div>
        <Select value={status} onValueChange={(v) => update({ status: v })}>
          <SelectTrigger className="w-full sm:w-[240px]" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FILTERS.map((f) => (
              <SelectItem key={f.value} value={f.value}>
                {f.label}
                {list.data ? ` (${list.data.counts[f.value]})` : ''}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <QueryState isPending={list.isPending} error={list.error}>
        {() => {
          const d = list.data!
          if (!d.total) return <EmptyState>No requests match. Try another status or search.</EmptyState>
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
