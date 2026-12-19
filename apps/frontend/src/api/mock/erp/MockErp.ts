import { requestTotal } from '@/domain/money'
import type { CatalogItem, ErpConnector, PurchaseOrder, PurchaseRequest, Vendor } from '../../types'

/** Why the ERP refused, as a code the UI can translate. The message is the ERP's own text. */
export type ErpFailureReason = 'timeout' | 'vendor_inactive' | 'unknown'

export class ErpError extends Error {
  readonly reason: ErpFailureReason
  constructor(message: string, reason: ErpFailureReason) {
    super(message)
    this.name = 'ErpError'
    this.reason = reason
  }
}

export interface MockErpOptions {
  vendors: Vendor[]
  items: CatalogItem[]
  /** Read on every call, so the "simulate ERP failure" switch applies right away. */
  shouldFail: () => boolean
  firstPoNumber?: number
}

/** The only ErpConnector for now. Odoo or QuickBooks adapters would implement the same interface. */
export class MockErp implements ErpConnector {
  readonly name = 'Mock ERP'
  private vendors: Vendor[]
  private items: CatalogItem[]
  private orders = new Map<string, PurchaseOrder>()
  private nextPo: number
  private shouldFail: () => boolean

  constructor(opts: MockErpOptions) {
    this.vendors = opts.vendors
    this.items = opts.items
    this.shouldFail = opts.shouldFail
    this.nextPo = opts.firstPoNumber ?? 5232
  }

  async list_vendors(): Promise<Vendor[]> {
    return this.vendors.filter((v) => v.active).map((v) => ({ ...v }))
  }

  async list_items(): Promise<CatalogItem[]> {
    return this.items.map((i) => ({ ...i }))
  }

  async create_purchase_order(request: PurchaseRequest): Promise<PurchaseOrder> {
    if (this.shouldFail()) {
      throw new ErpError('Mock ERP: request timed out after 30 s. Purchase order not created.', 'timeout')
    }
    const vendor = this.vendors.find((v) => v.id === request.vendorId)
    if (vendor && !vendor.active) {
      throw new ErpError(
        `Mock ERP: vendor "${vendor.name}" is inactive. Purchase order not created.`,
        'vendor_inactive',
      )
    }
    const order: PurchaseOrder = {
      number: `PO-${this.nextPo++}`,
      requestId: request.id,
      vendorId: request.vendorId,
      total: requestTotal(request),
      createdAt: new Date().toISOString(),
    }
    this.orders.set(order.number, order)
    return { ...order }
  }

  async get_purchase_order(number: string): Promise<PurchaseOrder | null> {
    const o = this.orders.get(number)
    return o ? { ...o } : null
  }
}
