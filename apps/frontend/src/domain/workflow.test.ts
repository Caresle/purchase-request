import { describe, expect, it } from 'vitest'
import { actor, actorWith, ana, bigLines, ctx, diego, luis, marta, request } from '@/test/fixtures'
import {
  availableActions,
  completeErp,
  isInInbox,
  matchesFilter,
  progressSteps,
  transition,
  WorkflowError,
} from './workflow'

const order = { number: 'PO-1', requestId: 'PR-1', vendorId: 'v1', total: 1000, createdAt: '' }

describe('approval path under the limit', () => {
  it('draft → submitted → approved (manager only) → sent', () => {
    let r = transition(request(), 'submit', actor(ana), ctx).request
    expect(r.status).toBe('submitted')

    const approved = transition(r, 'approve', actor(luis), ctx)
    expect(approved.request.status).toBe('approved')
    expect(approved.sendToErp).toBe(true)

    r = completeErp(approved.request, { ok: true, order }, ctx)
    expect(r.status).toBe('sent')
    expect(r.poNumber).toBe('PO-1')
    expect(r.history.map((h) => h.event)).toEqual(['submitted', 'approved_manager', 'po_created'])
    expect(r.history.at(-1)?.note).toBe('PO-1')
  })
})

describe('approval path over the limit', () => {
  const submitted = request({ status: 'submitted', lines: bigLines })

  it('manager approval moves it to the director instead of the ERP', () => {
    const res = transition(submitted, 'approve', actor(luis), ctx)
    expect(res.request.status).toBe('director')
    expect(res.request.history.at(-1)?.event).toBe('escalated')
    expect(res.sendToErp).toBe(false)
  })

  it('director approval sends it to the ERP', () => {
    const atDirector = transition(submitted, 'approve', actor(luis), ctx).request
    const res = transition(atDirector, 'approve', actor(marta), ctx)
    expect(res.request.status).toBe('approved')
    expect(res.sendToErp).toBe(true)
    expect(res.request.history.at(-1)?.event).toBe('approved_director')
  })

  it('uses the configured limit, not a hard-coded one', () => {
    const r = request({ status: 'submitted' }) // total 1,000
    expect(transition(r, 'approve', actor(luis), { ...ctx, approvalLimit: 500 }).request.status).toBe('director')
  })

  it('a total exactly at the limit needs only the manager', () => {
    const r = request({ status: 'submitted', lines: [{ itemId: null, description: 'x', quantity: 1, unitPrice: 50_000 }] })
    expect(transition(r, 'approve', actor(luis), ctx).request.status).toBe('approved')
  })

  it('a manager cannot approve at the director stage', () => {
    const r = request({ status: 'director', lines: bigLines })
    expect(availableActions(r, actor(luis))).toEqual([])
    expect(() => transition(r, 'approve', actor(luis), ctx)).toThrow(WorkflowError)
  })

  it('a director cannot approve at the manager stage', () => {
    expect(availableActions(request({ status: 'submitted' }), actor(marta))).toEqual([])
  })
})

describe('nobody approves their own request', () => {
  it('a manager sees no approve button on their own submitted request', () => {
    const own = request({ status: 'submitted', requesterId: luis.id, requesterName: luis.name })
    expect(availableActions(own, actor(luis))).not.toContain('approve')
    expect(() => transition(own, 'approve', actor(luis), ctx)).toThrowError(/can't approve/)
  })

  it('applies to a user holding both approval levels', () => {
    const both = actorWith(['create_request', 'approve_l1', 'approve_l2'])
    const own = request({ status: 'director', requesterId: both.user.id, lines: bigLines })
    expect(availableActions(own, both)).toEqual([])
  })

  it('also blocks hold, resume and reject on own requests', () => {
    const own = request({ status: 'hold', stage: 'submitted', requesterId: luis.id })
    expect(availableActions(own, actor(luis))).toEqual(['answer'])
  })
})

describe('comments', () => {
  const submitted = request({ status: 'submitted' })

  it.each(['hold', 'reject'] as const)('%s requires a comment', (a) => {
    expect(() => transition(submitted, a, actor(luis), ctx, '   ')).toThrowError(
      expect.objectContaining({ code: 'comment_required', key: 'errors.commentRequired' }),
    )
  })

  it('answer requires a comment', () => {
    const held = request({ status: 'hold', stage: 'submitted' })
    expect(() => transition(held, 'answer', actor(ana), ctx, '')).toThrow(/comment is required/)
  })

  it('stores the trimmed comment in the history', () => {
    const r = transition(submitted, 'reject', actor(luis), ctx, '  Repair first. ').request
    expect(r.history.at(-1)).toMatchObject({ event: 'rejected', note: 'Repair first.', actorId: 'luis' })
  })
})

describe('hold', () => {
  it('remembers the stage, and answer returns to it', () => {
    const atDirector = request({ status: 'director', lines: bigLines })
    const held = transition(atDirector, 'hold', actor(marta), ctx, 'Which model?').request
    expect(held).toMatchObject({ status: 'hold', stage: 'director' })

    expect(availableActions(held, actor(ana))).toEqual(['answer'])
    const answered = transition(held, 'answer', actor(ana), ctx, 'The 14" one').request
    expect(answered.status).toBe('director')
  })

  it('the approver of that stage can resume or reject', () => {
    const held = request({ status: 'hold', stage: 'submitted' })
    expect(availableActions(held, actor(luis))).toEqual(['resume', 'reject'])
    expect(availableActions(held, actor(marta))).toEqual([])
    expect(transition(held, 'resume', actor(luis), ctx).request.status).toBe('submitted')
  })

  it('rejecting from hold keeps the original stage', () => {
    const held = request({ status: 'hold', stage: 'submitted' })
    expect(transition(held, 'reject', actor(luis), ctx, 'No').request).toMatchObject({
      status: 'rejected',
      stage: 'submitted',
    })
  })
})

describe('requester actions', () => {
  it('owner of a draft can submit or delete', () => {
    expect(availableActions(request(), actor(ana))).toEqual(['submit', 'delete'])
  })

  it('others cannot touch a draft', () => {
    expect(availableActions(request(), actor(luis))).toEqual([])
  })

  it('owner of a rejected request can copy it', () => {
    expect(availableActions(request({ status: 'rejected', stage: 'submitted' }), actor(ana))).toEqual(['copy'])
  })

  it('without create_request the owner cannot submit their draft', () => {
    const noCreate = actorWith([])
    expect(availableActions(request({ requesterId: noCreate.user.id }), noCreate)).toEqual([])
  })

  it('a deactivated user can do nothing', () => {
    expect(availableActions(request(), actor({ ...ana, active: false }))).toEqual([])
  })
})

describe('ERP', () => {
  const approved = request({ status: 'approved' })

  it('a failure stores the error and moves to failed', () => {
    const r = completeErp(approved, { ok: false, error: 'Timeout', reason: 'timeout' }, ctx)
    expect(r).toMatchObject({ status: 'failed', erpError: 'Timeout' })
    expect(r.history.at(-1)).toMatchObject({ event: 'erp_failed', actorId: null, params: { reason: 'timeout' } })
  })

  it('only retry_erp holders can retry, and retry sends to the ERP again', () => {
    const failed = request({ status: 'failed', erpError: 'Timeout' })
    expect(availableActions(failed, actor(luis))).toEqual([])
    const res = transition(failed, 'retry', actor(diego), ctx)
    expect(res.request).toMatchObject({ status: 'approved', erpError: null })
    expect(res.sendToErp).toBe(true)
  })

  it('ignores an ERP result for a request that is no longer approved', () => {
    const rejected = request({ status: 'rejected' })
    expect(completeErp(rejected, { ok: true, order }, ctx)).toBe(rejected)
  })
})

describe('inbox', () => {
  it('approvers see requests waiting at their stage, but not their own', () => {
    expect(isInInbox(request({ status: 'submitted' }), actor(luis))).toBe(true)
    expect(isInInbox(request({ status: 'submitted', requesterId: luis.id }), actor(luis))).toBe(false)
    expect(isInInbox(request({ status: 'director' }), actor(luis))).toBe(false)
    expect(isInInbox(request({ status: 'director' }), actor(marta))).toBe(true)
  })

  it('held requests show for the stage approver and for the requester', () => {
    const held = request({ status: 'hold', stage: 'director' })
    expect(isInInbox(held, actor(marta))).toBe(true)
    expect(isInInbox(held, actor(luis))).toBe(false)
    expect(isInInbox(held, actor(ana))).toBe(true)
  })

  it('failed syncs show for retry_erp holders', () => {
    expect(isInInbox(request({ status: 'failed' }), actor(diego))).toBe(true)
    expect(isInInbox(request({ status: 'failed' }), actor(luis))).toBe(false)
  })
})

describe('filters', () => {
  it('groups waiting and sent statuses', () => {
    expect(matchesFilter({ status: 'director' }, 'wait')).toBe(true)
    expect(matchesFilter({ status: 'approved' }, 'sent')).toBe(true)
    expect(matchesFilter({ status: 'hold' }, 'wait')).toBe(false)
    expect(matchesFilter({ status: 'failed' }, 'all')).toBe(true)
  })
})

describe('progress steps', () => {
  it('adds a director step only above the limit', () => {
    expect(progressSteps(request(), 50_000)).toHaveLength(4)
    expect(progressSteps(request({ lines: bigLines }), 50_000)).toHaveLength(5)
  })

  it('marks a held request at its stage', () => {
    const steps = progressSteps(request({ status: 'hold', stage: 'director', lines: bigLines }), 50_000)
    expect(steps[3]).toMatchObject({ id: 'director', state: 'hold', note: 'hold' })
    expect(steps.slice(0, 3).every((s) => s.state === 'done')).toBe(true)
  })

  it('marks every step done when sent', () => {
    expect(progressSteps(request({ status: 'sent' }), 50_000).every((s) => s.state === 'done')).toBe(true)
  })

  it('shows a failed ERP step as an error', () => {
    expect(progressSteps(request({ status: 'failed' }), 50_000).at(-1)).toMatchObject({ state: 'error', note: 'failed' })
  })
})
