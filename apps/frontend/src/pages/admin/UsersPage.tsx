import { Check, UserCheck, UserPlus, UserX, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { newUserSchema } from '@/api/schemas'
import type { Role } from '@/api/types'
import { FormAlert } from '@/components/common/FormAlert'
import { IconButton } from '@/components/common/IconButton'
import { PageTitle, Panel, QueryState } from '@/components/common/Panel'
import { Chip } from '@/components/requests/StatusChip'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { roleKey } from '@/domain/permissions'
import { useActor } from '@/hooks/useActor'
import { useCreateUser, useRoles, useSetUserActive, useSetUserRole, useUsers } from '@/hooks/useApi'
import { useFormErrors } from '@/hooks/useFormErrors'
import { departmentName, roleName } from '@/i18n/labels'
import { formatDateTime, initials } from '@/lib/format'
import { cn } from '@/lib/utils'

function RoleSelect({
  roles,
  value,
  onChange,
  disabled,
  label,
}: {
  roles: Role[]
  value: string
  onChange: (roleId: string) => void
  disabled?: boolean
  label: string
}) {
  const { t } = useTranslation()
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className="w-full min-w-[9em]" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {roles.map((r) => (
          <SelectItem key={r.id} value={r.id}>
            {roleName(t, r)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function AddUserForm({ roles, onDone }: { roles: Role[]; onDone: () => void }) {
  const { t } = useTranslation()
  const create = useCreateUser()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [roleId, setRoleId] = useState(() => (roles.find((r) => roleKey(r) === 'requester') ?? roles[0])?.id ?? '')
  const { errors, invalid, showIssues, showError, clear } = useFormErrors()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const parsed = newUserSchema.safeParse({ name, email, password, roleId })
    if (!parsed.success) return showIssues(parsed.error)
    clear()
    create.mutate(parsed.data, { onSuccess: onDone, onError: showError })
  }

  return (
    <Panel
      as="div"
      className="mb-4 grid items-end gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,.8fr)_minmax(0,.8fr)_auto]"
    >
      <form id="add-user" onSubmit={submit} noValidate className="contents">
        <label className="grid gap-1">
          <span className="text-sm text-muted-foreground">{t('users.name')}</span>
          <Input
            autoFocus
            placeholder={t('users.namePlaceholder')}
            value={name}
            aria-invalid={invalid('name')}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="grid gap-1">
          <span className="text-sm text-muted-foreground">{t('users.email')}</span>
          <Input
            type="email"
            placeholder="name@company.example"
            value={email}
            aria-invalid={invalid('email')}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="grid gap-1">
          <span className="text-sm text-muted-foreground">{t('users.password')}</span>
          <Input
            type="password"
            autoComplete="new-password"
            value={password}
            aria-invalid={invalid('password')}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <div className="grid gap-1">
          <span className="text-sm text-muted-foreground">{t('common.role')}</span>
          <RoleSelect roles={roles} value={roleId} onChange={setRoleId} label={t('common.role')} />
        </div>
        <Button type="submit" disabled={create.isPending}>
          <Check />
          {t('users.create')}
        </Button>
        <FormAlert errors={errors} className="sm:col-span-2 lg:col-span-5" />
      </form>
    </Panel>
  )
}

export function UsersPage() {
  const { t } = useTranslation()
  const me = useActor()!
  const users = useUsers()
  const roles = useRoles()
  const setRole = useSetUserRole()
  const setActive = useSetUserActive()
  const [adding, setAdding] = useState(false)

  return (
    <QueryState isPending={users.isPending || roles.isPending} error={users.error ?? roles.error}>
      {() => {
        const list = users.data!
        const roleList = roles.data!
        const active = list.filter((u) => u.active).length
        // The API doesn't have these two for users: no column instead of an empty one
        const hasDepartment = list.some((u) => u.department)
        const hasSignIn = list.some((u) => u.lastSignInAt)
        const columns = [
          'user',
          ...(hasDepartment ? (['department'] as const) : []),
          'role',
          'status',
          ...(hasSignIn ? (['lastSignIn'] as const) : []),
        ] as const
        return (
          <>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <PageTitle>{t('users.title')}</PageTitle>
                <p className="text-muted-foreground">{t('users.summary', { active, total: list.length })}</p>
              </div>
              <Button onClick={() => setAdding((a) => !a)}>
                {adding ? <X /> : <UserPlus />}
                {adding ? t('common.cancel') : t('users.add')}
              </Button>
            </div>

            {adding && <AddUserForm roles={roleList} onDone={() => setAdding(false)} />}

            <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
              <table className="stack w-full text-left">
                <thead className="bg-muted text-sm">
                  <tr>
                    {columns.map((h) => (
                      <th key={h} scope="col" className="p-3">
                        {t(`users.columns.${h}`)}
                      </th>
                    ))}
                    <th scope="col" className="p-3">
                      <span className="sr-only">{t('users.columns.actions')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {list.map((u) => {
                    const self = u.id === me.user.id
                    return (
                      <tr key={u.id} className={cn('px-3 sm:px-0', !u.active && 'opacity-70')}>
                        <td data-label={t('users.columns.user')} className="sm:p-3">
                          <div className="flex items-center gap-3">
                            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted font-semibold text-primary">
                              {initials(u.name)}
                            </span>
                            <span>
                              <b>{u.name}</b>
                              {self && <span className="text-[13px] text-muted-foreground"> {t('users.you')}</span>}
                              <br />
                              <span className="text-[13px] text-muted-foreground">{u.email}</span>
                            </span>
                          </div>
                        </td>
                        {hasDepartment && (
                          <td data-label={t('users.columns.department')} className="sm:p-3">
                            {departmentName(t, u.department)}
                          </td>
                        )}
                        <td data-label={t('users.columns.role')} className="sm:p-3">
                          <RoleSelect
                            roles={roleList}
                            value={u.roleId}
                            disabled={self}
                            label={t('users.roleOf', { name: u.name })}
                            onChange={(roleId) =>
                              setRole.mutate({ userId: u.id, roleId, roleName: roleName(t, roleList.find((r) => r.id === roleId)) })
                            }
                          />
                        </td>
                        <td data-label={t('users.columns.status')} className="sm:p-3">
                          <Chip className={u.active ? 'bg-ok text-ok-foreground' : 'bg-draft text-draft-foreground'}>
                            {t(u.active ? 'users.active' : 'users.inactive')}
                          </Chip>
                        </td>
                        {hasSignIn && (
                          <td
                            data-label={t('users.columns.lastSignIn')}
                            className="text-sm whitespace-nowrap text-muted-foreground sm:p-3"
                          >
                            {formatDateTime(u.lastSignInAt, t('users.never'))}
                          </td>
                        )}
                        <td data-label="" className="sm:p-3 sm:text-right">
                          <IconButton
                            side="left"
                            variant={u.active ? 'destructive-outline' : 'outline'}
                            label={t(self ? 'users.cantDeactivateSelf' : u.active ? 'users.deactivate' : 'users.reactivate')}
                            ariaLabel={t(u.active ? 'users.deactivateNamed' : 'users.reactivateNamed', { name: u.name })}
                            icon={u.active ? <UserX /> : <UserCheck />}
                            disabled={self || setActive.isPending}
                            onClick={() => setActive.mutate({ userId: u.id, active: !u.active })}
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )
      }}
    </QueryState>
  )
}
