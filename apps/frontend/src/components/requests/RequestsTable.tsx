import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import type { PurchaseRequest } from '@/api/types'
import { formatMXN, requestTotal } from '@/domain/money'
import { lastActivity } from '@/domain/workflow'
import { departmentName } from '@/i18n/labels'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { StatusChip } from './StatusChip'

const features = tableFeatures({})
const col = createColumnHelper<typeof features, PurchaseRequest>()

// Module scope keeps the column definitions stable between renders. Headers are translated at render.
const columns = col.columns([
  col.accessor('id', {
    cell: (info) => (
      <>
        <b>{info.getValue()}</b>
        <br className="hidden sm:inline" /> <span className="text-muted-foreground sm:text-foreground">{info.row.original.title}</span>
      </>
    ),
  }),
  col.accessor('department', { cell: (info) => <Department value={info.getValue()} /> }),
  col.accessor('requesterName', {}),
  col.accessor((r) => requestTotal(r), {
    id: 'total',
    cell: (info) => formatMXN(info.getValue()),
  }),
  col.accessor('status', { cell: (info) => <StatusChip status={info.getValue()} /> }),
  col.accessor((r) => lastActivity(r), {
    id: 'updated',
    cell: (info) => formatDateTime(info.getValue()),
  }),
])

const HEADER = {
  id: 'list.columns.request',
  department: 'list.columns.department',
  requesterName: 'list.columns.requester',
  total: 'list.columns.total',
  status: 'list.columns.status',
  updated: 'list.columns.updated',
} as const
type ColumnId = keyof typeof HEADER

function Department({ value }: { value: PurchaseRequest['department'] }) {
  const { t } = useTranslation()
  return departmentName(t, value)
}

const CELL_CLASS: Record<string, string> = {
  total: 'sm:text-right font-semibold whitespace-nowrap',
  updated: 'text-sm text-muted-foreground whitespace-nowrap',
}
const EMPTY: PurchaseRequest[] = []

/** Rows come already filtered and paginated by the API, so the table only renders. */
export function RequestsTable({ rows }: { rows: PurchaseRequest[] | undefined }) {
  const { t } = useTranslation()
  const header = (id: string) => t(HEADER[id as ColumnId])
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
                  {header(h.column.id)}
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
              aria-label={t('list.openRow', { id: row.original.id, title: row.original.title })}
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
                  data-label={header(cell.column.id)}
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
