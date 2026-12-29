import { Eraser, Plus, Save, Send, Trash2 } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { draftRequestSchema, submitRequestSchema } from '@/api/schemas'
import type { LineItem, NewRequestInput } from '@/api/types'
import { IconButton } from '@/components/common/IconButton'
import { FormAlert } from '@/components/common/FormAlert'
import { Panel } from '@/components/common/Panel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { formatMXN, lineSubtotal, requestTotal } from '@/domain/money'
import { needsDirector } from '@/domain/workflow'
import { useActor } from '@/hooks/useActor'
import { useCatalog, useDepartments, useSettings, useVendors } from '@/hooks/useApi'
import { useFormErrors } from '@/hooks/useFormErrors'
import { departmentName } from '@/i18n/labels'
import { Chip } from './StatusChip'

const blankLine = (): LineItem => ({ itemId: null, description: '', quantity: 1, unitPrice: 0 })
const blankForm = (): NewRequestInput => ({
  title: '',
  departmentId: null,
  vendorId: null,
  neededBy: null,
  justification: '',
  lines: [blankLine()],
})

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`grid gap-1 ${className ?? ''}`}>
      <span className="text-sm text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

interface Props {
  /** The draft to change. Without it, the form starts empty. */
  initial?: NewRequestInput
  /** Rejects with the error to show in the form. */
  onSave: (input: NewRequestInput, submit: boolean) => Promise<unknown>
  pending: boolean
}

export function RequestForm({ initial, onSave, pending }: Props) {
  const { t } = useTranslation()
  const actor = useActor()!
  const departments = useDepartments()
  const vendors = useVendors()
  const catalog = useCatalog()
  const settings = useSettings()
  const listId = useId()
  const [form, setForm] = useState<NewRequestInput>(() =>
    initial ? { ...initial, lines: initial.lines.length ? initial.lines : [blankLine()] } : blankForm(),
  )
  const { errors, invalid, showIssues, showError, clear } = useFormErrors()
  // Without these lists the form can't be completed
  const listErrors = [departments.error, vendors.error].filter((e) => e !== null)

  // Until one is chosen, the department of the user, when they have one
  const departmentId =
    form.departmentId ?? departments.data?.find((d) => d.name === actor.user.department)?.id ?? null

  const limit = settings.data?.approvalLimit ?? 50_000
  const total = requestTotal(form)
  const set = <K extends keyof NewRequestInput>(k: K, v: NewRequestInput[K]) => setForm((f) => ({ ...f, [k]: v }))
  const setLine = (i: number, patch: Partial<LineItem>) =>
    setForm((f) => ({ ...f, lines: f.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }))

  /** Typing an item from the catalog fills in its id and price; anything else is a free-text item. */
  const setItem = (i: number, description: string) => {
    const match = catalog.data?.find((c) => c.name === description)
    setLine(i, match ? { description, itemId: match.id, unitPrice: match.unitPrice } : { description, itemId: null })
  }

  const save = (submit: boolean) => {
    const parsed = (submit ? submitRequestSchema : draftRequestSchema).safeParse({ ...form, departmentId })
    if (!parsed.success) return showIssues(parsed.error)
    clear()
    onSave(parsed.data, submit).catch(showError)
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    save(true)
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <Panel className="grid gap-3 p-4 sm:grid-cols-2">
        <Field label={t('newRequest.what')} className="sm:col-span-2">
          <Input
            value={form.title}
            placeholder={t('newRequest.whatPlaceholder')}
            aria-invalid={invalid('title')}
            onChange={(e) => set('title', e.target.value)}
          />
        </Field>
        <div className="grid gap-1">
          <span id="dept-label" className="text-sm text-muted-foreground">
            {t('common.department')}
          </span>
          <Select value={departmentId ?? ''} onValueChange={(v) => set('departmentId', v || null)}>
            <SelectTrigger className="w-full" aria-labelledby="dept-label" aria-invalid={invalid('departmentId')}>
              <SelectValue
                placeholder={t(departments.isPending ? 'newRequest.loadingDepartments' : 'newRequest.chooseDepartment')}
              />
            </SelectTrigger>
            <SelectContent>
              {departments.data?.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {departmentName(t, d.name)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1">
          <span id="vendor-label" className="text-sm text-muted-foreground">
            {t('newRequest.vendor')}
          </span>
          <Select value={form.vendorId ?? ''} onValueChange={(v) => set('vendorId', v || null)}>
            <SelectTrigger className="w-full" aria-labelledby="vendor-label" aria-invalid={invalid('vendorId')}>
              <SelectValue placeholder={t(vendors.isPending ? 'newRequest.loadingVendors' : 'newRequest.chooseVendor')} />
            </SelectTrigger>
            <SelectContent>
              {vendors.data?.map((v) => (
                <SelectItem key={v.id} value={v.id}>
                  {v.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Field label={t('newRequest.neededBy')}>
          <Input
            type="date"
            value={form.neededBy ?? ''}
            aria-invalid={invalid('neededBy')}
            onChange={(e) => set('neededBy', e.target.value || null)}
          />
        </Field>
        <Field label={t('newRequest.justification')} className="sm:col-span-2">
          <Textarea
            rows={2}
            placeholder={t('newRequest.justificationPlaceholder')}
            value={form.justification}
            onChange={(e) => set('justification', e.target.value)}
          />
        </Field>
      </Panel>

      <Panel className="p-4">
        <h2 className="mb-2 text-xl font-semibold">{t('newRequest.items')}</h2>
        <datalist id={listId}>
          {catalog.data?.map((c) => <option key={c.id} value={c.name} />)}
        </datalist>
        <div className="mb-1 hidden grid-cols-[minmax(0,1fr)_90px_140px_130px_40px] gap-2 text-sm text-muted-foreground sm:grid">
          <span>{t('newRequest.item')}</span>
          <span>{t('newRequest.qty')}</span>
          <span>{t('newRequest.unitPrice')}</span>
          <span className="text-right">{t('newRequest.subtotal')}</span>
          <span />
        </div>
        {form.lines.map((l, i) => (
          <div
            key={i}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_40px] items-center gap-2 border-b py-1.5 sm:grid-cols-[minmax(0,1fr)_90px_140px_130px_40px] sm:border-0"
          >
            <Input
              className="col-span-3 sm:col-span-1"
              list={listId}
              aria-label={t('newRequest.itemLabel', { n: i + 1 })}
              placeholder={t('newRequest.itemPlaceholder')}
              value={l.description}
              aria-invalid={invalid(`lines.${i}.description`)}
              onChange={(e) => setItem(i, e.target.value)}
            />
            <Input
              type="number"
              min={1}
              aria-label={t('newRequest.qtyLabel', { n: i + 1 })}
              value={l.quantity || ''}
              aria-invalid={invalid(`lines.${i}.quantity`)}
              onChange={(e) => setLine(i, { quantity: Number(e.target.value) || 0 })}
            />
            <Input
              type="number"
              min={0}
              step="0.01"
              aria-label={t('newRequest.priceLabel', { n: i + 1 })}
              placeholder={t('newRequest.pricePlaceholder')}
              value={l.unitPrice || ''}
              aria-invalid={invalid(`lines.${i}.unitPrice`)}
              onChange={(e) => setLine(i, { unitPrice: Number(e.target.value) || 0 })}
            />
            <b className="hidden text-right whitespace-nowrap sm:block">{formatMXN(lineSubtotal(l))}</b>
            <IconButton
              variant="destructive-outline"
              label={t('newRequest.remove')}
              ariaLabel={t('newRequest.removeLabel', { n: i + 1 })}
              icon={<Trash2 />}
              disabled={form.lines.length < 2}
              onClick={() => set('lines', form.lines.filter((_, j) => j !== i))}
            />
          </div>
        ))}
        <Button type="button" variant="outline" className="mt-3" onClick={() => set('lines', [...form.lines, blankLine()])}>
          <Plus />
          {t('newRequest.add')}
        </Button>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-2 border-t pt-3">
          <p className="text-sm" aria-live="polite">
            {needsDirector(form, limit) ? (
              <Chip className="bg-wait text-wait-foreground">{t('newRequest.needsDirector')}</Chip>
            ) : (
              <span className="text-muted-foreground">{t('newRequest.managerOnly', { limit: formatMXN(limit) })}</span>
            )}
          </p>
          <p className="text-right">
            <span className="text-sm text-muted-foreground">{t('common.total')}</span>
            <br />
            <b className="text-[28px] tracking-tight">{formatMXN(total)}</b>
          </p>
        </div>
      </Panel>

      <FormAlert errors={[...listErrors, ...errors]} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          <Send />
          {t('newRequest.submit')}
        </Button>
        <Button type="button" variant="outline" disabled={pending} onClick={() => save(false)}>
          <Save />
          {t('newRequest.draft')}
        </Button>
        {!initial && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setForm(blankForm())
              clear()
            }}
          >
            <Eraser />
            {t('newRequest.clear')}
          </Button>
        )}
      </div>
    </form>
  )
}
