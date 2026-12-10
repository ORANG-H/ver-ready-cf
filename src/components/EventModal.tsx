import { Ban, CalendarDays, Check, Clock3, MapPin, Timer, Trash2, X } from 'lucide-react'
import Modal from './Modal'
import { StatusChip } from './EventRow'
import type { AttendanceStatus, CampusEvent, Submission } from '../types'
import { attendanceState, formatDateTime, formatLongDate, formatTime, readableOn, safeHex } from '../lib/utils'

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
}

export default function EventModal({ event, mine, signedIn, canReview, submissions, busy, onClose, onAttend, onReview, onCancelEvent, onDeleteEvent }: Props) {
  const accent = safeHex(event.button_color, '#315ee8'), tint = safeHex(event.background_color, '#e9f1ff')
  const state = attendanceState(event, mine)
  const count = (s: AttendanceStatus) => submissions.filter(x => x.status === s).length

  const attendMessage: Record<typeof state, string> = {
    cancelled: 'This event was cancelled, so attendance can’t be submitted.',
    submitted: mine === 'approved' ? 'Your attendance was approved.' : mine === 'rejected' ? 'Your attendance was rejected. Talk to the organiser if you were there.' : 'Submitted. The organiser will review it against the sign-in sheet.',
    soon: `Attendance opens ${formatDateTime(event.attendance_opens_at)}.`,
    open: `Attendance is open until ${formatDateTime(event.attendance_closes_at)}.`,
    closed: 'The attendance window has closed.',
  }

  return (
    <Modal title={event.title} onClose={onClose} width="max-w-xl">
      <div className="px-6 pb-4 pt-6 sm:px-8" style={{ background: tint }}>
        <div className="flex items-center gap-3 pr-10">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg" style={{ background: accent, color: readableOn(accent) }}><CalendarDays size={21} /></span>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-ink/70">{event.club_name || 'Campus event'}</div>
            <StatusChip event={event} mine={mine} />
          </div>
        </div>
        <h2 className="mt-4 break-words text-3xl font-extrabold leading-tight tracking-tight">{event.title}</h2>
      </div>
      <div className="p-6 sm:p-8">
        <p className="whitespace-pre-line break-words text-base leading-relaxed text-body">{event.description}</p>
        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
          {[
            [CalendarDays, 'Date', formatLongDate(event.starts_at)],
            [Clock3, 'Time', `${formatTime(event.starts_at)} – ${formatTime(event.ends_at)}`],
            [MapPin, 'Where', event.location || 'To be announced'],
            [Timer, 'Attendance window', `${formatTime(event.attendance_opens_at)} – ${formatTime(event.attendance_closes_at)}`],
          ].map(([Icon, label, value]) => {
            const I = Icon as typeof Clock3
            return <div key={label as string} className="flex items-start gap-3 rounded-lg border border-line bg-white px-3.5 py-3">
              <I size={17} className="mt-0.5 shrink-0 text-mute" />
              <div className="min-w-0"><dt className="text-xs font-semibold text-mute">{label as string}</dt><dd className="mt-0.5 break-words font-semibold text-ink">{value as string}</dd></div>
            </div>
          })}
        </dl>

        {!canReview && (
          <div className="mt-6 rounded-lg border border-line bg-white p-4">
            <p className="text-sm text-body">{signedIn || state === 'cancelled' ? attendMessage[state] : 'Sign in to submit your attendance for this event.'}</p>
            {state !== 'cancelled' && state !== 'submitted' && (
              <button className="btn btn-primary mt-3 w-full sm:w-auto" disabled={busy || (signedIn && state !== 'open')} onClick={() => onAttend(event)}>
                {signedIn ? (busy ? 'Submitting…' : 'Submit attendance') : 'Sign in to submit attendance'}
              </button>
            )}
          </div>
        )}

        {canReview && (
          <div className="mt-6">
            <h3 className="text-lg font-bold">Attendance submissions</h3>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {([['pending', 'Pending', 'bg-signal/40'], ['approved', 'Approved', 'bg-ok/10'], ['rejected', 'Rejected', 'bg-bad/10']] as const).map(([k, label, bg]) => (
                <div key={k} className={`rounded-lg px-2 py-3 ${bg}`}><div className="font-display text-2xl font-extrabold tabular-nums text-ink">{count(k)}</div><div className="text-xs font-semibold text-ink/70">{label}</div></div>
              ))}
            </div>
            {submissions.length ? (
              <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-white">
                {submissions.map(s => (
                  <li key={s.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                    <div className="min-w-0"><div className="truncate text-sm font-semibold text-ink">{s.profile ? `${s.profile.first_name} ${s.profile.last_name}`.trim() || s.profile.email : 'Unknown student'}</div><div className="truncate text-xs text-mute">{s.profile?.email} · {formatTime(s.submitted_at)}</div></div>
                    {s.status === 'pending' ? (
                      <div className="flex gap-1.5">
                        <button className="icon-btn text-ok" aria-label="Approve" title="Approve" onClick={() => onReview(s.id, 'approved')}><Check size={17} /></button>
                        <button className="icon-btn text-bad" aria-label="Reject" title="Reject" onClick={() => onReview(s.id, 'rejected')}><X size={17} /></button>
                      </div>
                    ) : <span className={`chip ${s.status === 'approved' ? 'bg-ok/10 text-ok' : 'bg-bad/10 text-bad'}`}>{s.status}</span>}
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 rounded-lg bg-white px-3.5 py-3 text-sm text-mute">No one has submitted attendance yet.</p>}

            <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
              {event.status !== 'cancelled' && <button className="btn btn-ghost btn-sm" onClick={() => onCancelEvent(event)}><Ban size={15} /> Cancel event</button>}
              <button className="btn btn-danger btn-sm" onClick={() => onDeleteEvent(event)}><Trash2 size={15} /> Delete event</button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
