import { ShieldPlus } from 'lucide-react'
import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PageTitle, Panel, QueryState } from '@/components/common/Panel'
import { PromptDialog } from '@/components/common/PromptDialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { isLockedPermission, PERMISSION_GROUPS, roleKey } from '@/domain/permissions'
import { useCreateRole, useRoles, useSetPermission, useUsers } from '@/hooks/useApi'
import { permissionLabel, roleDescription, roleName } from '@/i18n/labels'

export function RolesPage() {
  const { t } = useTranslation()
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
                <PageTitle>{t('roles.title')}</PageTitle>
                <p className="max-w-[60ch] text-muted-foreground">{t('roles.intro')}</p>
              </div>
              <Button onClick={() => setAsking(true)}>
                <ShieldPlus />
                {t('roles.new')}
              </Button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {list.map((r) => (
                <Panel as="div" key={r.id} className="p-4">
                  <p className="text-xl font-semibold tracking-tight">{roleName(t, r)}</p>
                  <p className="text-sm text-muted-foreground">{roleDescription(t, r)}</p>
                  <p className="mt-2 text-sm">
                    {t('roles.users', { count: count(r.id) })} · {t('roles.permissions', { count: r.permissions.length })}
                  </p>
                </Panel>
              ))}
            </div>

            <Panel className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <caption className="sr-only">{t('roles.caption')}</caption>
                <thead className="bg-muted text-sm">
                  <tr>
                    <th scope="col" className="p-3">
                      {t('roles.permission')}
                    </th>
                    {list.map((r) => (
                      <th key={r.id} scope="col" className="p-3 text-center">
                        {roleName(t, r)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PERMISSION_GROUPS.map((p, i) => (
                    <Fragment key={p.id}>
                      {p.group !== PERMISSION_GROUPS[i - 1]?.group && (
                        <tr>
                          <th scope="colgroup" colSpan={list.length + 1} className="px-3 pt-4 pb-1 text-[13px] font-semibold text-muted-foreground">
                            {t(`permissions.groups.${p.group}`)}
                          </th>
                        </tr>
                      )}
                      <tr className="border-t">
                        <th scope="row" className="p-3 font-normal">
                          {permissionLabel(t, p.id)}
                        </th>
                        {list.map((r) => {
                          const locked = isLockedPermission(roleKey(r), p.id)
                          return (
                            <td key={r.id} className="p-3 text-center">
                              <Checkbox
                                className="size-[18px]"
                                checked={r.permissions.includes(p.id)}
                                disabled={locked || setPermission.isPending}
                                title={locked ? t('roles.locked') : undefined}
                                aria-label={`${roleName(t, r)}: ${permissionLabel(t, p.id)}`}
                                onCheckedChange={(on) =>
                                  setPermission.mutate({ roleId: r.id, permission: p.id, on: on === true, roleName: roleName(t, r) })
                                }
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
            <p className="mt-3 text-sm text-muted-foreground">{t('roles.footnote')}</p>

            <PromptDialog
              config={
                asking
                  ? {
                      title: t('roles.prompt.title'),
                      label: t('roles.prompt.label'),
                      confirmText: t('roles.prompt.confirm'),
                      kind: 'text',
                    }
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
