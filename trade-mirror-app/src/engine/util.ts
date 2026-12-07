import { CONFIG } from './config'

export const round2 = (x: number) => Math.round(x * 100) / 100

export function median(xs: number[]): number {
  if (xs.length === 0) return 0
  const s = [...xs].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

// "YYYY-MM-DD HH:mm" -> minutes since epoch (UTC, so results never depend on the viewer's timezone).
export function toMinutes(ts: string): number {
  const [d, t] = ts.split(' ')
  const [y, m, day] = d.split('-').map(Number)
  const [h, mi] = t.split(':').map(Number)
  return Date.UTC(y, m - 1, day, h, mi) / 60000
}

export const datePart = (ts: string) => ts.slice(0, 10)
export const clockPart = (ts: string) => ts.slice(11, 16)

export function estimateCharges(entryPrice: number, exitPrice: number, qty: number): number {
  const { brokeragePerOrder, statutoryRate } = CONFIG.charges
  return round2(2 * brokeragePerOrder + statutoryRate * (entryPrice + exitPrice) * qty)
}

// ₹ in Indian digit grouping, whole rupees, no sign.
export function formatInr(x: number): string {
  return '₹' + Math.round(Math.abs(x)).toLocaleString('en-IN')
}
