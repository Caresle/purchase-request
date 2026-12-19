import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

export interface PromptConfig {
  title: string
  label: string
  confirmText: string
  /** "text" for a one-line name, "multiline" for comments. */
  kind?: 'text' | 'multiline'
  destructive?: boolean
}

interface Props {
  config: PromptConfig | null
  pending?: boolean
  onConfirm: (value: string) => void
  onCancel: () => void
}

/** Asks for a required piece of text: a comment for hold / reject / answer, or a role name. */
export function PromptDialog({ config, pending, onConfirm, onCancel }: Props) {
  return (
    <Dialog open={!!config} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="sm:max-w-[460px]">
        {/* Keyed by title so the text resets every time it opens. */}
        {config && <PromptForm key={config.title} config={config} pending={pending} onConfirm={onConfirm} onCancel={onCancel} />}
      </DialogContent>
    </Dialog>
  )
}

function PromptForm({ config, pending, onConfirm, onCancel }: Props & { config: PromptConfig }) {
  const { t } = useTranslation()
  const id = useId()
  const [value, setValue] = useState('')
  const [error, setError] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!value.trim()) return setError(true)
    onConfirm(value.trim())
  }
  const Field = config.kind === 'text' ? Input : Textarea
  return (
    <form onSubmit={submit} className="grid gap-3">
      <DialogHeader>
        <DialogTitle className="text-xl">{config.title}</DialogTitle>
      </DialogHeader>
      <div className="grid gap-1.5">
        <label htmlFor={id} className="text-sm text-muted-foreground">
          {config.label}
        </label>
        <Field
          id={id}
          autoFocus
          rows={3}
          value={value}
          aria-invalid={error || undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => {
            setValue(e.target.value)
            setError(false)
          }}
        />
        {error && (
          <p id={`${id}-err`} className="text-[13px] text-bad-foreground">
            {t('common.required')}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant={config.destructive ? 'destructive' : 'default'} disabled={pending}>
          {config.confirmText}
        </Button>
      </DialogFooter>
    </form>
  )
}
