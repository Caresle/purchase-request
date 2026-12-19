import { ShieldPlus } from 'lucide-react'
import { Fragment, useState } from 'react'
import { PageTitle, Panel, QueryState } from '@/components/common/Panel'
import { PromptDialog } from '@/components/common/PromptDialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { isLockedPermission, PERMISSION_INFO } from '@/domain/permissions'
import { useCreateRole, useRoles, useSetPermission, useUsers } from '@/hooks/useApi'
import { plural } from '@/lib/format'

export function RolesPage() {
  const roles = useRoles()
  const users = useUsers()
  const createRole = useCreateRole()
  const setPermission = useSetPermission()
  const [asking, setAsking] = useState(false)

  return (
    <QueryState isPending={roles.isPending || users.isPending} error={roles.error ?? users.error}>
      {() => {
        const list = roles.data!
        const count = (roleId: string) => users.data!.filter((u) => u.roleId === roleId).length
        return (
          <>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <PageTitle>Roles &amp; permissions</PageTitle>
                <p className="max-w-[60ch] text-muted-foreground">
                  Tick what each role can do. Changes apply right away: sign in as someone with that role to see the difference.
                </p>
              </div>
              <Button onClick={() => setAsking(true)}>
                <ShieldPlus />
                New role
              </Button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {list.map((r) => (
                <Panel as="div" key={r.id} className="p-4">
                  <p className="text-xl font-semibold tracking-tight">{r.name}</p>
                  <p className="text-sm text-muted-foreground">{r.description}</p>
                  <p className="mt-2 text-sm">
                    {plural(count(r.id), 'user')} · {plural(r.permissions.length, 'permission')}
                  </p>
                </Panel>
              ))}
            </div>

            <Panel className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <caption className="sr-only">Permissions per role</caption>
                <thead className="bg-muted text-sm">
                  <tr>
                    <th scope="col" className="p-3">Permission</th>
                    {list.map((r) => (
                      <th key={r.id} scope="col" className="p-3 text-center">
                        {r.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PERMISSION_INFO.map((p, i) => (
                    <Fragment key={p.id}>
                      {p.group !== PERMISSION_INFO[i - 1]?.group && (
                        <tr>
                          <th scope="colgroup" colSpan={list.length + 1} className="px-3 pt-4 pb-1 text-[13px] font-semibold text-muted-foreground">
                            {p.group}
                          </th>
                        </tr>
                      )}
                      <tr className="border-t">
                        <th scope="row" className="p-3 font-normal">
                          {p.label}
                        </th>
                        {list.map((r) => {
                          const locked = isLockedPermission(r.id, p.id)
                          return (
                            <td key={r.id} className="p-3 text-center">
                              <Checkbox
                                className="size-[18px]"
                                checked={r.permissions.includes(p.id)}
                                disabled={locked || setPermission.isPending}
                                title={locked ? 'Admin always keeps this, so nobody gets locked out' : undefined}
                                aria-label={`${r.name}: ${p.label}`}
                                onCheckedChange={(on) => setPermission.mutate({ roleId: r.id, permission: p.id, on: on === true })}
                              />
                            </td>
                          )
                        })}
                      </tr>
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </Panel>
            <p className="mt-3 text-sm text-muted-foreground">
              Admin always keeps “Edit roles and permissions”, so the system can't lock everyone out. Nobody can approve their own
              request.
            </p>

            <PromptDialog
              config={
                asking
                  ? { title: 'New role', label: 'Role name (you can tick its permissions next)', confirmText: 'Create role', kind: 'text' }
                  : null
              }
              pending={createRole.isPending}
              onCancel={() => setAsking(false)}
              onConfirm={(name) => createRole.mutate(name, { onSuccess: () => setAsking(false) })}
            />
          </>
        )
      }}
    </QueryState>
  )
}
