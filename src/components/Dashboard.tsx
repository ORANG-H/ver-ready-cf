import { useRef } from 'react'
import { CalendarCheck2, Clock, Plus } from 'lucide-react'
import EventRow from './EventRow'
import { RoleBadge } from './RoleBadge'
import type { AttendanceStatus, CampusEvent, MembershipClub, Profile } from '../types'
import { attendanceState, formatShortDate, isAdminRole } from '../lib/utils'
import { gsap, ScrollTrigger, useGSAP } from '../lib/motion'
import { useSmoothScroll } from './SmoothScrollProvider'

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
  return (
    <section className="mt-10" data-dash-stagger>
      <h2 className="text-xl font-bold text-slate-50 sm:text-2xl">{title}</h2>
      {hint && <p className="mt-1 text-sm text-slate-400">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-xl border border-dashed border-white/10 bg-[#111827]/50 px-4 py-6 text-sm text-slate-400">{children}</p>
)

export default function Dashboard({ profile, events, mine, memberships, pending, canManage, onOpen, onCreate }: Props) {
  const now = Date.now()
  const admin = isAdminRole(profile.role)
  const clubIds = new Set(memberships.map(m => m.id))
  const hosted = events.filter(e => admin || (e.club_id && clubIds.has(e.club_id))).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const upcoming = hosted.filter(e => new Date(e.ends_at).getTime() >= now && e.status !== 'cancelled')
  const past = hosted.filter(e => new Date(e.ends_at).getTime() < now).reverse().slice(0, 8)
  const totalPending = hosted.reduce((n, e) => n + (pending[e.id] ?? 0), 0)

  const openNow = events.filter(e => attendanceState(e, mine.get(e.id), now) === 'open')
  const submitted = [...mine.keys()]
    .map(id => events.find(e => e.id === id))
    .filter((e): e is CampusEvent => Boolean(e))
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at))

  const dashRef = useRef<HTMLDivElement>(null)
  const { reducedMotion } = useSmoothScroll()

  useGSAP(
    () => {
      if (!dashRef.current) return
      const blocks = dashRef.current.querySelectorAll('[data-dash-stagger]')
      const counters = dashRef.current.querySelectorAll<HTMLElement>('[data-kpi-target]')

      if (reducedMotion) {
        gsap.set(blocks, { autoAlpha: 1, y: 0 })
        counters.forEach(el => {
          el.textContent = el.dataset.kpiTarget ?? '0'
        })
        ScrollTrigger.refresh()
        return
      }

      gsap.fromTo(
        blocks,
        { autoAlpha: 0, y: 14 },
        { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.05, ease: 'power2.out', clearProps: 'transform,willChange' }
      )

      counters.forEach(el => {
        const target = Number(el.dataset.kpiTarget || '0')
        const state = { val: 0 }
        gsap.to(state, {
          val: target,
          duration: 0.55,
          ease: 'power2.out',
          onUpdate: () => {
            el.textContent = String(Math.round(state.val))
          },
        })
      })

      ScrollTrigger.refresh()
    },
    { scope: dashRef, dependencies: [canManage, profile.role, upcoming.length, totalPending, openNow.length, submitted.length, reducedMotion] }
  )

  return (
    <div ref={dashRef} className="mx-auto max-w-4xl px-4 pb-20 pt-10 sm:px-6">
      <div data-dash-stagger className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <RoleBadge role={profile.role} />
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-50 sm:text-5xl">
            Hello, {profile.first_name || 'there'}
          </h1>
          <p className="mt-2 text-[15px] text-slate-400">
            {canManage
              ? admin
                ? 'You can publish for every club and review all attendance.'
                : `You manage ${memberships.map(m => m.name).join(', ') || 'no clubs yet'}.`
              : 'Everything you’ve submitted, and what you can still confirm.'}
          </p>
        </div>
        {canManage && (
          <button className={`btn ${admin ? 'btn-signal' : 'btn-emerald'}`} onClick={onCreate}>
            <Plus size={17} /> Create event
          </button>
        )}
      </div>

      {canManage ? (
        <>
          <dl data-dash-stagger className="mt-8 grid grid-cols-2 gap-3 sm:max-w-lg">
            <div className="slate-card p-5">
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <CalendarCheck2 size={14} className="text-emerald-400" />
                Upcoming events
              </dt>
              <dd data-kpi-target={upcoming.length} className="mt-2 font-display text-4xl font-extrabold tabular-nums text-slate-50">
                {upcoming.length}
              </dd>
            </div>
            <div
              className={`rounded-xl border p-5 ${
                totalPending
                  ? 'border-emerald-400/35 bg-emerald-500/10'
                  : 'border-white/10 bg-[#111827]'
              }`}
            >
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <Clock size={14} className={totalPending ? 'text-emerald-300' : 'text-slate-400'} />
                Waiting for review
              </dt>
              <dd
                data-kpi-target={totalPending}
                className={`mt-2 font-display text-4xl font-extrabold tabular-nums ${
                  totalPending ? 'text-emerald-300' : 'text-slate-50'
                }`}
              >
                {totalPending}
              </dd>
            </div>
          </dl>

          <Section title="Upcoming" hint="Open an event to review attendance in a slide-over drawer, cancel or delete it.">
            {upcoming.length ? (
              <ul className="grid gap-3">
                {upcoming.map(e => (
                  <EventRow
                    key={e.id}
                    event={e}
                    onOpen={onOpen}
                    badge={pending[e.id] ? `${pending[e.id]} to review` : undefined}
                  />
                ))}
              </ul>
            ) : (
              <Empty>No upcoming events. Create one and it goes straight onto the calendar.</Empty>
            )}
          </Section>

          {past.length > 0 && (
            <Section title="Recently finished">
              <ul className="grid gap-3">
                {past.map(e => (
                  <EventRow
                    key={e.id}
                    event={e}
                    onOpen={onOpen}
                    badge={pending[e.id] ? `${pending[e.id]} to review` : undefined}
                  />
                ))}
              </ul>
            </Section>
          )}
        </>
      ) : (
        <>
          <Section title="Confirm now" hint="Attendance windows that are open right now.">
            {openNow.length ? (
              <ul className="grid gap-3">
                {openNow.map(e => (
                  <EventRow key={e.id} event={e} onOpen={onOpen} />
                ))}
              </ul>
            ) : (
              <Empty>Nothing to confirm at the moment. When an event you attend opens its window, it shows up here.</Empty>
            )}
          </Section>
          <Section title="Your submissions">
            {submitted.length ? (
              <ul className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#111827]">
                {submitted.map(e => {
                  const s = mine.get(e.id)!
                  return (
                    <li key={e.id}>
                      <button
                        onClick={() => onOpen(e)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.04]"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-slate-100">{e.title}</span>
                          <span className="text-sm text-slate-400">
                            {e.club_name} · {formatShortDate(e.starts_at)}
                          </span>
                        </span>
                        <span
                          className={`chip shrink-0 ${
                            s === 'approved'
                              ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                              : s === 'rejected'
                                ? 'border-rose-400/30 bg-rose-500/10 text-rose-300'
                                : 'border-cyan-400/30 bg-cyan-500/10 text-cyan-300'
                          }`}
                        >
                          {s}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <Empty>You haven’t submitted attendance yet. Open an event on the calendar when its window is open.</Empty>
            )}
          </Section>
        </>
      )}
    </div>
  )
}
