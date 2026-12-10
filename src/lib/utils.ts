import type { AttendanceStatus, CampusEvent, Role } from '../types'

const GB = 'en-GB'

export function dateKey(value: string | Date) {
  const d = new Date(value)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}
export const formatTime = (v: string | Date) =>
  new Intl.DateTimeFormat(GB, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(v))
export const formatShortDate = (v: string | Date) =>
  new Intl.DateTimeFormat(GB, { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(v))
export const formatLongDate = (v: string | Date) =>
  new Intl.DateTimeFormat(GB, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(v))
export const formatDateTime = (v: string | Date) => `${formatShortDate(v)}, ${formatTime(v)}`

export function roleLabel(role: Role) {
  return role === 'admin_a' ? 'Administrator A' : role === 'admin_b' ? 'Administrator B' : role === 'manager' ? 'Club manager' : 'Student'
}
export const isAdminRole = (role?: Role | null) => role === 'admin_a' || role === 'admin_b'

/** yyyy-MM-ddTHH:mm in the user's local time, as <input type="datetime-local"> expects. */
export function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export function safeHex(v: string | undefined, fallback: string) {
  return v && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback
}
/** Pick ink or white text for a given background colour. */
export function readableOn(hex: string) {
  const h = safeHex(hex, '#ffffff').slice(1)
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? '#111a2e' : '#ffffff'
}

export type AttendanceState = 'cancelled' | 'submitted' | 'soon' | 'open' | 'closed'
export function attendanceState(e: CampusEvent, mine?: AttendanceStatus, now = Date.now()): AttendanceState {
  if (e.status === 'cancelled') return 'cancelled'
  if (mine) return 'submitted'
  if (now < new Date(e.attendance_opens_at).getTime()) return 'soon'
  if (now > new Date(e.attendance_closes_at).getTime()) return 'closed'
  return 'open'
}

export function initials(first?: string, last?: string, fallback = '?') {
  return `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toUpperCase() || fallback
}
