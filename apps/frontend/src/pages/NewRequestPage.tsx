import { Eraser, Plus, Save, Send, Trash2 } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { draftRequestSchema, firstIssue, submitRequestSchema } from '@/api/schemas'
import type { LineItem, NewRequestInput } from '@/api/types'
import { IconButton } from '@/components/common/IconButton'
import { PageTitle, Panel } from '@/components/common/Panel'
import { Chip } from '@/components/requests/StatusChip'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { formatMXN, lineSubtotal, requestTotal } from '@/domain/money'
import { needsDirector } from '@/domain/workflow'
import { useActor } from '@/hooks/useActor'
import { useCatalog, useCreateRequest, useDepartments, useSettings, useVendors } from '@/hooks/useApi'
import { departmentName, translateError } from '@/i18n/labels'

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

export function NewRequestPage() {
  const { t } = useTranslation()
  const actor = useActor()!
  const navigate = useNavigate()
  const departments = useDepartments()
  const vendors = useVendors()
  const catalog = useCatalog()
  const settings = useSettings()
  const create = useCreateRequest()
  const listId = useId()
  const [form, setForm] = useState<NewRequestInput>(blankForm)
  // A validation key or an API error; translated when rendered, so it follows a language switch.
  const [error, setError] = useState<unknown>(null)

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
    if (!parsed.success) return setError(firstIssue(parsed.error))
    setError(null)
    create.mutate(
      { input: { ...form, departmentId }, submit },
      {
        onSuccess: (r) => navigate(`/requests/${r.id}`),
        onError: (e) => setError(e),
      },
    )
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    save(true)
  }

  return (
    <>
      <PageTitle>{t('newRequest.title')}</PageTitle>
      <p className="mb-4 text-muted-foreground">{t('newRequest.subtitle')}</p>
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <Panel className="grid gap-3 p-4 sm:grid-cols-2">
          <Field label={t('newRequest.what')} className="sm:col-span-2">
            <Input value={form.title} placeholder={t('newRequest.whatPlaceholder')} onChange={(e) => set('title', e.target.value)} />
          </Field>
          <div className="grid gap-1">
            <span id="dept-label" className="text-sm text-muted-foreground">
              {t('common.department')}
            </span>
            <Select value={departmentId ?? ''} onValueChange={(v) => set('departmentId', v || null)}>
              <SelectTrigger className="w-full" aria-labelledby="dept-label">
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
              <SelectTrigger className="w-full" aria-labelledby="vendor-label">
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
            <Input type="date" value={form.neededBy ?? ''} onChange={(e) => set('neededBy', e.target.value || null)} />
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
                onChange={(e) => setItem(i, e.target.value)}
              />
              <Input
                type="number"
                min={1}
                aria-label={t('newRequest.qtyLabel', { n: i + 1 })}
                value={l.quantity || ''}
                onChange={(e) => setLine(i, { quantity: Number(e.target.value) || 0 })}
              />
              <Input
                type="number"
                min={0}
                step="0.01"
                aria-label={t('newRequest.priceLabel', { n: i + 1 })}
                placeholder={t('newRequest.pricePlaceholder')}
                value={l.unitPrice || ''}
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

        {error != null && (
          <p role="alert" className="text-bad-foreground">
            {translateError(error, t)}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={create.isPending}>
            <Send />
            {t('newRequest.submit')}
          </Button>
          <Button type="button" variant="outline" disabled={create.isPending} onClick={() => save(false)}>
            <Save />
            {t('newRequest.draft')}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setForm(blankForm())
              setError(null)
            }}
          >
            <Eraser />
            {t('newRequest.clear')}
          </Button>
        </div>
      </form>
    </>
  )
}
