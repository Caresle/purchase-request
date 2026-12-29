import {
  REQUEST_STATUSES,
  type DashboardStats,
  type Page,
  type PurchaseRequest,
  type RequestQuery,
  type StatusFilter,
} from '@/api/types'
import { requestTotal } from './money'
import type { Actor } from './permissions'
import { isInInbox, lastActivity, matchesFilter } from './workflow'

const STATUS_FILTERS: StatusFilter[] = ['all', 'draft', 'wait', 'hold', 'rejected', 'sent', 'failed']

/** One page of the list: filtered, searched and with the latest activity first. */
export function toPage(rs: PurchaseRequest[], q: RequestQuery = {}): Page<PurchaseRequest> {
  const search = (q.search ?? '').trim().toLowerCase()
  const status = q.status ?? 'all'
  const perPage = q.perPage ?? 5
  const matches = rs
    .filter((r) => matchesFilter(r, status))
    .filter(
      (r) => !search || `${r.id} ${r.title} ${r.vendorName} ${r.requesterName}`.toLowerCase().includes(search),
    )
    .sort((a, b) => lastActivity(b).localeCompare(lastActivity(a)))
  const pageCount = Math.max(1, Math.ceil(matches.length / perPage))
  const page = Math.min(Math.max(1, q.page ?? 1), pageCount)
  return {
    items: matches.slice((page - 1) * perPage, page * perPage),
    total: matches.length,
    page,
    perPage,
    pageCount,
    counts: Object.fromEntries(
      STATUS_FILTERS.map((f) => [f, rs.filter((r) => matchesFilter(r, f)).length]),
    ) as Record<StatusFilter, number>,
  }
}

/** Total per department, the biggest first. */
function spendingByDepartment(rs: PurchaseRequest[]): DashboardStats['spendingByDepartment'] {
  const totals = new Map<string | null, number>()
  for (const r of rs) totals.set(r.department, (totals.get(r.department) ?? 0) + requestTotal(r))
  return [...totals]
    .map(([department, total]) => ({ department, total }))
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total)
}

/** The numbers of the home page, over the requests the user can see. */
export function toDashboard(rs: PurchaseRequest[], actor: Actor): DashboardStats {
  const sent = rs.filter((r) => r.status === 'sent' || r.status === 'approved')
  return {
    waiting: rs.filter((r) => r.status === 'submitted' || r.status === 'director').length,
    onHold: rs.filter((r) => r.status === 'hold').length,
    sentCount: sent.length,
    sentTotal: sent.reduce((a, r) => a + requestTotal(r), 0),
    erpIssues: rs.filter((r) => r.status === 'failed').length,
    inboxCount: rs.filter((r) => isInInbox(r, actor)).length,
    byStatus: REQUEST_STATUSES.map((status) => ({ status, count: rs.filter((r) => r.status === status).length })).filter(
      (x) => x.count > 0,
    ),
    spendingByDepartment: spendingByDepartment(sent),
    recentActivity: rs
      .flatMap((r) => r.history.map((h) => ({ ...h, requestId: r.id })))
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 7),
  }
}
