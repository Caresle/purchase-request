import type { Permission, PurchaseRequest, Role, User } from '@/api/types'
import { toActor } from '@/domain/permissions'

export const roles: Role[] = [
  { id: 'requester', name: 'Requester', description: '', permissions: ['create_request'] },
  { id: 'manager', name: 'Manager', description: '', permissions: ['create_request', 'view_all', 'approve_l1'] },
  { id: 'director', name: 'Director', description: '', permissions: ['view_all', 'approve_l2'] },
  {
    id: 'admin',
    name: 'Admin',
    description: '',
    permissions: ['view_all', 'retry_erp', 'settings', 'manage_users', 'manage_roles'],
  },
]

export function user(id: string, roleId: string, extra: Partial<User> = {}): User {
  return {
    id,
    name: id,
    email: `${id}@company.example`,
    department: 'Production',
    roleId,
    active: true,
    lastSignInAt: null,
    ...extra,
  }
}

export const ana = user('ana', 'requester')
export const luis = user('luis', 'manager')
export const marta = user('marta', 'director')
export const diego = user('diego', 'admin')

export const actor = (u: User) => toActor(u, roles)
export const actorWith = (perms: Permission[], extra: Partial<User> = {}) => ({
  user: user('custom', 'custom', extra),
  permissions: new Set(perms),
})

export function request(extra: Partial<PurchaseRequest> = {}): PurchaseRequest {
  return {
    id: 'PR-1',
    title: 'Gloves',
    departmentId: 'd-production',
    department: 'Production',
    requesterId: ana.id,
    requesterName: ana.name,
    vendorId: 'v1',
    vendorName: 'Vendor',
    neededBy: null,
    justification: '',
    lines: [{ itemId: null, description: 'Gloves', quantity: 10, unitPrice: 100 }],
    status: 'draft',
    stage: null,
    poNumber: null,
    erpError: null,
    history: [],
    ...extra,
  }
}

/** A request whose total is above the default limit of 50,000. */
export const bigLines = [{ itemId: null, description: 'Laptop', quantity: 3, unitPrice: 18_500 }]

export const ctx = { approvalLimit: 50_000, now: () => new Date('2026-12-18T12:00:00Z') }
