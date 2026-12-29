import type {
  CatalogItem,
  Department,
  HistoryEntry,
  HistoryEvent,
  LineItem,
  PurchaseRequest,
  Role,
  Settings,
  User,
  Vendor,
} from '../types'

/** Sample data ported from docs/mockups/purchase-request-mockup.html. Times are relative to now. */

export const seedDepartments = (): Department[] =>
  ['Production', 'Maintenance', 'IT', 'Quality', 'Warehouse', 'Operations'].map((name) => ({
    id: `d-${name.toLowerCase()}`,
    name,
  }))

export const seedVendors = (): Vendor[] => [
  { id: 'v-aceros', name: 'Aceros del Norte', active: true },
  { id: 'v-delta', name: 'Ferretería Industrial Delta', active: true },
  { id: 'v-tecnored', name: 'TecnoRed Soluciones', active: true },
  { id: 'v-central', name: 'Papelería Central', active: true },
  { id: 'v-omega', name: 'Seguridad Industrial Omega', active: true },
]

export const seedCatalog = (): CatalogItem[] => [
  { id: 'i-wire', name: 'Welding wire 1.2 mm (15 kg spool)', unitPrice: 1850 },
  { id: 'i-gloves', name: 'Nitrile safety gloves (box of 100)', unitPrice: 420 },
  { id: 'i-plate', name: 'Steel plate 1/4" 4x8 ft', unitPrice: 3900 },
  { id: 'i-laptop', name: 'Laptop 14" i5 16 GB', unitPrice: 18500 },
  { id: 'i-monitor', name: '24" monitor', unitPrice: 3200 },
  { id: 'i-switch', name: 'Network switch 24 ports', unitPrice: 7600 },
  { id: 'i-paper', name: 'Printer paper (box of 10 reams)', unitPrice: 980 },
  { id: 'i-oil', name: 'Hydraulic oil ISO 68 (19 L)', unitPrice: 1650 },
  { id: 'i-caliper', name: 'Calibration of digital caliper', unitPrice: 750 },
  { id: 'i-pallet', name: 'Pallet jack 2.5 t', unitPrice: 8900 },
  { id: 'i-glasses', name: 'Safety glasses', unitPrice: 85 },
  { id: 'i-light', name: 'LED shop light 100 W', unitPrice: 1150 },
]

export const seedRoles = (): Role[] => [
  { id: 'requester', name: 'Requester', description: 'Employees who ask to buy things', permissions: ['create_request'] },
  {
    id: 'manager',
    name: 'Manager',
    description: 'Approves requests from their area',
    permissions: ['create_request', 'view_all', 'approve_l1'],
  },
  { id: 'director', name: 'Director', description: 'Second approval for large amounts', permissions: ['view_all', 'approve_l2'] },
  {
    id: 'admin',
    name: 'Admin',
    description: 'Runs the system',
    permissions: ['view_all', 'retry_erp', 'settings', 'manage_users', 'manage_roles'],
  },
]

export const seedSettings = (): Settings => ({ approvalLimit: 50_000, erpAdapter: 'mock', simulateErpFailure: false })

export function seedUsers(now = Date.now()): User[] {
  const ago = (h: number) => new Date(now - h * 36e5).toISOString()
  return [
    { id: 'u1', name: 'Ana Ruiz', email: 'ana.ruiz@company.example', department: 'Production', roleId: 'requester', active: true, lastSignInAt: ago(2) },
    { id: 'u4', name: 'Luis Ortega', email: 'luis.ortega@company.example', department: 'Production', roleId: 'manager', active: true, lastSignInAt: ago(5) },
    { id: 'u5', name: 'Marta Silva', email: 'marta.silva@company.example', department: 'Operations', roleId: 'director', active: true, lastSignInAt: ago(26) },
    { id: 'u6', name: 'Diego Paz', email: 'diego.paz@company.example', department: 'IT', roleId: 'admin', active: true, lastSignInAt: ago(1) },
    { id: 'u2', name: 'Jorge Méndez', email: 'jorge.mendez@company.example', department: 'Maintenance', roleId: 'requester', active: true, lastSignInAt: ago(20) },
    { id: 'u3', name: 'Sofía Herrera', email: 'sofia.herrera@company.example', department: 'IT', roleId: 'requester', active: true, lastSignInAt: ago(60) },
    { id: 'u7', name: 'Carmen Ríos', email: 'carmen.rios@company.example', department: 'Warehouse', roleId: 'requester', active: false, lastSignInAt: ago(900) },
  ]
}

export function seedRequests(now = Date.now()): PurchaseRequest[] {
  const users = seedUsers(now)
  const catalog = seedCatalog()
  const vendors = seedVendors()
  const departments = seedDepartments()
  const userByName = (n: string) => users.find((u) => u.name === n)!
  const L = (name: string, quantity: number): LineItem => {
    const item = catalog.find((c) => c.name === name)!
    return { itemId: item.id, description: item.name, quantity, unitPrice: item.unitPrice }
  }
  const E = (
    hoursAgo: number,
    who: string,
    event: HistoryEvent,
    note = '',
    params?: Record<string, string>,
  ): HistoryEntry => ({
    at: new Date(now - hoursAgo * 36e5).toISOString(),
    actorId: who === 'System' ? null : userByName(who).id,
    actorName: who,
    event,
    note,
    ...(params ? { params } : {}),
  })
  const base = (
    id: string,
    requester: string,
    vendor: string,
    fields: Pick<PurchaseRequest, 'title' | 'department' | 'neededBy' | 'justification' | 'lines' | 'status' | 'history'> &
      Partial<PurchaseRequest>,
  ): PurchaseRequest => {
    const v = vendors.find((x) => x.name === vendor)!
    return {
      id,
      departmentId: departments.find((d) => d.name === fields.department)!.id,
      requesterId: userByName(requester).id,
      requesterName: requester,
      vendorId: v.id,
      vendorName: v.name,
      stage: null,
      poNumber: null,
      erpError: null,
      ...fields,
    }
  }

  return [
    base('PR-1048', 'Ana Ruiz', 'Aceros del Norte', {
      title: 'Welding supplies for line 2',
      department: 'Production',
      neededBy: '2027-01-08',
      justification: 'Line 2 runs out of wire in about two weeks at the current rate.',
      lines: [L('Welding wire 1.2 mm (15 kg spool)', 12), L('Nitrile safety gloves (box of 100)', 6)],
      status: 'submitted',
      history: [E(26, 'Ana Ruiz', 'created'), E(25, 'Ana Ruiz', 'submitted')],
    }),
    base('PR-1047', 'Sofía Herrera', 'TecnoRed Soluciones', {
      title: 'Laptops for new quality inspectors',
      department: 'Quality',
      neededBy: '2027-01-15',
      justification: 'Two inspectors start on January 12 and need laptops for the inspection software.',
      lines: [L('Laptop 14" i5 16 GB', 3), L('24" monitor', 3)],
      status: 'director',
      history: [
        E(70, 'Sofía Herrera', 'created'),
        E(69, 'Sofía Herrera', 'submitted'),
        E(30, 'Luis Ortega', 'escalated'),
      ],
    }),
    base('PR-1046', 'Jorge Méndez', 'Ferretería Industrial Delta', {
      title: 'Hydraulic oil for presses',
      department: 'Maintenance',
      neededBy: '2026-12-23',
      justification: 'Scheduled oil change for presses 3 and 4 during the holiday shutdown.',
      lines: [L('Hydraulic oil ISO 68 (19 L)', 8)],
      status: 'hold',
      stage: 'submitted',
      history: [
        E(50, 'Jorge Méndez', 'created'),
        E(49, 'Jorge Méndez', 'submitted'),
        E(20, 'Luis Ortega', 'held', 'Can we use the 4 drums left in the warehouse first? Please confirm quantity.'),
      ],
    }),
    base('PR-1045', 'Ana Ruiz', 'Aceros del Norte', {
      title: 'Steel plate for trailer floors',
      department: 'Production',
      neededBy: '2026-12-30',
      justification: 'January production plan needs 20 floors.',
      lines: [L('Steel plate 1/4" 4x8 ft', 20)],
      status: 'sent',
      poNumber: 'PO-5231',
      history: [
        E(120, 'Ana Ruiz', 'created'),
        E(119, 'Ana Ruiz', 'submitted'),
        E(100, 'Luis Ortega', 'approved_manager'),
        E(80, 'Marta Silva', 'approved_director'),
        E(79.9, 'System', 'po_created', 'PO-5231'),
      ],
    }),
    base('PR-1044', 'Sofía Herrera', 'TecnoRed Soluciones', {
      title: 'Network switch for warehouse office',
      department: 'IT',
      neededBy: '2026-12-20',
      justification: 'The current switch drops connections several times a day.',
      lines: [L('Network switch 24 ports', 1)],
      status: 'failed',
      erpError: 'Mock ERP: vendor "TecnoRed Soluciones" is inactive. Purchase order not created.',
      history: [
        E(60, 'Sofía Herrera', 'created'),
        E(59, 'Sofía Herrera', 'submitted'),
        E(40, 'Luis Ortega', 'approved_manager'),
        E(39.9, 'System', 'erp_failed', '', { reason: 'vendor_inactive' }),
      ],
    }),
    base('PR-1043', 'Jorge Méndez', 'Ferretería Industrial Delta', {
      title: 'Pallet jack for shipping dock',
      department: 'Warehouse',
      neededBy: '2027-01-05',
      justification: 'Replacement for the broken pallet jack.',
      lines: [L('Pallet jack 2.5 t', 2)],
      status: 'rejected',
      stage: 'submitted',
      history: [
        E(150, 'Jorge Méndez', 'created'),
        E(149, 'Jorge Méndez', 'submitted'),
        E(130, 'Luis Ortega', 'rejected', 'The old one is under warranty. Request a repair first.'),
      ],
    }),
    base('PR-1042', 'Ana Ruiz', 'Seguridad Industrial Omega', {
      title: 'Shop lights for area C',
      department: 'Production',
      neededBy: '2027-01-20',
      justification: 'Area C lighting is below the level in the safety audit.',
      lines: [L('LED shop light 100 W', 10), L('Safety glasses', 20)],
      status: 'draft',
      history: [E(4, 'Ana Ruiz', 'created')],
    }),
    base('PR-1041', 'Ana Ruiz', 'Papelería Central', {
      title: 'Paper and office supplies',
      department: 'Production',
      neededBy: '2026-12-12',
      justification: 'Monthly office supplies.',
      lines: [L('Printer paper (box of 10 reams)', 2)],
      status: 'sent',
      poNumber: 'PO-5224',
      history: [
        E(240, 'Ana Ruiz', 'created'),
        E(239, 'Ana Ruiz', 'submitted'),
        E(230, 'Luis Ortega', 'approved_manager'),
        E(229.9, 'System', 'po_created', 'PO-5224'),
      ],
    }),
  ]
}
