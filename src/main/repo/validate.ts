/** Shared validation helpers (main process). Messages are in French. */

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
export const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

export function isValidDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

export function isValidDateTime(s: string): boolean {
  if (!DATETIME_RE.test(s)) return false
  const [date, time] = s.split('T')
  const [h, min] = time.split(':').map(Number)
  return isValidDate(date) && h >= 0 && h < 24 && min >= 0 && min < 60
}

export function cleanText(v: unknown, max = 500): string {
  if (v === null || v === undefined) return ''
  return String(v).trim().slice(0, max)
}

export function fail(message: string): never {
  throw new Error(message)
}

/** Local 'YYYY-MM-DD' for a Date. */
export function toLocalDate(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Local 'YYYY-MM-DDTHH:mm' for a Date. */
export function toLocalDateTime(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${toLocalDate(d)}T${p(d.getHours())}:${p(d.getMinutes())}`
}

/** Parse local 'YYYY-MM-DD' or 'YYYY-MM-DDTHH:mm' into a Date (local time). */
export function parseLocal(s: string): Date {
  const [date, time] = s.split('T')
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = time ? time.split(':').map(Number) : [0, 0]
  return new Date(y, m - 1, d, h, min, 0, 0)
}
