import { ChevronRight, MapPin } from 'lucide-react'
import type { AttendanceStatus, CampusEvent } from '../types'
import { attendanceState, formatTime, readableOn, safeHex } from '../lib/utils'

export function StatusChip({ event, mine }: { event: CampusEvent; mine?: AttendanceStatus }) {
  const s = attendanceState(event, mine)
  if (s === 'cancelled') return <span className="chip bg-bad/10 text-bad">Cancelled</span>
  if (mine) {
    const tone = mine === 'approved' ? 'bg-ok/10 text-ok' : mine === 'rejected' ? 'bg-bad/10 text-bad' : 'bg-signal/50 text-ink'
    return <span className={`chip ${tone}`}>Attendance {mine}</span>
  }
  if (s === 'open') return <span className="chip bg-ok/10 text-ok"><i className="h-1.5 w-1.5 rounded-full bg-ok" /> Attendance open</span>
  if (event.status === 'completed' || s === 'closed') return <span className="chip bg-ink/5 text-mute">Finished</span>
  return null
}

type Props = { event: CampusEvent; mine?: AttendanceStatus; onOpen: (e: CampusEvent) => void; badge?: string }

export default function EventRow({ event, mine, onOpen, badge }: Props) {
  const accent = safeHex(event.button_color, '#315ee8'), tint = safeHex(event.background_color, '#e9f1ff')
  const cancelled = event.status === 'cancelled'
  return (
    <li className="relative">
      {badge && <span className="chip absolute -top-2 right-3 z-10 bg-ink text-white">{badge}</span>}
      <button onClick={() => onOpen(event)} aria-label={`${event.title}, ${formatTime(event.starts_at)} to ${formatTime(event.ends_at)}. Open details`}
        className={`group grid w-full grid-cols-[84px_1fr_auto] overflow-hidden rounded-lg border border-black/5 text-left transition-shadow hover:shadow-lg sm:grid-cols-[104px_1fr_auto] ${cancelled ? 'opacity-70' : ''}`}
        style={{ background: tint }}>
        <span className="flex flex-col justify-center px-3 py-4 sm:px-4" style={{ background: accent, color: readableOn(accent) }}>
          <span className="font-display text-[26px] font-extrabold leading-none tabular-nums sm:text-[30px]">{formatTime(event.starts_at)}</span>
          <span className="mt-1.5 text-xs font-medium tabular-nums opacity-80">until {formatTime(event.ends_at)}</span>
        </span>
        <span className="min-w-0 px-4 py-4">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-sm font-semibold text-ink/70">{event.club_name || 'Campus event'}</span>
            <StatusChip event={event} mine={mine} />
          </span>
          <span className={`mt-1 block font-display text-xl font-bold leading-tight text-ink ${cancelled ? 'line-through decoration-ink/40' : ''}`}>{event.title}</span>
          <span className="mt-1.5 line-clamp-2 block max-w-xl text-[15px] leading-snug text-ink/75">{event.description}</span>
          <span className="mt-2.5 flex items-start gap-1.5 text-sm text-ink/70"><MapPin size={15} className="mt-0.5 shrink-0" />{event.location || 'Location to be announced'}</span>
        </span>
        <span className="grid place-items-center pr-3 text-ink/50 transition-transform group-hover:translate-x-0.5 group-hover:text-ink"><ChevronRight size={20} /></span>
      </button>
    </li>
  )
}
