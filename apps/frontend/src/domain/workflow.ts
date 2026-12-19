import type {
  HistoryEntry,
  PurchaseOrder,
  PurchaseRequest,
  RequestAction,
  RequestStatus,
  StatusFilter,
} from '@/api/types'
import { requestTotal } from './money'
import { can, type Actor } from './permissions'

export interface WorkflowContext {
  approvalLimit: number
  now?: () => Date
}

export class WorkflowError extends Error {
  readonly code: 'forbidden' | 'comment_required' | 'invalid'
  constructor(code: WorkflowError['code'], message: string) {
    super(message)
    this.name = 'WorkflowError'
    this.code = code
  }
}

export const STATUS_LABEL: Record<RequestStatus, string> = {
  draft: 'Draft',
  submitted: 'Waiting for manager',
  director: 'Waiting for director',
  hold: 'On hold',
  approved: 'Approved · sending to ERP',
  sent: 'Sent to ERP',
  rejected: 'Rejected',
  failed: 'ERP sync failed',
}

/** Actions that open a dialog and need a non-empty comment. */
export const COMMENT_REQUIRED: ReadonlySet<RequestAction> = new Set(['hold', 'reject', 'answer'])

export const needsDirector = (r: Pick<PurchaseRequest, 'lines'>, approvalLimit: number) =>
  requestTotal(r) > approvalLimit

export const isOwn = (r: PurchaseRequest, actor: Actor) => r.requesterId === actor.user.id

export const canView = (r: PurchaseRequest, actor: Actor) => can(actor, 'view_all') || isOwn(r, actor)

/** Can this actor approve (or hold / reject) at the given review stage? Never their own request. */
function isApproverFor(r: PurchaseRequest, actor: Actor, stage: RequestStatus | null) {
  if (isOwn(r, actor)) return false
  if (stage === 'submitted') return can(actor, 'approve_l1')
  if (stage === 'director') return can(actor, 'approve_l2')
  return false
}

/** The buttons an actor may use on a request, in display order. */
export function availableActions(r: PurchaseRequest, actor: Actor): RequestAction[] {
  if (!actor.user.active) return []
  const out: RequestAction[] = []
  const own = isOwn(r, actor)
  const s = r.status

  if (own) {
    if (s === 'draft' && can(actor, 'create_request')) out.push('submit', 'delete')
    if (s === 'hold') out.push('answer')
    if (s === 'rejected' && can(actor, 'create_request')) out.push('copy')
  }
  if ((s === 'submitted' || s === 'director') && isApproverFor(r, actor, s)) {
    out.push('approve', 'hold', 'reject')
  }
  if (s === 'hold' && isApproverFor(r, actor, r.stage)) out.push('resume', 'reject')
  if (s === 'failed' && can(actor, 'retry_erp')) out.push('retry')
  return out
}

export function assertAllowed(r: PurchaseRequest, action: RequestAction, actor: Actor) {
  if (!availableActions(r, actor).includes(action)) {
    throw new WorkflowError('forbidden', `You can't ${action} ${r.id} in its current state.`)
  }
}

/** Requests waiting on this actor: approvals, ERP retries, and their own requests on hold. */
export function isInInbox(r: PurchaseRequest, actor: Actor): boolean {
  if (!actor.user.active) return false
  const own = isOwn(r, actor)
  const stage = r.status === 'hold' ? r.stage : r.status
  if (!own && (r.status === 'submitted' || r.status === 'director' || r.status === 'hold')) {
    if (isApproverFor(r, actor, stage)) return true
  }
  if (r.status === 'failed' && can(actor, 'retry_erp')) return true
  return own && r.status === 'hold'
}

/** Whether the Inbox tab is shown (mockup: approvers always, others only when something waits). */
export const showsInbox = (actor: Actor, inboxCount: number) =>
  can(actor, 'approve_l1') || can(actor, 'approve_l2') || can(actor, 'retry_erp') || inboxCount > 0

export function matchesFilter(r: Pick<PurchaseRequest, 'status'>, f: StatusFilter): boolean {
  if (f === 'all') return true
  if (f === 'wait') return r.status === 'submitted' || r.status === 'director'
  if (f === 'sent') return r.status === 'sent' || r.status === 'approved'
  return r.status === f
}

export const lastActivity = (r: PurchaseRequest) => r.history.at(-1)?.at ?? ''

function entry(actor: Actor | null, action: string, note: string, ctx: WorkflowContext): HistoryEntry {
  return {
    at: (ctx.now?.() ?? new Date()).toISOString(),
    actorId: actor?.user.id ?? null,
    actorName: actor?.user.name ?? 'System',
    action,
    note,
  }
}

export interface TransitionResult {
  request: PurchaseRequest
  /** True when the request just moved to "approved" and must be sent to the ERP. */
  sendToErp: boolean
}

/**
 * Applies a state-changing action and returns a new request. Throws WorkflowError when the
 * actor may not do it, or a required comment is missing. "delete" and "copy" create or remove
 * records, so the API handles them after calling assertAllowed().
 */
export function transition(
  r: PurchaseRequest,
  action: Exclude<RequestAction, 'delete' | 'copy'>,
  actor: Actor,
  ctx: WorkflowContext,
  comment = '',
): TransitionResult {
  assertAllowed(r, action, actor)
  const note = comment.trim()
  if (COMMENT_REQUIRED.has(action) && !note) {
    throw new WorkflowError('comment_required', 'A comment is required.')
  }
  const log = (a: string, n = note) => [...r.history, entry(actor, a, n, ctx)]

  switch (action) {
    case 'submit':
      return { request: { ...r, status: 'submitted', history: log('Submitted for approval') }, sendToErp: false }
    case 'approve': {
      if (r.status === 'submitted' && needsDirector(r, ctx.approvalLimit)) {
        return {
          request: {
            ...r,
            status: 'director',
            history: log('Approved (manager)', 'Over the limit, needs director approval.'),
          },
          sendToErp: false,
        }
      }
      const label = r.status === 'director' ? 'Approved (director)' : 'Approved (manager)'
      return { request: { ...r, status: 'approved', history: log(label, '') }, sendToErp: true }
    }
    case 'hold':
      return {
        request: { ...r, stage: r.status as 'submitted' | 'director', status: 'hold', history: log('Put on hold') },
        sendToErp: false,
      }
    case 'reject':
      return {
        request: {
          ...r,
          stage: r.status === 'hold' ? r.stage : (r.status as 'submitted' | 'director'),
          status: 'rejected',
          history: log('Rejected'),
        },
        sendToErp: false,
      }
    case 'answer':
      return {
        request: { ...r, status: r.stage ?? 'submitted', history: log('Answered and sent back') },
        sendToErp: false,
      }
    case 'resume':
      return { request: { ...r, status: r.stage ?? 'submitted', history: log('Resumed review', '') }, sendToErp: false }
    case 'retry':
      return {
        request: { ...r, status: 'approved', erpError: null, history: log('Retried ERP sync', '') },
        sendToErp: true,
      }
  }
}

/** Records the ERP outcome for a request in "approved". */
export function completeErp(
  r: PurchaseRequest,
  outcome: { ok: true; order: PurchaseOrder } | { ok: false; error: string; note: string },
  ctx: WorkflowContext,
): PurchaseRequest {
  if (r.status !== 'approved') return r
  if (outcome.ok) {
    return {
      ...r,
      status: 'sent',
      poNumber: outcome.order.number,
      erpError: null,
      history: [...r.history, entry(null, 'Purchase order created in Mock ERP', outcome.order.number, ctx)],
    }
  }
  return {
    ...r,
    status: 'failed',
    erpError: outcome.error,
    history: [...r.history, entry(null, 'ERP sync failed', outcome.note, ctx)],
  }
}

// ---- Progress steps ---------------------------------------------------------

export type StepState = 'done' | 'current' | 'hold' | 'error' | 'todo'
export interface Step {
  label: string
  state: StepState
  note: string
}

export function progressSteps(r: PurchaseRequest, approvalLimit: number): Step[] {
  const big = needsDirector(r, approvalLimit)
  const labels = ['Draft', 'Submitted', 'Manager approval', ...(big ? ['Director approval'] : []), 'Purchase order in ERP']
  const erp = labels.length - 1
  const stageIndex = (s: string | null) => (s === 'director' ? 3 : 2)

  let cur = 0
  let mode: 'current' | 'hold' | 'error' = 'current'
  switch (r.status) {
    case 'draft': cur = 0; break
    case 'submitted': cur = 2; break
    case 'director': cur = 3; break
    case 'hold': cur = stageIndex(r.stage); mode = 'hold'; break
    case 'rejected': cur = stageIndex(r.stage); mode = 'error'; break
    case 'approved': cur = erp; break
    case 'failed': cur = erp; mode = 'error'; break
    case 'sent': cur = erp + 1; break
  }
  return labels.map((label, i) => {
    if (i < cur) return { label, state: 'done', note: '' }
    if (i > cur) return { label, state: 'todo', note: '' }
    const note =
      mode === 'hold' ? 'on hold' : mode === 'error' ? (r.status === 'failed' ? 'failed' : 'rejected') : 'now'
    return { label, state: mode, note }
  })
}
