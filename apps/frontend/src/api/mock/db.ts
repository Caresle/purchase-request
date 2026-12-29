import type { CatalogItem, Department, PurchaseRequest, Role, Settings, User, Vendor } from '../types'
import { seedCatalog, seedDepartments, seedRequests, seedRoles, seedSettings, seedUsers, seedVendors } from './seed'

/** In-memory state of the mock backend. Lost on page reload, like a dev database. */
export interface MockDb {
  users: User[]
  roles: Role[]
  requests: PurchaseRequest[]
  settings: Settings
  departments: Department[]
  vendors: Vendor[]
  catalog: CatalogItem[]
  nextRequestNumber: number
  nextUserNumber: number
  nextRoleNumber: number
}

export function createDb(now = Date.now()): MockDb {
  return {
    users: seedUsers(now),
    roles: seedRoles(),
    requests: seedRequests(now),
    settings: seedSettings(),
    departments: seedDepartments(),
    vendors: seedVendors(),
    catalog: seedCatalog(),
    nextRequestNumber: 1049,
    nextUserNumber: 8,
    nextRoleNumber: 1,
  }
}

/** Callers get copies, so nothing outside the mock API can mutate its state. */
export const clone = <T>(v: T): T => structuredClone(v)
