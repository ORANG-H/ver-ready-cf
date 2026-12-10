import { useRef } from 'react'
import { Ban, CalendarDays, Check, CheckCircle2, Clock3, MapPin, Timer, Trash2, X } from 'lucide-react'
import Modal from './Modal'
import { StatusChip } from './EventRow'
import type { AttendanceStatus, CampusEvent, Submission } from '../types'
import { attendanceState, formatDateTime, formatLongDate, formatTime, readableOn, safeHex } from '../lib/utils'
import { gsap, useGSAP } from '../lib/motion'
import { useSmoothScroll } from './SmoothScrollProvider'

type Props = {
  event: CampusEvent
  mine?: AttendanceStatus
  signedIn: boolean
  canReview: boolean
  submissions: Submission[]
  busy: boolean
  onClose: () => void
  onAttend: (e: CampusEvent) => void
  onReview: (id: string, s: 'approved' | 'rejected') => void
  onCancelEvent: (e: CampusEvent) => void
  onDeleteEvent: (e: CampusEvent) => void
  variant?: 'dialog' | 'drawer'
}

export default function EventModal({
  event,
  mine,
  signedIn,
  canReview,
  submissions,
  busy,
  onClose,
  onAttend,
  onReview,
  onCancelEvent,
  onDeleteEvent,
  variant = 'dialog',
}: Props) {
  const accent = safeHex(event.button_color, '#22d3ee')
  const state = attendanceState(event, mine)
  const count = (s: AttendanceStatus) => submissions.filter(x => x.status === s).length
  const contentRef = useRef<HTMLDivElement>(null)
  const confirmCardRef = useRef<HTMLDivElement>(null)
  const { reducedMotion } = useSmoothScroll()

  useGSAP(
    () => {
      if (reducedMotion || !contentRef.current) return
      const items = contentRef.current.querySelectorAll('[data-modal-stagger]')
      if (!items.length) return
      gsap.fromTo(
        items,
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.045, ease: 'power2.out', clearProps: 'transform,willChange' }
      )
    },
    { scope: contentRef, dependencies: [event.id, reducedMotion] }
  )

  useGSAP(
    () => {
      if (reducedMotion || !confirmCardRef.current || state !== 'submitted') return
      gsap.fromTo(
        confirmCardRef.current,
        { autoAlpha: 0, scale: 0.96, y: 8 },
        { autoAlpha: 1, scale: 1, y: 0, duration: 0.32, ease: 'back.out(1.4)', clearProps: 'transform,willChange' }
      )
    },
    { scope: contentRef, dependencies: [mine, state, reducedMotion] }
  )

  const attendMessage: Record<typeof state, string> = {
    cancelled: 'This event was cancelled, so attendance can’t be submitted.',
    submitted:
      mine === 'approved'
        ? 'Your attendance was approved and recorded.'
        : mine === 'rejected'
          ? 'Your attendance was rejected. Talk to the organiser if you were there.'
          : 'Attendance submitted! The organiser will review it against the sign-in sheet.',
    soon: `Attendance opens ${formatDateTime(event.attendance_opens_at)}.`,
    open: `Attendance is open until ${formatDateTime(event.attendance_closes_at)}.`,
    closed: 'The attendance window has closed.',
  }

  return (
    <Modal title={event.title} onClose={onClose} width="max-w-xl" variant={variant}>
      <div ref={contentRef}>
        <div
          data-modal-stagger
          className="relative overflow-hidden border-b border-white/10 bg-[#0D1322] px-6 pb-5 pt-6 sm:px-8"
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-1"
            style={{ background: accent }}
            aria-hidden="true"
          />
          <div className="flex items-center gap-3 pr-10">
            <span
              className="grid h-11 w-11 shrink-0 place-items-center rounded-lg shadow-lg"
              style={{ background: accent, color: readableOn(accent) }}
            >
              <CalendarDays size={21} />
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold uppercase tracking-wider text-slate-400">
                {event.club_name || 'Campus event'}
              </div>
              <div className="mt-1">
                <StatusChip event={event} mine={mine} />
              </div>
            </div>
          </div>
          <h2 className="mt-4 break-words text-2xl font-extrabold leading-tight tracking-tight text-slate-50 sm:text-3xl">
            {event.title}
          </h2>
        </div>

        <div className="p-6 sm:p-8">
          <p data-modal-stagger className="whitespace-pre-line break-words text-[15px] leading-relaxed text-slate-300">
            {event.description}
          </p>

          <dl data-modal-stagger className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
            {[
              [CalendarDays, 'Date', formatLongDate(event.starts_at)],
              [Clock3, 'Time', `${formatTime(event.starts_at)} – ${formatTime(event.ends_at)}`],
              [MapPin, 'Where', event.location || 'To be announced'],
              [Timer, 'Attendance window', `${formatTime(event.attendance_opens_at)} – ${formatTime(event.attendance_closes_at)}`],
            ].map(([Icon, label, value]) => {
              const I = Icon as typeof Clock3
              return (
                <div key={label as string} className="slate-subcard flex items-start gap-3 px-3.5 py-3">
                  <I size={17} className="mt-0.5 shrink-0 text-cyan-400/80" />
                  <div className="min-w-0">
                    <dt className="text-xs font-semibold text-slate-400">{label as string}</dt>
                    <dd className="mt-0.5 break-words font-semibold text-slate-100">{value as string}</dd>
                  </div>
                </div>
              )
            })}
          </dl>

          {!canReview && (
            <div
              ref={confirmCardRef}
              data-modal-stagger
              className={`mt-6 rounded-xl border p-4 ${
                state === 'submitted'
                  ? mine === 'approved'
                    ? 'border-emerald-400/30 bg-emerald-500/10'
                    : mine === 'rejected'
                      ? 'border-rose-400/30 bg-rose-500/10'
                      : 'border-cyan-400/30 bg-cyan-500/10'
                  : 'border-white/10 bg-[#0D1322]'
              }`}
            >
              <div className="flex items-start gap-3">
                {state === 'submitted' && (
                  <CheckCircle2
                    size={20}
                    className={`mt-0.5 shrink-0 ${
                      mine === 'approved' ? 'text-emerald-300' : mine === 'rejected' ? 'text-rose-300' : 'text-cyan-300'
                    }`}
                  />
                )}
                <p className="text-sm leading-relaxed text-slate-200">
                  {signedIn || state === 'cancelled' ? attendMessage[state] : 'Sign in to submit your attendance for this event.'}
                </p>
              </div>
              {state !== 'cancelled' && state !== 'submitted' && (
                <button
                  className="btn btn-primary mt-3 w-full sm:w-auto"
                  disabled={busy || (signedIn && state !== 'open')}
                  onClick={() => onAttend(event)}
                >
                  {signedIn ? (busy ? 'Submitting…' : 'Submit attendance') : 'Sign in to submit attendance'}
                </button>
              )}
            </div>
          )}

          {canReview && (
            <div data-modal-stagger className="mt-6">
              <h3 className="text-lg font-bold text-slate-100">Attendance submissions</h3>
              <div className="mt-3 grid grid-cols-3 gap-2.5 text-center">
                {([
                  ['pending', 'Pending', 'border-amber-400/25 bg-amber-500/10 text-amber-200'],
                  ['approved', 'Approved', 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'],
                  ['rejected', 'Rejected', 'border-rose-400/25 bg-rose-500/10 text-rose-200'],
                ] as const).map(([k, label, tone]) => (
                  <div key={k} className={`rounded-xl border px-2 py-3 ${tone}`}>
                    <div className="font-display text-2xl font-extrabold tabular-nums">{count(k)}</div>
                    <div className="text-xs font-semibold opacity-80">{label}</div>
                  </div>
                ))}
              </div>
              {submissions.length ? (
                <ul className="mt-3 divide-y divide-white/10 rounded-xl border border-white/10 bg-[#0D1322]">
                  {submissions.map(s => (
                    <li key={s.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-100">
                          {s.profile ? `${s.profile.first_name} ${s.profile.last_name}`.trim() || s.profile.email : 'Unknown student'}
                        </div>
                        <div className="truncate text-xs text-slate-400">
                          {s.profile?.email} · {formatTime(s.submitted_at)}
                        </div>
                      </div>
                      {s.status === 'pending' ? (
                        <div className="flex gap-1.5">
                          <button
                            className="icon-btn border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/15"
                            aria-label="Approve"
                            title="Approve"
                            onClick={() => onReview(s.id, 'approved')}
                          >
                            <Check size={17} />
                          </button>
                          <button
                            className="icon-btn border-rose-400/30 text-rose-300 hover:bg-rose-500/15"
                            aria-label="Reject"
                            title="Reject"
                            onClick={() => onReview(s.id, 'rejected')}
                          >
                            <X size={17} />
                          </button>
                        </div>
                      ) : (
                        <span
                          className={`chip ${
                            s.status === 'approved'
                              ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                              : 'border-rose-400/30 bg-rose-500/10 text-rose-300'
                          }`}
                        >
                          {s.status}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="slate-subcard mt-3 px-3.5 py-3 text-sm text-slate-400">
                  No one has submitted attendance yet.
                </p>
              )}

              <div className="mt-6 flex flex-wrap gap-2 border-t border-white/10 pt-5">
                {event.status !== 'cancelled' && (
                  <button className="btn btn-ghost btn-sm" onClick={() => onCancelEvent(event)}>
                    <Ban size={15} /> Cancel event
                  </button>
                )}
                <button className="btn btn-danger btn-sm" onClick={() => onDeleteEvent(event)}>
                  <Trash2 size={15} /> Delete event
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
