import { useTranslation } from 'react-i18next'
import type { Step, StepState } from '@/domain/workflow'
import { cn } from '@/lib/utils'

const BAR: Record<StepState, string> = {
  done: 'bg-ok-foreground',
  current: 'bg-brand',
  hold: 'bg-hold-foreground',
  error: 'bg-bad-foreground',
  todo: 'bg-border',
}

export function Stepper({ steps }: { steps: Step[] }) {
  const { t } = useTranslation()
  return (
    <ol className="grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((s) => {
        const on = s.state !== 'done' && s.state !== 'todo'
        return (
          <li key={s.id} aria-current={on ? 'step' : undefined}>
            <div className={cn('h-1.5 rounded-full', BAR[s.state])} />
            <p
              className={cn(
                'mt-1.5 text-[13px] leading-tight',
                on ? 'font-semibold text-foreground' : s.state === 'done' ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {t(`steps.${s.id}`)}
              {s.note && ` · ${t(`steps.notes.${s.note}`)}`}
            </p>
          </li>
        )
      })}
    </ol>
  )
}
