import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table'
import { useNavigate } from 'react-router'
import type { PurchaseRequest } from '@/api/types'
import { formatMXN, requestTotal } from '@/domain/money'
import { lastActivity } from '@/domain/workflow'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { StatusChip } from './StatusChip'

const features = tableFeatures({})
const col = createColumnHelper<typeof features, PurchaseRequest>()

// Module scope keeps the column definitions stable between renders.
const columns = col.columns([
  col.accessor('id', {
    header: 'Request',
    cell: (info) => (
      <>
        <b>{info.getValue()}</b>
        <br className="hidden sm:inline" /> <span className="text-muted-foreground sm:text-foreground">{info.row.original.title}</span>
      </>
    ),
  }),
  col.accessor('department', { header: 'Department' }),
  col.accessor('requesterName', { header: 'Requester' }),
  col.accessor((r) => requestTotal(r), {
    id: 'total',
    header: 'Total',
    cell: (info) => formatMXN(info.getValue()),
  }),
  col.accessor('status', { header: 'Status', cell: (info) => <StatusChip status={info.getValue()} /> }),
  col.accessor((r) => lastActivity(r), {
    id: 'updated',
    header: 'Updated',
    cell: (info) => formatDateTime(info.getValue()),
  }),
])

const CELL_CLASS: Record<string, string> = {
  total: 'sm:text-right font-semibold whitespace-nowrap',
  updated: 'text-sm text-muted-foreground whitespace-nowrap',
}
const EMPTY: PurchaseRequest[] = []

/** Rows come already filtered and paginated by the API, so the table only renders. */
export function RequestsTable({ rows }: { rows: PurchaseRequest[] | undefined }) {
  const navigate = useNavigate()
  const table = useTable({ features, columns, data: rows ?? EMPTY, getRowId: (r) => r.id })

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <table className="stack w-full text-left">
        <thead className="bg-muted text-sm">
          {table.getHeaderGroups().map((g) => (
            <tr key={g.id}>
              {g.headers.map((h) => (
                <th key={h.id} scope="col" className={cn('p-3 font-semibold', h.column.id === 'total' && 'text-right')}>
                  <table.FlexRender header={h} />
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody className="divide-y">
          {table.getRowModel().rows.map((row) => (
            <tr
              key={row.id}
              tabIndex={0}
              aria-label={`Open ${row.original.id}: ${row.original.title}`}
              onClick={() => navigate(`/requests/${row.original.id}`)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  navigate(`/requests/${row.original.id}`)
                }
              }}
              className="cursor-pointer px-3 outline-none hover:bg-muted focus-visible:bg-muted sm:px-0"
            >
              {row.getAllCells().map((cell) => (
                <td
                  key={cell.id}
                  data-label={String(cell.column.columnDef.header ?? '')}
                  className={cn('sm:p-3', CELL_CLASS[cell.column.id])}
                >
                  <table.FlexRender cell={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
