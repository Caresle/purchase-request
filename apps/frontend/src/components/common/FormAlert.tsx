import { TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { translateError } from '@/i18n/labels'
import { cn } from '@/lib/utils'

/** Everything wrong with a form: validation keys or API errors. Renders nothing when there is nothing wrong. */
export function FormAlert({ errors, className }: { errors: unknown[]; className?: string }) {
  const { t } = useTranslation()
  // Translated here, so the messages follow a language switch. Two lines can have the same problem.
  const messages = [...new Set(errors.map((e) => translateError(e, t)))]
  if (!messages.length) return null
  return (
    <div role="alert" className={cn('flex gap-2.5 rounded-xl bg-bad p-3 text-sm text-bad-foreground', className)}>
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <ul className="grid gap-0.5">
        {messages.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
    </div>
  )
}
