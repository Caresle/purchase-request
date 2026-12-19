import { currentLocale } from '@/i18n'

/** "Dec 18, 3:05 PM" / "18 dic, 3:05 p.m." — null means never. */
export const formatDateTime = (iso: string | null, never = 'Never') =>
  iso
    ? new Date(iso).toLocaleString(currentLocale(), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : never

/** "Jan 8, 2027" / "8 ene 2027" from a yyyy-mm-dd date. */
export const formatDate = (ymd: string | null) =>
  ymd
    ? new Date(`${ymd}T12:00`).toLocaleDateString(currentLocale(), { month: 'short', day: 'numeric', year: 'numeric' })
    : '—'

export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
