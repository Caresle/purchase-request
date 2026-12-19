import type { LineItem } from '@/api/types'

export const lineSubtotal = (l: Pick<LineItem, 'quantity' | 'unitPrice'>) =>
  (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0)

export const requestTotal = (r: { lines: Pick<LineItem, 'quantity' | 'unitPrice'>[] }) =>
  r.lines.reduce((sum, l) => sum + lineSubtotal(l), 0)

/** "$12,345 MXN" — whole pesos, as in the mockup. */
export const formatMXN = (n: number) => `$${Math.round(n).toLocaleString('en-US')} MXN`
