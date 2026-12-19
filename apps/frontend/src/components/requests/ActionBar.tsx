import { Check, Copy, Pause, Play, RefreshCw, Reply, Send, Trash2, X, type LucideIcon } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { useNavigate } from 'react-router'
import type { PurchaseRequest, RequestAction } from '@/api/types'
import { PromptDialog, type PromptConfig } from '@/components/common/PromptDialog'
import { Button } from '@/components/ui/button'
import { availableActions } from '@/domain/workflow'
import { useActor } from '@/hooks/useActor'
import { useRequestAction } from '@/hooks/useApi'

type Variant = ComponentProps<typeof Button>['variant']

const BUTTON: Record<RequestAction, { label: string; icon: LucideIcon; variant: Variant }> = {
  submit: { label: 'Submit for approval', icon: Send, variant: 'default' },
  delete: { label: 'Delete draft', icon: Trash2, variant: 'destructive' },
  answer: { label: 'Answer and send back', icon: Reply, variant: 'default' },
  copy: { label: 'Copy as new draft', icon: Copy, variant: 'outline' },
  approve: { label: 'Approve', icon: Check, variant: 'default' },
  hold: { label: 'Put on hold', icon: Pause, variant: 'hold' },
  reject: { label: 'Reject', icon: X, variant: 'destructive' },
  resume: { label: 'Resume review', icon: Play, variant: 'default' },
  retry: { label: 'Retry ERP sync', icon: RefreshCw, variant: 'default' },
}

const PROMPT: Partial<Record<RequestAction, PromptConfig>> = {
  reject: { title: 'Reject request', label: 'Reason for rejecting (the requester sees this)', confirmText: 'Reject', destructive: true },
  hold: { title: 'Put on hold', label: 'What do you need from the requester?', confirmText: 'Put on hold' },
  answer: { title: 'Answer and send back', label: 'Your answer for the approver', confirmText: 'Send answer' },
}

/** The buttons the signed-in user may use on a request. Renders nothing when there are none. */
export function ActionBar({ request, className }: { request: PurchaseRequest; className?: string }) {
  const actor = useActor()
  const navigate = useNavigate()
  const mutation = useRequestAction()
  const [asking, setAsking] = useState<RequestAction | null>(null)
  const actions = actor ? availableActions(request, actor) : []
  if (!actions.length) return null

  const run = (action: RequestAction, comment?: string) =>
    mutation.mutate(
      { id: request.id, action, comment },
      {
        onSuccess: (r) => {
          setAsking(null)
          if (action === 'delete') navigate('/requests')
          if (action === 'copy' && r) navigate(`/requests/${r.id}`)
        },
      },
    )

  return (
    <div className={className ?? 'flex flex-wrap gap-2'}>
      {actions.map((a) => {
        const { label, icon: Icon, variant } = BUTTON[a]
        return (
          <Button key={a} variant={variant} disabled={mutation.isPending} onClick={() => (PROMPT[a] ? setAsking(a) : run(a))}>
            <Icon />
            {label}
          </Button>
        )
      })}
      <PromptDialog
        config={asking ? PROMPT[asking]! : null}
        pending={mutation.isPending}
        onCancel={() => setAsking(null)}
        onConfirm={(comment) => asking && run(asking, comment)}
      />
    </div>
  )
}
