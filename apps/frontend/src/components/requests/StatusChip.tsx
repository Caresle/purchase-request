import type { RequestStatus } from '@/api/types'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'

const TONE: Record<RequestStatus, string> = {
  draft: 'bg-draft text-draft-foreground',
  submitted: 'bg-wait text-wait-foreground',
  director: 'bg-wait text-wait-foreground',
  hold: 'bg-hold text-hold-foreground',
  approved: 'bg-ok text-ok-foreground',
  sent: 'bg-ok text-ok-foreground',
  rejected: 'bg-bad text-bad-foreground',
  failed: 'bg-bad text-bad-foreground border-dashed !border-current',
}

export function Chip({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-current/20 px-2 py-px text-xs font-semibold',
        'before:size-1.5 before:rounded-full before:bg-current before:content-[""]',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function StatusChip({ status }: { status: RequestStatus }) {
  const { t } = useTranslation()
  return <Chip className={TONE[status]}>{t(`status.${status}`)}</Chip>
}
