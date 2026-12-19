import type { ComponentProps, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { translateError } from '@/i18n/labels'
import { cn } from '@/lib/utils'

/** The mockup's card: 12px radius, border, light shadow. */
type PanelProps = Omit<ComponentProps<'section'>, 'ref'> & { as?: 'section' | 'div' | 'article' }

export function Panel({ className, as: Tag = 'section', ...props }: PanelProps) {
  return <Tag className={cn('rounded-xl border bg-card text-card-foreground shadow-sm', className)} {...props} />
}

export function PageTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h1 className={cn('text-[30px] leading-[1.1] font-semibold', className)}>{children}</h1>
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-muted py-10 text-center text-muted-foreground">{children}</p>
}

/** Loading and error states for a query, so pages only render the happy path. */
export function QueryState({ isPending, error, children }: { isPending: boolean; error: unknown; children: () => ReactNode }) {
  const { t } = useTranslation()
  if (error) {
    return (
      <p role="alert" className="rounded-xl bg-bad p-4 text-bad-foreground">
        {translateError(error, t)}
      </p>
    )
  }
  if (isPending) {
    return (
      <div role="status" className="grid gap-3">
        <span className="sr-only">{t('app.loading')}</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    )
  }
  return <>{children()}</>
}
