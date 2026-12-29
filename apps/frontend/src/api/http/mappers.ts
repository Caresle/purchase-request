import {
  PERMISSIONS,
  type Department,
  type HistoryEntry,
  type HistoryEvent,
  type NewRequestInput,
  type Permission,
  type PurchaseRequest,
  type RequestStatus,
  type ReviewStage,
  type Role,
  type Session,
  type User,
  type Vendor,
} from '../types'

/** Rows as the Flask API returns them, and how they become the types the app uses. */

interface PermissionRow {
  text_key: string
}

export interface UserRow {
  user_id: number
  username: string
  email: string
  role_id: number
  role_name: string
  is_active: boolean
  permissions: PermissionRow[]
}

export const toUser = (r: UserRow): User => ({
  id: String(r.user_id),
  name: r.username,
  email: r.email,
  department: null, // the database doesn't have these two for users
  lastSignInAt: null,
  roleId: String(r.role_id),
  active: r.is_active,
})

export interface DepartmentRow {
  department_id: number
  name: string
}

export interface VendorRow {
  vendor_id: number
  name: string
  is_active: boolean
}

export interface RoleRow {
  role_id: number
  name: string
  permissions: PermissionRow[]
}

const toPermissions = (rows: PermissionRow[]) =>
  rows.map((p) => p.text_key).filter((k): k is Permission => (PERMISSIONS as readonly string[]).includes(k))

export const toDepartment = (r: DepartmentRow): Department => ({ id: String(r.department_id), name: r.name })

export const toVendor = (r: VendorRow): Vendor => ({ id: String(r.vendor_id), name: r.name, active: r.is_active })

export const toRole = (r: RoleRow): Role => ({
  id: String(r.role_id),
  name: r.name,
  description: '',
  permissions: toPermissions(r.permissions),
})

export const toSession = (token: string, r: UserRow): Session => ({
  token,
  user: toUser(r),
  role: toRole({ role_id: r.role_id, name: r.role_name, permissions: r.permissions }),
})

// ---- Requests -----------------------------------------------------------------

export interface RequestRow {
  request_id: number
  name: string
  department_id: number | null
  department: string | null
  vendor_id: number | null
  vendor: string | null
  description: string | null
  status: RequestStatus
  user_id: number
  username: string
  created_at: string
  needed_by: string | null
  details: { item_name: string; qty: number; unit_price: number }[]
  /** Status changes after the draft, the oldest first. */
  history: { status: RequestStatus; created_at: string }[]
}

/** The app shows and links the request 12 as "PR-12". */
export const requestId = (n: number) => `PR-${n}`

/** SQL Server saves UTC, but the text doesn't say it: without the Z it would be read as local time. */
const toIso = (utc: string) => new Date(`${utc}Z`).toISOString()

const isStage = (s: RequestStatus): s is ReviewStage => s === 'submitted' || s === 'director'

/** What happened, from the status before and after. */
function eventOf(from: RequestStatus, to: RequestStatus): HistoryEvent {
  switch (to) {
    case 'draft':
      return 'created'
    case 'submitted':
      return from === 'draft' ? 'submitted' : 'back_in_review'
    case 'director':
      return from === 'submitted' ? 'escalated' : 'back_in_review'
    case 'approved':
      return from === 'failed' ? 'retried' : from === 'director' ? 'approved_director' : 'approved_manager'
    case 'hold':
      return 'held'
    case 'rejected':
      return 'rejected'
    case 'sent':
      return 'po_created'
    case 'failed':
      return 'erp_failed'
  }
}

function toHistory(r: RequestRow): HistoryEntry[] {
  // Only the requester can create and submit. For the rest, the database doesn't save who did it.
  const requester = { actorId: String(r.user_id), actorName: r.username }
  const unknown = { actorId: null, actorName: '' }
  return [
    { at: toIso(r.created_at), ...requester, event: 'created', note: '' },
    ...r.history.map((h, i): HistoryEntry => {
      const event = eventOf(r.history[i - 1]?.status ?? 'draft', h.status)
      return { at: toIso(h.created_at), ...(event === 'submitted' ? requester : unknown), event, note: '' }
    }),
  ]
}

export const toRequest = (r: RequestRow): PurchaseRequest => ({
  id: requestId(r.request_id),
  title: r.name,
  departmentId: r.department_id === null ? null : String(r.department_id),
  department: r.department,
  requesterId: String(r.user_id),
  requesterName: r.username,
  vendorId: r.vendor_id === null ? null : String(r.vendor_id),
  vendorName: r.vendor ?? '—',
  neededBy: r.needed_by?.slice(0, 10) ?? null,
  justification: r.description ?? '',
  lines: r.details.map((d) => ({ itemId: null, description: d.item_name, quantity: d.qty, unitPrice: d.unit_price })),
  status: r.status,
  // Same rule as p_pr_status_request: the last review step it went through
  stage:
    r.status === 'hold' || r.status === 'rejected' ? (r.history.map((h) => h.status).findLast(isStage) ?? null) : null,
  poNumber: null,
  erpError: null,
  history: toHistory(r),
})

export const toRequestBody = (r: NewRequestInput) => ({
  name: r.title,
  department_id: r.departmentId === null ? null : Number(r.departmentId),
  vendor_id: r.vendorId === null ? null : Number(r.vendorId),
  description: r.justification || null,
  needed_by: r.neededBy,
  details: r.lines.map((l) => ({ item_name: l.description, qty: l.quantity, unit_price: l.unitPrice })),
})
