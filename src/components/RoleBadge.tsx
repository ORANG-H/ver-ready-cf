import { ShieldCheck, Sparkles, UserCheck } from 'lucide-react'
import type { Role } from '../types'
import { roleLabel } from '../lib/utils'

const ROLE_STYLES: Record<Role, { badge: string; dot: string; label?: string }> = {
  student: {
    badge: 'border-cyan-400/25 bg-cyan-500/10 text-cyan-300',
    dot: 'bg-cyan-400',
  },
  manager: {
    badge: 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300',
    dot: 'bg-emerald-400',
    label: 'Staff · Club manager',
  },
  admin_a: {
    badge: 'border-amber-400/30 bg-amber-500/10 text-amber-300',
    dot: 'bg-amber-400',
  },
  admin_b: {
    badge: 'border-violet-400/30 bg-violet-500/10 text-violet-300',
    dot: 'bg-violet-400',
  },
}

export function RoleBadge({ role, compact = false }: { role: Role; compact?: boolean }) {
  const style = ROLE_STYLES[role]
  const Icon = role === 'student' ? Sparkles : role === 'manager' ? UserCheck : ShieldCheck
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${style.badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {!compact && <Icon size={12} className="shrink-0 opacity-85" aria-hidden="true" />}
      <span>{style.label && !compact ? style.label : roleLabel(role)}</span>
    </span>
  )
}

export function avatarAccentClasses(role?: Role | null) {
  if (role === 'admin_a') return 'border-amber-400/35 bg-amber-500/15 text-amber-200'
  if (role === 'admin_b') return 'border-violet-400/35 bg-violet-500/15 text-violet-200'
  if (role === 'manager') return 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
  return 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200'
}
