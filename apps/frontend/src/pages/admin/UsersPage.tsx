import { Check, UserCheck, UserPlus, UserX, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { errorMessage } from '@/api'
import { firstIssue, newUserSchema } from '@/api/schemas'
import { DEPARTMENTS, type Department, type Role } from '@/api/types'
import { IconButton } from '@/components/common/IconButton'
import { PageTitle, Panel, QueryState } from '@/components/common/Panel'
import { Chip } from '@/components/requests/StatusChip'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useActor } from '@/hooks/useActor'
import { useCreateUser, useRoles, useSetUserActive, useSetUserRole, useUsers } from '@/hooks/useApi'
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
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className="w-full min-w-[9em]" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {roles.map((r) => (
          <SelectItem key={r.id} value={r.id}>
            {r.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function AddUserForm({ roles, onDone }: { roles: Role[]; onDone: () => void }) {
  const create = useCreateUser()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [department, setDepartment] = useState<Department>('Production')
  const [roleId, setRoleId] = useState('requester')
  const [error, setError] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const parsed = newUserSchema.safeParse({ name, email, department, roleId })
    if (!parsed.success) return setError(firstIssue(parsed.error))
    create.mutate(parsed.data, { onSuccess: onDone, onError: (err) => setError(errorMessage(err)) })
  }

  return (
    <Panel
      as="div"
      className="mb-4 grid items-end gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,.8fr)_minmax(0,.8fr)_auto]"
    >
      <form id="add-user" onSubmit={submit} noValidate className="contents">
        <label className="grid gap-1">
          <span className="text-sm text-muted-foreground">Full name</span>
          <Input autoFocus placeholder="e.g. Pedro Lara" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="grid gap-1">
          <span className="text-sm text-muted-foreground">Work email</span>
          <Input type="email" placeholder="name@company.example" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <div className="grid gap-1">
          <span className="text-sm text-muted-foreground">Department</span>
          <Select value={department} onValueChange={(v) => setDepartment(v as Department)}>
            <SelectTrigger className="w-full" aria-label="Department">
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
          <span className="text-sm text-muted-foreground">Role</span>
          <RoleSelect roles={roles} value={roleId} onChange={setRoleId} label="Role" />
        </div>
        <Button type="submit" disabled={create.isPending}>
          <Check />
          Create user
        </Button>
        {error && (
          <p role="alert" className="text-sm text-bad-foreground sm:col-span-2 lg:col-span-5">
            {error}
          </p>
        )}
      </form>
    </Panel>
  )
}

export function UsersPage() {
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
        return (
          <>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <PageTitle>Users</PageTitle>
                <p className="text-muted-foreground">
                  {active} active of {list.length}. A user's role decides what they can see and do.
                </p>
              </div>
              <Button onClick={() => setAdding((a) => !a)}>
                {adding ? <X /> : <UserPlus />}
                {adding ? 'Cancel' : 'Add user'}
              </Button>
            </div>

            {adding && <AddUserForm roles={roleList} onDone={() => setAdding(false)} />}

            <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
              <table className="stack w-full text-left">
                <thead className="bg-muted text-sm">
                  <tr>
                    {['User', 'Department', 'Role', 'Status', 'Last sign-in'].map((h) => (
                      <th key={h} scope="col" className="p-3">
                        {h}
                      </th>
                    ))}
                    <th scope="col" className="p-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {list.map((u) => {
                    const self = u.id === me.user.id
                    return (
                      <tr key={u.id} className={cn('px-3 sm:px-0', !u.active && 'opacity-70')}>
                        <td data-label="User" className="sm:p-3">
                          <div className="flex items-center gap-3">
                            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted font-semibold text-primary">
                              {initials(u.name)}
                            </span>
                            <span>
                              <b>{u.name}</b>
                              {self && <span className="text-[13px] text-muted-foreground"> (you)</span>}
                              <br />
                              <span className="text-[13px] text-muted-foreground">{u.email}</span>
                            </span>
                          </div>
                        </td>
                        <td data-label="Department" className="sm:p-3">
                          {u.department}
                        </td>
                        <td data-label="Role" className="sm:p-3">
                          <RoleSelect
                            roles={roleList}
                            value={u.roleId}
                            disabled={self}
                            label={`Role of ${u.name}`}
                            onChange={(roleId) =>
                              setRole.mutate({ userId: u.id, roleId, roleName: roleList.find((r) => r.id === roleId)?.name ?? roleId })
                            }
                          />
                        </td>
                        <td data-label="Status" className="sm:p-3">
                          <Chip className={u.active ? 'bg-ok text-ok-foreground' : 'bg-draft text-draft-foreground'}>
                            {u.active ? 'Active' : 'Inactive'}
                          </Chip>
                        </td>
                        <td data-label="Last sign-in" className="text-sm whitespace-nowrap text-muted-foreground sm:p-3">
                          {formatDateTime(u.lastSignInAt)}
                        </td>
                        <td data-label="" className="sm:p-3 sm:text-right">
                          <IconButton
                            side="left"
                            variant={u.active ? 'destructive-outline' : 'outline'}
                            label={self ? "You can't deactivate yourself" : u.active ? 'Deactivate user' : 'Reactivate user'}
                            ariaLabel={`${u.active ? 'Deactivate' : 'Reactivate'} ${u.name}`}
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
