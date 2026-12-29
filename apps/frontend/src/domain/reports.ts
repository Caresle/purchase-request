import type { DashboardStats, PurchaseRequest } from '@/api/types'
import { requestTotal } from './money'

/** Total per department, the biggest first. */
export function spendingByDepartment(rs: PurchaseRequest[]): DashboardStats['spendingByDepartment'] {
  const totals = new Map<string | null, number>()
  for (const r of rs) totals.set(r.department, (totals.get(r.department) ?? 0) + requestTotal(r))
  return [...totals]
    .map(([department, total]) => ({ department, total }))
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total)
}
