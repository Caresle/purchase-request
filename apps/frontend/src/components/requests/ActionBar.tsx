import { Check, Copy, Pause, Pencil, Play, RefreshCw, Reply, Send, Trash2, X, type LucideIcon } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { isMock } from '@/api'
import type { PurchaseRequest, RequestAction } from '@/api/types'
import { PromptDialog, type PromptConfig } from '@/components/common/PromptDialog'
import { Button } from '@/components/ui/button'
import { availableActions, canEdit } from '@/domain/workflow'
import { useActor } from '@/hooks/useActor'
import { useRequestAction } from '@/hooks/useApi'

type Variant = ComponentProps<typeof Button>['variant']
type PromptAction = 'reject' | 'hold' | 'answer'

const BUTTON: Record<RequestAction, { icon: LucideIcon; variant: Variant }> = {
  submit: { icon: Send, variant: 'default' },
  delete: { icon: Trash2, variant: 'destructive' },
  answer: { icon: Reply, variant: 'default' },
  copy: { icon: Copy, variant: 'outline' },
  approve: { icon: Check, variant: 'default' },
  hold: { icon: Pause, variant: 'hold' },
  reject: { icon: X, variant: 'destructive' },
  resume: { icon: Play, variant: 'default' },
  retry: { icon: RefreshCw, variant: 'default' },
}

/** The API has nowhere to save the comment, so there it is not asked: it would be lost. */
const needsComment = (a: RequestAction): a is PromptAction =>
  isMock && (a === 'reject' || a === 'hold' || a === 'answer')

/** The buttons the signed-in user may use on a request. Renders nothing when there are none. */
export function ActionBar({ request, className }: { request: PurchaseRequest; className?: string }) {
  const { t } = useTranslation()
  const actor = useActor()
  const navigate = useNavigate()
  const mutation = useRequestAction()
  const [asking, setAsking] = useState<PromptAction | null>(null)
  const actions = actor ? availableActions(request, actor) : []
  if (!actions.length) return null

  const prompt = (a: PromptAction): PromptConfig => ({
    title: t(`actions.prompts.${a}.title`),
    label: t(`actions.prompts.${a}.label`),
    confirmText: t(`actions.prompts.${a}.confirm`),
    destructive: a === 'reject',
  })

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
        const { icon: Icon, variant } = BUTTON[a]
        return (
          <Button key={a} variant={variant} disabled={mutation.isPending} onClick={() => (needsComment(a) ? setAsking(a) : run(a))}>
            <Icon />
            {t(`actions.${a}`)}
          </Button>
        )
      })}
      {actor && canEdit(request, actor) && (
        <Button asChild variant="outline">
          <Link to={`/requests/${request.id}/edit`}>
            <Pencil />
            {t('actions.edit')}
          </Link>
        </Button>
      )}
      <PromptDialog
        config={asking ? prompt(asking) : null}
        pending={mutation.isPending}
        onCancel={() => setAsking(null)}
        onConfirm={(comment) => asking && run(asking, comment)}
      />
    </div>
  )
}
