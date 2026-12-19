import { RefreshCw, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { PageTitle, Panel, QueryState } from '@/components/common/Panel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { formatMXN } from '@/domain/money'
import { useResetSampleData, useSettings, useSyncErp, useUpdateSettings } from '@/hooks/useApi'

const MOCK_MODE = import.meta.env.VITE_API_MODE !== 'http'

export function SettingsPage() {
  const settings = useSettings()
  const update = useUpdateSettings()
  const sync = useSyncErp()
  const reset = useResetSampleData()
  // Draft of the limit while typing; saved on blur or Enter.
  const [limitDraft, setLimitDraft] = useState<string | null>(null)

  return (
    <QueryState isPending={settings.isPending} error={settings.error}>
      {() => {
        const s = settings.data!
        const saveLimit = () => {
          if (limitDraft === null) return
          const n = Number(limitDraft)
          setLimitDraft(null)
          if (Number.isFinite(n) && n >= 0 && n !== s.approvalLimit) update.mutate({ approvalLimit: n })
        }
        return (
          <>
            <PageTitle className="mb-4">Settings</PageTitle>
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel className="p-5">
                <h2 className="text-xl font-semibold">Approval rules</h2>
                <label className="mt-3 grid gap-1">
                  <span className="text-sm text-muted-foreground">Director approval needed above (MXN)</span>
                  <Input
                    type="number"
                    min={0}
                    step={1000}
                    value={limitDraft ?? String(s.approvalLimit)}
                    onChange={(e) => setLimitDraft(e.target.value)}
                    onBlur={saveLimit}
                    onKeyDown={(e) => e.key === 'Enter' && saveLimit()}
                  />
                </label>
                <p className="mt-2 text-sm text-muted-foreground">
                  Every request needs a manager. Above {formatMXN(s.approvalLimit)} it also needs a director.
                </p>
              </Panel>

              <Panel className="p-5">
                <h2 className="text-xl font-semibold">ERP connection</h2>
                <div className="mt-3 grid gap-1">
                  <span id="erp-label" className="text-sm text-muted-foreground">ERP adapter</span>
                  <Select value={s.erpAdapter} onValueChange={(v) => update.mutate({ erpAdapter: v as 'mock' })}>
                    <SelectTrigger className="w-full" aria-labelledby="erp-label">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mock">Mock ERP (built in)</SelectItem>
                      <SelectItem value="odoo" disabled>
                        Odoo (coming later)
                      </SelectItem>
                      <SelectItem value="quickbooks" disabled>
                        QuickBooks Online (coming later)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3">
                  <Switch
                    checked={s.simulateErpFailure}
                    onCheckedChange={(on) => update.mutate({ simulateErpFailure: on })}
                    disabled={update.isPending}
                  />
                  <span>
                    Simulate ERP failure
                    <span className="block text-sm text-muted-foreground">
                      Approved requests will fail to sync so you can see the retry flow.
                    </span>
                  </span>
                </label>
                <Button variant="outline" className="mt-3" disabled={sync.isPending} onClick={() => sync.mutate()}>
                  <RefreshCw />
                  Sync vendors and items now
                </Button>
              </Panel>
            </div>
            {MOCK_MODE && (
              <Button variant="destructive" className="mt-4" disabled={reset.isPending} onClick={() => reset.mutate()}>
                <RotateCcw />
                Reset all sample data
              </Button>
            )}
          </>
        )
      }}
    </QueryState>
  )
}
