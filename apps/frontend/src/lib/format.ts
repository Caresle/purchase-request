/** "Dec 18, 3:05 PM" */
export const formatDateTime = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : 'Never'

/** "Jan 8, 2027" from a yyyy-mm-dd date. */
export const formatDate = (ymd: string | null) =>
  ymd
    ? new Date(`${ymd}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '—'

export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')

export const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`
