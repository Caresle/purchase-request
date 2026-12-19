import { describe, expect, it } from 'vitest'
import { ana, diego, luis, marta, roles, user } from '@/test/fixtures'
import { can, isLockedPermission, togglePermission, toActor, whoCan } from './permissions'

describe('can', () => {
  it('grants what the role lists, nothing more', () => {
    const a = toActor(ana, roles)
    expect(can(a, 'create_request')).toBe(true)
    expect(can(a, 'view_all')).toBe(false)
    expect(can(a, 'approve_l1')).toBe(false)
  })

  it('denies everything to a deactivated user', () => {
    const a = toActor({ ...luis, active: false }, roles)
    expect(can(a, 'approve_l1')).toBe(false)
  })

  it('denies everything to a user whose role no longer exists', () => {
    expect(can(toActor(user('x', 'deleted-role'), roles), 'create_request')).toBe(false)
  })

  it('denies when there is no actor', () => {
    expect(can(null, 'view_all')).toBe(false)
  })
})

describe('whoCan', () => {
  it('lists only active users with the permission', () => {
    const users = [ana, luis, marta, diego, user('old', 'manager', { active: false })]
    expect(whoCan('approve_l1', users, roles).map((u) => u.id)).toEqual(['luis'])
    expect(whoCan('approve_l2', users, roles).map((u) => u.id)).toEqual(['marta'])
  })
})

describe('admin keeps manage_roles', () => {
  const admin = roles.find((r) => r.id === 'admin')!

  it('marks only admin + manage_roles as locked', () => {
    expect(isLockedPermission('admin', 'manage_roles')).toBe(true)
    expect(isLockedPermission('admin', 'settings')).toBe(false)
    expect(isLockedPermission('manager', 'manage_roles')).toBe(false)
  })

  it('refuses to remove manage_roles from admin', () => {
    expect(togglePermission(admin, 'manage_roles', false)).toContain('manage_roles')
  })

  it('removes other admin permissions normally', () => {
    expect(togglePermission(admin, 'settings', false)).not.toContain('settings')
  })

  it('adds a permission without duplicating it', () => {
    const next = togglePermission(admin, 'view_all', true)
    expect(next.filter((p) => p === 'view_all')).toHaveLength(1)
  })
})
