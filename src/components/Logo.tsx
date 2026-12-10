/** The mark echoes the calendar rule: a square (today) holding a circle (every other day). */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#111827" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="7" fill="#22D3EE" />
    </svg>
  )
}

export default function Logo({ onDark = true }: { onDark?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className={`font-display text-xl font-extrabold tracking-tight ${onDark ? 'text-slate-50' : 'text-ink'}`}>
        campusflow
      </span>
    </span>
  )
}
