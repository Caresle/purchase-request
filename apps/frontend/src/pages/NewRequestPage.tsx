import { Eraser, Plus, Save, Send, Trash2 } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { errorMessage } from '@/api'
import { draftRequestSchema, firstIssue, submitRequestSchema } from '@/api/schemas'
import { DEPARTMENTS, type Department, type LineItem, type NewRequestInput } from '@/api/types'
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
import { useCatalog, useCreateRequest, useSettings, useVendors } from '@/hooks/useApi'

const blankLine = (): LineItem => ({ itemId: null, description: '', quantity: 1, unitPrice: 0 })
const blankForm = (department: Department): NewRequestInput => ({
  title: '',
  department,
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
  const actor = useActor()!
  const navigate = useNavigate()
  const vendors = useVendors()
  const catalog = useCatalog()
  const settings = useSettings()
  const create = useCreateRequest()
  const listId = useId()
  const [form, setForm] = useState<NewRequestInput>(() => blankForm(actor.user.department))
  const [error, setError] = useState('')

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
    const parsed = (submit ? submitRequestSchema : draftRequestSchema).safeParse(form)
    if (!parsed.success) return setError(firstIssue(parsed.error))
    setError('')
    create.mutate(
      { input: form, submit },
      {
        onSuccess: (r) => navigate(`/requests/${r.id}`),
        onError: (e) => setError(errorMessage(e)),
      },
    )
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    save(true)
  }

  return (
    <>
      <PageTitle>New purchase request</PageTitle>
      <p className="mb-4 text-muted-foreground">Vendors and items come from Mock ERP.</p>
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <Panel className="grid gap-3 p-4 sm:grid-cols-2">
          <Field label="What do you need?" className="sm:col-span-2">
            <Input value={form.title} placeholder="e.g. Safety gloves for line 1" onChange={(e) => set('title', e.target.value)} />
          </Field>
          <div className="grid gap-1">
            <span id="dept-label" className="text-sm text-muted-foreground">Department</span>
            <Select value={form.department} onValueChange={(v) => set('department', v as Department)}>
              <SelectTrigger className="w-full" aria-labelledby="dept-label">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DEPARTMENTS.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1">
            <span id="vendor-label" className="text-sm text-muted-foreground">Vendor</span>
            <Select value={form.vendorId ?? ''} onValueChange={(v) => set('vendorId', v || null)}>
              <SelectTrigger className="w-full" aria-labelledby="vendor-label">
                <SelectValue placeholder={vendors.isPending ? 'Loading vendors…' : 'Choose a vendor'} />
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
          <Field label="Needed by">
            <Input type="date" value={form.neededBy ?? ''} onChange={(e) => set('neededBy', e.target.value || null)} />
          </Field>
          <Field label="Justification" className="sm:col-span-2">
            <Textarea
              rows={2}
              placeholder="Why is this needed?"
              value={form.justification}
              onChange={(e) => set('justification', e.target.value)}
            />
          </Field>
        </Panel>

        <Panel className="p-4">
          <h2 className="mb-2 text-xl font-semibold">Items</h2>
          <datalist id={listId}>
            {catalog.data?.map((c) => <option key={c.id} value={c.name} />)}
          </datalist>
          <div className="mb-1 hidden grid-cols-[minmax(0,1fr)_90px_140px_130px_40px] gap-2 text-sm text-muted-foreground sm:grid">
            <span>Item</span>
            <span>Qty</span>
            <span>Unit price (MXN)</span>
            <span className="text-right">Subtotal</span>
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
                aria-label={`Item ${i + 1}`}
                placeholder="Search catalog or type an item"
                value={l.description}
                onChange={(e) => setItem(i, e.target.value)}
              />
              <Input
                type="number"
                min={1}
                aria-label={`Quantity for item ${i + 1}`}
                value={l.quantity || ''}
                onChange={(e) => setLine(i, { quantity: Number(e.target.value) || 0 })}
              />
              <Input
                type="number"
                min={0}
                step="0.01"
                aria-label={`Unit price for item ${i + 1}`}
                placeholder="Price"
                value={l.unitPrice || ''}
                onChange={(e) => setLine(i, { unitPrice: Number(e.target.value) || 0 })}
              />
              <b className="hidden text-right whitespace-nowrap sm:block">{formatMXN(lineSubtotal(l))}</b>
              <IconButton
                variant="destructive-outline"
                label="Remove item"
                ariaLabel={`Remove item ${i + 1}`}
                icon={<Trash2 />}
                disabled={form.lines.length < 2}
                onClick={() => set('lines', form.lines.filter((_, j) => j !== i))}
              />
            </div>
          ))}
          <Button type="button" variant="outline" className="mt-3" onClick={() => set('lines', [...form.lines, blankLine()])}>
            <Plus />
            Add item
          </Button>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-2 border-t pt-3">
            <p className="text-sm" aria-live="polite">
              {needsDirector(form, limit) ? (
                <Chip className="bg-wait text-wait-foreground">Needs manager + director approval</Chip>
              ) : (
                <span className="text-muted-foreground">Manager approval only (up to {formatMXN(limit)})</span>
              )}
            </p>
            <p className="text-right">
              <span className="text-sm text-muted-foreground">Total</span>
              <br />
              <b className="text-[28px] tracking-tight">{formatMXN(total)}</b>
            </p>
          </div>
        </Panel>

        {error && (
          <p role="alert" className="text-bad-foreground">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={create.isPending}>
            <Send />
            Submit for approval
          </Button>
          <Button type="button" variant="outline" disabled={create.isPending} onClick={() => save(false)}>
            <Save />
            Save as draft
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setForm(blankForm(actor.user.department))
              setError('')
            }}
          >
            <Eraser />
            Clear form
          </Button>
        </div>
      </form>
    </>
  )
}
