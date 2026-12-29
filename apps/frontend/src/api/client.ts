import type {
  CatalogItem,
  DashboardStats,
  Department,
  NewRequestInput,
  NewUserInput,
  Page,
  Permission,
  PurchaseRequest,
  RequestAction,
  RequestQuery,
  Role,
  Session,
  Settings,
  User,
  Vendor,
} from './types'

export interface DemoAccount {
  user: User
  roleName: string | null
}

/**
 * Everything the UI can ask of the backend. The mock implementation runs in the browser;
 * the http implementation calls the Flask API with axios. Both send the session token and
 * both reject with ApiError.
 */
export interface ApiClient {
  auth: {
    login(email: string, password: string): Promise<Session>
    /** Resolves the session from the current token; rejects with 401 when it is invalid. */
    me(): Promise<Session>
    /** Mock only: accounts to sign in with one click. Empty with the real API. */
    demoAccounts(): Promise<DemoAccount[]>
  }
  requests: {
    list(query?: RequestQuery): Promise<Page<PurchaseRequest>>
    get(id: string): Promise<PurchaseRequest>
    create(input: NewRequestInput, submit: boolean): Promise<PurchaseRequest>
    /** Runs a workflow action. "delete" resolves to null; "copy" resolves to the new draft. */
    act(id: string, action: RequestAction, comment?: string): Promise<PurchaseRequest | null>
    inbox(): Promise<PurchaseRequest[]>
    dashboard(): Promise<DashboardStats>
  }
  users: {
    list(): Promise<User[]>
    /** Display names of active users with a permission, for "Waiting for …" hints. */
    whoCan(permission: Permission): Promise<string[]>
    create(input: NewUserInput): Promise<User>
    setRole(userId: string, roleId: string): Promise<User>
    setActive(userId: string, active: boolean): Promise<User>
  }
  departments: {
    /** The active ones. */
    list(): Promise<Department[]>
  }
  vendors: {
    /** The active ones. */
    list(): Promise<Vendor[]>
  }
  roles: {
    list(): Promise<Role[]>
    create(name: string): Promise<Role>
    setPermission(roleId: string, permission: Permission, on: boolean): Promise<Role>
  }
  settings: {
    get(): Promise<Settings>
    update(patch: Partial<Settings>): Promise<Settings>
    /** Mock only: restores the sample data. */
    resetSampleData(): Promise<void>
  }
  erp: {
    items(): Promise<CatalogItem[]>
    sync(): Promise<{ vendors: number; items: number; at: string }>
  }
}

/** Where the client gets the current token (the session store). */
export type TokenSource = () => string | null
