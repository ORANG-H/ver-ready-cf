import { Plus } from 'lucide-react'
import EventRow from './EventRow'
import type { AttendanceStatus, CampusEvent, MembershipClub, Profile } from '../types'
import { attendanceState, formatShortDate, isAdminRole } from '../lib/utils'

type Props = {
  profile: Profile
  events: CampusEvent[]
  mine: Map<string, AttendanceStatus>
  memberships: MembershipClub[]
  pending: Record<string, number>
  canManage: boolean
  onOpen: (e: CampusEvent) => void
  onCreate: () => void
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return <section className="mt-10"><h2 className="text-2xl font-bold">{title}</h2>{hint && <p className="mt-1 text-[15px] text-mute">{hint}</p>}<div className="mt-4">{children}</div></section>
}
const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-lg border border-dashed border-line px-4 py-6 text-[15px] text-mute">{children}</p>

export default function Dashboard({ profile, events, mine, memberships, pending, canManage, onOpen, onCreate }: Props) {
  const now = Date.now()
  const admin = isAdminRole(profile.role)
  const clubIds = new Set(memberships.map(m => m.id))
  const hosted = events.filter(e => admin || (e.club_id && clubIds.has(e.club_id))).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const upcoming = hosted.filter(e => new Date(e.ends_at).getTime() >= now && e.status !== 'cancelled')
  const past = hosted.filter(e => new Date(e.ends_at).getTime() < now).reverse().slice(0, 8)
  const totalPending = hosted.reduce((n, e) => n + (pending[e.id] ?? 0), 0)

  const openNow = events.filter(e => attendanceState(e, mine.get(e.id), now) === 'open')
  const submitted = [...mine.keys()].map(id => events.find(e => e.id === id)).filter((e): e is CampusEvent => Boolean(e)).sort((a, b) => b.starts_at.localeCompare(a.starts_at))

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Hello, {profile.first_name || 'there'}</h1>
          <p className="mt-2 text-[15px] text-mute">
            {canManage ? (admin ? 'You can publish for every club and review all attendance.' : `You manage ${memberships.map(m => m.name).join(', ') || 'no clubs yet'}.`) : 'Everything you’ve submitted, and what you can still confirm.'}
          </p>
        </div>
        {canManage && <button className="btn btn-signal" onClick={onCreate}><Plus size={17} /> Create event</button>}
      </div>

      {canManage ? (
        <>
          <dl className="mt-8 grid grid-cols-2 gap-3 sm:max-w-md">
            <div className="rounded-xl bg-ink p-4 text-white"><dt className="text-sm text-white/70">Upcoming events</dt><dd className="mt-1 font-display text-4xl font-extrabold tabular-nums">{upcoming.length}</dd></div>
            <div className={`rounded-xl p-4 ${totalPending ? 'bg-signal' : 'border border-line bg-surface'}`}><dt className="text-sm text-ink/70">Waiting for review</dt><dd className="mt-1 font-display text-4xl font-extrabold tabular-nums text-ink">{totalPending}</dd></div>
          </dl>
          <Section title="Upcoming" hint="Open an event to review attendance, cancel or delete it.">
            {upcoming.length ? <ul className="grid gap-3">{upcoming.map(e => <EventRow key={e.id} event={e} onOpen={onOpen} badge={pending[e.id] ? `${pending[e.id]} to review` : undefined} />)}</ul> : <Empty>No upcoming events. Create one and it goes straight onto the calendar.</Empty>}
          </Section>
          {past.length > 0 && <Section title="Recently finished"><ul className="grid gap-3">{past.map(e => <EventRow key={e.id} event={e} onOpen={onOpen} badge={pending[e.id] ? `${pending[e.id]} to review` : undefined} />)}</ul></Section>}
        </>
      ) : (
        <>
          <Section title="Confirm now" hint="Attendance windows that are open right now.">
            {openNow.length ? <ul className="grid gap-3">{openNow.map(e => <EventRow key={e.id} event={e} onOpen={onOpen} />)}</ul> : <Empty>Nothing to confirm at the moment. When an event you attend opens its window, it shows up here.</Empty>}
          </Section>
          <Section title="Your submissions">
            {submitted.length ? (
              <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
                {submitted.map(e => {
                  const s = mine.get(e.id)!
                  return <li key={e.id}><button onClick={() => onOpen(e)} className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-ink/[0.03]">
                    <span className="min-w-0"><span className="block truncate font-semibold text-ink">{e.title}</span><span className="text-sm text-mute">{e.club_name} · {formatShortDate(e.starts_at)}</span></span>
                    <span className={`chip shrink-0 ${s === 'approved' ? 'bg-ok/10 text-ok' : s === 'rejected' ? 'bg-bad/10 text-bad' : 'bg-signal/50 text-ink'}`}>{s}</span>
                  </button></li>
                })}
              </ul>
            ) : <Empty>You haven’t submitted attendance yet. Open an event on the calendar when its window is open.</Empty>}
          </Section>
        </>
      )}
    </div>
  )
}
