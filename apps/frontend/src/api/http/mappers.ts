import { PERMISSIONS, type Department, type Permission, type Role, type Session, type User, type Vendor } from '../types'

/** Rows as the Flask API returns them, and how they become the types the app uses. */

interface PermissionRow {
  text_key: string
}

export interface UserRow {
  user_id: number
  username: string
  email: string
  role_id: number
  role_name: string
  is_active: boolean
  permissions: PermissionRow[]
}

export const toUser = (r: UserRow): User => ({
  id: String(r.user_id),
  name: r.username,
  email: r.email,
  department: null, // the database doesn't have these two for users
  lastSignInAt: null,
  roleId: String(r.role_id),
  active: r.is_active,
})

export interface DepartmentRow {
  department_id: number
  name: string
}

export interface VendorRow {
  vendor_id: number
  name: string
  is_active: boolean
}

export interface RoleRow {
  role_id: number
  name: string
  permissions: PermissionRow[]
}

const toPermissions = (rows: PermissionRow[]) =>
  rows.map((p) => p.text_key).filter((k): k is Permission => (PERMISSIONS as readonly string[]).includes(k))

export const toDepartment = (r: DepartmentRow): Department => ({ id: String(r.department_id), name: r.name })

export const toVendor = (r: VendorRow): Vendor => ({ id: String(r.vendor_id), name: r.name, active: r.is_active })

export const toRole = (r: RoleRow): Role => ({
  id: String(r.role_id),
  name: r.name,
  description: '',
  permissions: toPermissions(r.permissions),
})

export const toSession = (token: string, r: UserRow): Session => ({
  token,
  user: toUser(r),
  role: toRole({ role_id: r.role_id, name: r.role_name, permissions: r.permissions }),
})
