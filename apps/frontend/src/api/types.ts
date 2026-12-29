/**
 * Data the app works with. The mock API stores it like this; for the Flask API see http/mappers.ts.
 * Dates are ISO-8601 strings, money is MXN as a plain number.
 */

export const PERMISSIONS = [
  'create_request',
  'view_all',
  'approve_l1',
  'approve_l2',
  'retry_erp',
  'settings',
  'manage_users',
  'manage_roles',
] as const
export type Permission = (typeof PERMISSIONS)[number]

export interface Department {
  id: string
  name: string
}

export const REQUEST_STATUSES = [
  'draft',
  'submitted',
  'director',
  'hold',
  'approved',
  'sent',
  'rejected',
  'failed',
] as const
export type RequestStatus = (typeof REQUEST_STATUSES)[number]

/** The review step a request was in when it was put on hold or rejected. */
export type ReviewStage = 'submitted' | 'director'

export interface Role {
  id: string
  name: string
  description: string
  permissions: Permission[]
}

export interface User {
  id: string
  name: string
  email: string
  /** Name of the department. */
  department: string | null
  roleId: string
  active: boolean
  lastSignInAt: string | null
}

export interface LineItem {
  itemId: string | null
  description: string
  quantity: number
  unitPrice: number
}

/**
 * What happened, as a code the UI translates. Free text (comments, PO numbers, ERP messages)
 * goes in `note`; values a translation needs go in `params`.
 * `back_in_review` is answered or resumed, when the API doesn't tell which one.
 */
export const HISTORY_EVENTS = [
  'created',
  'copied',
  'submitted',
  'approved_manager',
  'escalated',
  'approved_director',
  'held',
  'rejected',
  'answered',
  'resumed',
  'back_in_review',
  'retried',
  'po_created',
  'erp_failed',
] as const
export type HistoryEvent = (typeof HISTORY_EVENTS)[number]

export interface HistoryEntry {
  at: string
  actorId: string | null
  /** Empty when the API doesn't tell who did it. */
  actorName: string
  event: HistoryEvent
  note: string
  params?: Record<string, string>
}

export interface PurchaseRequest {
  id: string
  title: string
  departmentId: string | null
  /** Name of the department. */
  department: string | null
  requesterId: string
  requesterName: string
  vendorId: string | null
  vendorName: string
  neededBy: string | null
  justification: string
  lines: LineItem[]
  status: RequestStatus
  stage: ReviewStage | null
  poNumber: string | null
  erpError: string | null
  history: HistoryEntry[]
}

export type ErpAdapter = 'mock'

export interface Settings {
  approvalLimit: number
  erpAdapter: ErpAdapter
  simulateErpFailure: boolean
}

export const REQUEST_ACTIONS = [
  'submit',
  'delete',
  'approve',
  'hold',
  'reject',
  'answer',
  'resume',
  'retry',
  'copy',
] as const
export type RequestAction = (typeof REQUEST_ACTIONS)[number]

/** Filter values of the status dropdown: "wait" and "sent" group two statuses each. */
export type StatusFilter = 'all' | 'draft' | 'wait' | 'hold' | 'rejected' | 'sent' | 'failed'

export type PerPage = 5 | 10 | 20

export interface RequestQuery {
  search?: string
  status?: StatusFilter
  page?: number
  perPage?: PerPage
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  perPage: number
  pageCount: number
  /** Count per filter value, for the dropdown labels, over everything the user can see. */
  counts: Record<StatusFilter, number>
}

export interface NewRequestInput {
  title: string
  departmentId: string | null
  vendorId: string | null
  neededBy: string | null
  justification: string
  lines: LineItem[]
}

export interface NewUserInput {
  name: string
  email: string
  password: string
  roleId: string
}

export interface ActivityEntry extends HistoryEntry {
  requestId: string
}

export interface DashboardStats {
  waiting: number
  onHold: number
  sentCount: number
  sentTotal: number
  erpIssues: number
  inboxCount: number
  byStatus: { status: RequestStatus; count: number }[]
  spendingByDepartment: { department: string | null; total: number }[]
  recentActivity: ActivityEntry[]
}

export interface Session {
  token: string
  user: User
  role: Role | null
}

// ---- ERP ------------------------------------------------------------------

export interface Vendor {
  id: string
  name: string
  active: boolean
}

export interface CatalogItem {
  id: string
  name: string
  unitPrice: number
}

export interface PurchaseOrder {
  number: string
  requestId: string
  vendorId: string | null
  total: number
  createdAt: string
}

/** Every ERP adapter implements this. Method names follow the backend's snake_case. */
export interface ErpConnector {
  readonly name: string
  list_vendors(): Promise<Vendor[]>
  list_items(): Promise<CatalogItem[]>
  /** Rejects with an ErpError when the ERP refuses or times out. */
  create_purchase_order(request: PurchaseRequest): Promise<PurchaseOrder>
  get_purchase_order(number: string): Promise<PurchaseOrder | null>
}
