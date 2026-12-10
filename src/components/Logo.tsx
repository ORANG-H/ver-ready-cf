/** The mark echoes the calendar rule: a square (today) holding a circle (every other day). */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#111a2e" />
      <circle cx="16" cy="16" r="7.5" fill="#ffd43b" />
    </svg>
  )
}
export default function Logo({ onDark = false }: { onDark?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className={`font-display text-xl font-extrabold tracking-tight ${onDark ? 'text-white' : 'text-ink'}`}>campusflow</span>
    </span>
  )
}
