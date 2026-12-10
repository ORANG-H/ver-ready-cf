import { useRef } from 'react'
import { ChevronRight, MapPin } from 'lucide-react'
import type { AttendanceStatus, CampusEvent } from '../types'
import { attendanceState, formatTime, readableOn, safeHex } from '../lib/utils'
import { gsap, useGSAP } from '../lib/motion'
import { useSmoothScroll } from './SmoothScrollProvider'

export function StatusChip({ event, mine }: { event: CampusEvent; mine?: AttendanceStatus }) {
  const s = attendanceState(event, mine)
  if (s === 'cancelled') {
    return <span className="chip border-rose-500/30 bg-rose-500/10 text-rose-300">Cancelled</span>
  }
  if (event.status === 'draft') {
    return <span className="chip border-amber-400/30 bg-amber-500/10 text-amber-300">Pending approval</span>
  }
  if (mine) {
    const tone =
      mine === 'approved'
        ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
        : mine === 'rejected'
          ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
          : 'border-cyan-400/30 bg-cyan-500/10 text-cyan-300'
    return <span className={`chip ${tone}`}>Attendance {mine}</span>
  }
  if (s === 'open') {
    return (
      <span className="chip border-emerald-400/30 bg-emerald-500/10 text-emerald-300">
        <i className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Attendance open
      </span>
    )
  }
  if (event.status === 'completed' || s === 'closed') {
    return <span className="chip border-white/10 bg-white/5 text-slate-400">Finished</span>
  }
  return null
}

type Props = {
  event: CampusEvent
  mine?: AttendanceStatus
  onOpen: (e: CampusEvent) => void
  badge?: string
  className?: string
  flipId?: string
}

export default function EventRow({ event, mine, onOpen, badge, className = '', flipId }: Props) {
  const accent = safeHex(event.button_color, '#22d3ee')
  const cancelled = event.status === 'cancelled'
  const itemRef = useRef<HTMLLIElement>(null)
  const cardRef = useRef<HTMLButtonElement>(null)
  const arrowRef = useRef<HTMLSpanElement>(null)
  const { reducedMotion } = useSmoothScroll()

  const { contextSafe } = useGSAP({ scope: itemRef })

  const onEnter = contextSafe(() => {
    if (reducedMotion || !cardRef.current) return
    gsap.to(cardRef.current, {
      y: -2,
      borderColor: 'rgba(255, 255, 255, 0.22)',
      duration: 0.22,
      ease: 'power2.out',
      overwrite: 'auto',
    })
    if (arrowRef.current) {
      gsap.to(arrowRef.current, { x: 3, color: '#F8FAFC', duration: 0.22, ease: 'power2.out', overwrite: 'auto' })
    }
  })

  const onLeave = contextSafe(() => {
    if (reducedMotion || !cardRef.current) return
    gsap.to(cardRef.current, {
      y: 0,
      borderColor: 'rgba(255, 255, 255, 0.1)',
      duration: 0.25,
      ease: 'power2.out',
      overwrite: 'auto',
    })
    if (arrowRef.current) {
      gsap.to(arrowRef.current, { x: 0, color: '#64748B', duration: 0.25, ease: 'power2.out', overwrite: 'auto' })
    }
  })

  return (
    <li ref={itemRef} data-flip-id={flipId} className={`relative ${className}`}>
      {badge && (
        <span className="chip absolute -top-2.5 right-3 z-10 border-emerald-400/35 bg-[#0D1322] text-emerald-300 shadow-lg">
          {badge}
        </span>
      )}
      <button
        ref={cardRef}
        onClick={() => onOpen(event)}
        onMouseEnter={onEnter}
        onMouseLeave={onLeave}
        aria-label={`${event.title}, ${formatTime(event.starts_at)} to ${formatTime(event.ends_at)}. Open details`}
        className={`grid w-full grid-cols-[84px_1fr_auto] overflow-hidden rounded-xl border border-white/10 bg-[#111827] text-left shadow-[0_12px_30px_-18px_rgba(0,0,0,0.8)] sm:grid-cols-[104px_1fr_auto] ${
          cancelled ? 'opacity-65' : ''
        }`}
      >
        <span
          className="relative flex flex-col justify-center px-3 py-4 sm:px-4"
          style={{ background: accent, color: readableOn(accent) }}
        >
          <span className="font-display text-[25px] font-extrabold leading-none tabular-nums sm:text-[29px]">
            {formatTime(event.starts_at)}
          </span>
          <span className="mt-1.5 text-xs font-semibold tabular-nums opacity-85">
            until {formatTime(event.ends_at)}
          </span>
        </span>
        <span className="min-w-0 px-4 py-4">
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {event.club_name || 'Campus event'}
            </span>
            <StatusChip event={event} mine={mine} />
          </span>
          <span
            className={`mt-1.5 block font-display text-lg font-bold leading-tight text-slate-50 sm:text-xl ${
              cancelled ? 'line-through decoration-slate-500' : ''
            }`}
          >
            {event.title}
          </span>
          <span className="mt-1.5 line-clamp-2 block max-w-xl text-sm leading-relaxed text-slate-400">
            {event.description}
          </span>
          <span className="mt-2.5 flex items-start gap-1.5 text-xs font-medium text-slate-400">
            <MapPin size={14} className="mt-0.5 shrink-0 text-cyan-400/80" />
            {event.location || 'Location to be announced'}
          </span>
        </span>
        <span ref={arrowRef} className="grid place-items-center pr-3.5 text-slate-500">
          <ChevronRight size={20} />
        </span>
      </button>
    </li>
  )
}
