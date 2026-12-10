import { useRef } from 'react'
import { CalendarX2, Search } from 'lucide-react'
import CalendarPanel from './CalendarPanel'
import EventRow from './EventRow'
import FeaturedHero from './FeaturedHero'
import type { AttendanceStatus, CampusEvent, Profile } from '../types'
import { dateKey, formatLongDate, formatShortDate } from '../lib/utils'
import { Flip, gsap, ScrollTrigger, useGSAP } from '../lib/motion'
import { useSmoothScroll } from './SmoothScrollProvider'

type Props = {
  profile: Profile | null
  events: CampusEvent[]
  visible: CampusEvent[]
  dayEvents: CampusEvent[]
  nextUp: CampusEvent[]
  clubNames: string[]
  eventsLoaded: boolean
  month: Date
  selectedDate: Date
  query: string
  clubFilter: string
  mine: Map<string, AttendanceStatus>
  onMonth: (d: Date) => void
  onSelectDate: (d: Date) => void
  onQuery: (q: string) => void
  onClubFilter: (c: string) => void
  onOpenEvent: (e: CampusEvent) => void
  onSignIn: () => void
}

export default function EventDiscovery({
  profile,
  events,
  visible,
  dayEvents,
  nextUp,
  clubNames,
  eventsLoaded,
  month,
  selectedDate,
  query,
  clubFilter,
  mine,
  onMonth,
  onSelectDate,
  onQuery,
  onClubFilter,
  onOpenEvent,
  onSignIn,
}: Props) {
  const discoveryRef = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLUListElement>(null)
  const flipStateRef = useRef<Flip.FlipState | null>(null)
  const batchReadyRef = useRef(false)
  const { reducedMotion } = useSmoothScroll()

  const isToday = dateKey(selectedDate) === dateKey(new Date())

  const handleCategoryChange = (nextClub: string) => {
    if (nextClub === clubFilter) return
    if (!reducedMotion && gridRef.current) {
      const cards = gridRef.current.querySelectorAll('.discovery-card')
      if (cards.length) {
        flipStateRef.current = Flip.getState(cards)
      }
    }
    onClubFilter(nextClub)
  }

  // Initial ScrollTrigger.batch() staggered GPU-accelerated card entrances
  useGSAP(
    () => {
      if (!eventsLoaded || !gridRef.current) return
      const cards = gridRef.current.querySelectorAll('.discovery-card')
      if (!cards.length) return

      if (reducedMotion) {
        gsap.set(cards, { autoAlpha: 1, y: 0, scale: 1 })
        batchReadyRef.current = true
        return
      }

      if (!batchReadyRef.current) {
        gsap.set(cards, { autoAlpha: 0, y: 24, scale: 0.98 })
        ScrollTrigger.batch(cards, {
          interval: 0.08,
          batchMax: 4,
          start: 'top 90%',
          once: true,
          onEnter: batch => {
            gsap.to(batch, {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.45,
              stagger: 0.06,
              ease: 'power2.out',
              overwrite: true,
              clearProps: 'transform,willChange',
            })
          },
        })
        batchReadyRef.current = true
        ScrollTrigger.refresh()
      }
    },
    { scope: gridRef, dependencies: [eventsLoaded, reducedMotion] }
  )

  // GSAP Flip transition when filtering by club/category or search query
  useGSAP(
    () => {
      if (!gridRef.current) return
      const cards = gridRef.current.querySelectorAll('.discovery-card')

      if (reducedMotion) {
        flipStateRef.current = null
        if (cards.length) gsap.set(cards, { autoAlpha: 1, y: 0, scale: 1 })
        ScrollTrigger.refresh()
        return
      }

      if (flipStateRef.current) {
        const state = flipStateRef.current
        flipStateRef.current = null
        Flip.from(state, {
          targets: cards,
          duration: 0.42,
          ease: 'power2.inOut',
          stagger: 0.035,
          scale: true,
          prune: true,
          onEnter: elements =>
            gsap.fromTo(
              elements,
              { autoAlpha: 0, y: 14, scale: 0.96 },
              { autoAlpha: 1, y: 0, scale: 1, duration: 0.32, stagger: 0.04, ease: 'power2.out', clearProps: 'transform,willChange' }
            ),
          onComplete: () => {
            if (cards.length) gsap.set(cards, { autoAlpha: 1 })
            ScrollTrigger.refresh()
          },
        })
      } else {
        ScrollTrigger.refresh()
      }
    },
    { scope: gridRef, dependencies: [clubFilter, query, visible.length, reducedMotion] }
  )

  return (
    <div ref={discoveryRef} className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6">
      <FeaturedHero
        profile={profile}
        events={events}
        clubCount={clubNames.length}
        onOpenEvent={onOpenEvent}
        onSignIn={onSignIn}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[350px_1fr]">
        <div className="lg:sticky lg:top-24">
          <CalendarPanel
            month={month}
            selected={selectedDate}
            events={visible}
            onMonth={onMonth}
            onSelect={d => {
              onSelectDate(d)
              onMonth(d)
            }}
          />
        </div>

        <section aria-label="Events on the selected day">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <h2 className="text-3xl font-extrabold leading-none tracking-tight text-slate-50 sm:text-4xl">
                {isToday ? 'Today' : selectedDate.toLocaleDateString('en-GB', { weekday: 'long' })}
              </h2>
              <p className="mt-2 text-sm text-slate-400" aria-live="polite">
                {formatLongDate(selectedDate)} · {dayEvents.length} {dayEvents.length === 1 ? 'event' : 'events'}
              </p>
            </div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <label className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                <span className="sr-only">Search events</span>
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  className="field !py-2 pl-9 text-sm"
                  type="search"
                  placeholder="Search events"
                  value={query}
                  onChange={e => onQuery(e.target.value)}
                />
              </label>
            </div>
          </div>

          <div className="mt-5">
            {!eventsLoaded ? (
              <p className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-slate-400">
                Loading events…
              </p>
            ) : dayEvents.length ? (
              <ul className="grid gap-3">
                {dayEvents.map(e => (
                  <EventRow key={e.id} event={e} mine={mine.get(e.id)} onOpen={onOpenEvent} />
                ))}
              </ul>
            ) : (
              <div className="slate-card px-5 py-7">
                <div className="flex items-center gap-3 text-slate-100">
                  <CalendarX2 size={21} className="text-cyan-400" />
                  <p className="font-display text-lg font-bold">
                    {query || clubFilter ? 'Nothing matches on this day' : 'Nothing scheduled this day'}
                  </p>
                </div>
                {nextUp.length > 0 ? (
                  <>
                    <p className="mt-3 text-sm text-slate-400">Coming up next:</p>
                    <ul className="mt-2 grid gap-1.5">
                      {nextUp.map(e => (
                        <li key={e.id}>
                          <button
                            className="flex w-full items-center justify-between gap-3 rounded-lg border border-transparent px-3 py-2 text-left transition-colors hover:border-white/10 hover:bg-white/[0.04]"
                            onClick={() => {
                              const d = new Date(e.starts_at)
                              onSelectDate(d)
                              onMonth(d)
                            }}
                          >
                            <span className="min-w-0 truncate font-semibold text-slate-100">{e.title}</span>
                            <span className="shrink-0 text-xs font-medium text-cyan-300">{formatShortDate(e.starts_at)}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="mt-3 text-sm text-slate-400">
                    No later events either. Check back soon
                    {query || clubFilter ? ', or clear your search and category filter' : ''}.
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Category-filtered Discovery Grid with ScrollTrigger.batch() + GSAP Flip */}
      <section aria-label="All campus events" className="mt-12 border-t border-white/10 pt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-50 sm:text-3xl">Explore upcoming schedule</h2>
            <p className="mt-1 text-sm text-slate-400">Filter by hosting club or society to jump directly to an event.</p>
          </div>
          <span className="text-xs font-semibold text-slate-400">
            Showing <strong className="text-slate-100">{visible.length}</strong> {visible.length === 1 ? 'event' : 'events'}
          </span>
        </div>

        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter events by club">
          <button
            type="button"
            onClick={() => handleCategoryChange('')}
            aria-pressed={clubFilter === ''}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              clubFilter === ''
                ? 'border-cyan-400/50 bg-cyan-400 text-[#090D16]'
                : 'border-white/10 bg-[#111827] text-slate-300 hover:border-white/25 hover:text-white'
            }`}
          >
            All clubs
          </button>
          {clubNames.map(name => (
            <button
              key={name}
              type="button"
              onClick={() => handleCategoryChange(name)}
              aria-pressed={clubFilter === name}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                clubFilter === name
                  ? 'border-cyan-400/50 bg-cyan-400 text-[#090D16]'
                  : 'border-white/10 bg-[#111827] text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        {visible.length > 0 ? (
          <ul ref={gridRef} className="mt-6 grid gap-4 md:grid-cols-2">
            {visible.map(e => (
              <EventRow
                key={e.id}
                event={e}
                mine={mine.get(e.id)}
                onOpen={onOpenEvent}
                flipId={`flip-${e.id}`}
                className="discovery-card"
              />
            ))}
          </ul>
        ) : (
          <div className="slate-card mt-6 px-5 py-10 text-center text-sm text-slate-400">
            No events match your current search or club filter.
          </div>
        )}
      </section>
    </div>
  )
}
