import { PERMISSIONS, type Permission, type Role, type Session, type User } from '../types'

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

const toPermissions = (rows: PermissionRow[]) =>
  rows.map((p) => p.text_key).filter((k): k is Permission => (PERMISSIONS as readonly string[]).includes(k))

export const toSession = (token: string, r: UserRow): Session => ({
  token,
  user: toUser(r),
  role: { id: String(r.role_id), name: r.role_name, description: '', permissions: toPermissions(r.permissions) } satisfies Role,
})
