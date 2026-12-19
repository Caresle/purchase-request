import type {
  HistoryEntry,
  HistoryEvent,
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

/** A broken workflow rule. `key` is a translation key; the message is English, for logs. */
export class WorkflowError extends Error {
  readonly code: 'forbidden' | 'comment_required' | 'invalid'
  readonly key: string
  readonly params?: Record<string, string>
  constructor(code: WorkflowError['code'], message: string, key: string, params?: Record<string, string>) {
    super(message)
    this.name = 'WorkflowError'
    this.code = code
    this.key = key
    this.params = params
  }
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
    throw new WorkflowError('forbidden', `You can't ${action} ${r.id} in its current state.`, 'errors.actionNotAllowed', {
      id: r.id,
    })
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

export function entry(
  actor: Actor | null,
  event: HistoryEvent,
  note: string,
  ctx: WorkflowContext,
  params?: Record<string, string>,
): HistoryEntry {
  return {
    at: (ctx.now?.() ?? new Date()).toISOString(),
    actorId: actor?.user.id ?? null,
    actorName: actor?.user.name ?? 'System',
    event,
    note,
    ...(params ? { params } : {}),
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
    throw new WorkflowError('comment_required', 'A comment is required.', 'errors.commentRequired')
  }
  const log = (a: HistoryEvent, n = note) => [...r.history, entry(actor, a, n, ctx)]

  switch (action) {
    case 'submit':
      return { request: { ...r, status: 'submitted', history: log('submitted') }, sendToErp: false }
    case 'approve': {
      if (r.status === 'submitted' && needsDirector(r, ctx.approvalLimit)) {
        return {
          request: {
            ...r,
            status: 'director',
            history: log('escalated', ''),
          },
          sendToErp: false,
        }
      }
      const event = r.status === 'director' ? 'approved_director' : 'approved_manager'
      return { request: { ...r, status: 'approved', history: log(event, '') }, sendToErp: true }
    }
    case 'hold':
      return {
        request: { ...r, stage: r.status as 'submitted' | 'director', status: 'hold', history: log('held') },
        sendToErp: false,
      }
    case 'reject':
      return {
        request: {
          ...r,
          stage: r.status === 'hold' ? r.stage : (r.status as 'submitted' | 'director'),
          status: 'rejected',
          history: log('rejected'),
        },
        sendToErp: false,
      }
    case 'answer':
      return {
        request: { ...r, status: r.stage ?? 'submitted', history: log('answered') },
        sendToErp: false,
      }
    case 'resume':
      return { request: { ...r, status: r.stage ?? 'submitted', history: log('resumed', '') }, sendToErp: false }
    case 'retry':
      return {
        request: { ...r, status: 'approved', erpError: null, history: log('retried', '') },
        sendToErp: true,
      }
  }
}

/** Records the ERP outcome for a request in "approved". */
export function completeErp(
  r: PurchaseRequest,
  outcome: { ok: true; order: PurchaseOrder } | { ok: false; error: string; reason: string },
  ctx: WorkflowContext,
): PurchaseRequest {
  if (r.status !== 'approved') return r
  if (outcome.ok) {
    return {
      ...r,
      status: 'sent',
      poNumber: outcome.order.number,
      erpError: null,
      history: [...r.history, entry(null, 'po_created', outcome.order.number, ctx)],
    }
  }
  return {
    ...r,
    status: 'failed',
    erpError: outcome.error,
    history: [...r.history, entry(null, 'erp_failed', '', ctx, { reason: outcome.reason })],
  }
}

// ---- Progress steps ---------------------------------------------------------

export type StepState = 'done' | 'current' | 'hold' | 'error' | 'todo'
export type StepId = 'draft' | 'submitted' | 'manager' | 'director' | 'erp'
/** Why the current step is marked: the UI turns it into "now", "on hold", "rejected" or "failed". */
export type StepNote = 'current' | 'hold' | 'rejected' | 'failed' | null
export interface Step {
  id: StepId
  state: StepState
  note: StepNote
}

export function progressSteps(r: PurchaseRequest, approvalLimit: number): Step[] {
  const big = needsDirector(r, approvalLimit)
  const ids: StepId[] = ['draft', 'submitted', 'manager', ...(big ? (['director'] as const) : []), 'erp']
  const erp = ids.length - 1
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
  return ids.map((id, i) => {
    if (i < cur) return { id, state: 'done', note: null }
    if (i > cur) return { id, state: 'todo', note: null }
    const note: StepNote = mode === 'hold' ? 'hold' : mode === 'error' ? (r.status === 'failed' ? 'failed' : 'rejected') : 'current'
    return { id, state: mode, note }
  })
}
