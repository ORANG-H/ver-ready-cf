import { ArrowRight, CalendarDays, MapPin, Sparkles } from 'lucide-react'
import DotGrid from './reactbits/DotGrid/DotGrid'
import SplitText from './reactbits/SplitText/SplitText'
import { useSmoothScroll } from './SmoothScrollProvider'
import type { CampusEvent, Profile } from '../types'
import { formatShortDate, formatTime } from '../lib/utils'

type Props = {
  profile: Profile | null
  events: CampusEvent[]
  clubCount: number
  onOpenEvent: (e: CampusEvent) => void
  onSignIn: () => void
}

export default function FeaturedHero({ profile, events, clubCount, onOpenEvent, onSignIn }: Props) {
  const { reducedMotion } = useSmoothScroll()
  const featured = events.find(e => e.status === 'published') ?? events[0] ?? null

  return (
    <section
      aria-label="Featured campus events"
      className="relative mb-8 overflow-hidden rounded-2xl border border-white/10 bg-[#111827] px-5 py-7 sm:px-8 sm:py-10"
    >
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <DotGrid
          dotSize={3}
          gap={22}
          baseColor="#1e293b"
          activeColor="#22d3ee"
          proximity={130}
          strength={0.65}
          glow={0.4}
          fade={0.7}
          opacity={0.45}
          mouseInteraction={!reducedMotion}
          clickShock={false}
          paused={reducedMotion}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#090D16]/75 via-[#111827]/65 to-[#090D16]/90" />
      </div>

      <div className="relative z-10 grid items-center gap-6 lg:grid-cols-[1.25fr_0.95fr]">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3 py-1 text-xs font-semibold tracking-wide text-cyan-300">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" aria-hidden="true" />
            <Sparkles size={12} aria-hidden="true" />
            Student Discovery
          </span>

          <div className="mt-3">
            <SplitText
              tag="h1"
              text="Discover what’s happening across campus"
              splitType="words"
              effect="rise"
              mask={true}
              trigger="load"
              delay={45}
              duration={0.65}
              textAlign="left"
              className="font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-slate-50 sm:text-5xl"
            />
          </div>

          <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-[15px]">
            Browse society workshops, build nights, and guest talks. Open any event to view details or confirm your attendance inside the check-in window.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {!profile && (
              <button className="btn btn-primary btn-sm" onClick={onSignIn}>
                Sign in to check in <ArrowRight size={14} />
              </button>
            )}
            <div className="flex items-center gap-4 text-xs font-semibold text-slate-400">
              <span className="rounded-lg border border-white/10 bg-[#090D16]/70 px-3 py-1.5">
                <strong className="text-slate-100">{events.filter(e => e.status === 'published').length}</strong> live events
              </span>
              <span className="rounded-lg border border-white/10 bg-[#090D16]/70 px-3 py-1.5">
                <strong className="text-slate-100">{clubCount}</strong> active clubs
              </span>
            </div>
          </div>
        </div>

        {featured && (
          <button
            type="button"
            onClick={() => onOpenEvent(featured)}
            className="group relative rounded-xl border border-white/10 bg-[#090D16]/80 p-5 text-left backdrop-blur-md transition-colors hover:border-cyan-400/40"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-300">
                Featured spotlight
              </span>
              <span className="text-xs font-medium text-slate-400">
                {featured.club_name || 'University'}
              </span>
            </div>
            <h2 className="mt-2 font-display text-xl font-bold text-slate-50 transition-colors group-hover:text-cyan-200">
              {featured.title}
            </h2>
            <p className="mt-1.5 line-clamp-2 text-sm text-slate-400">{featured.description}</p>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={14} className="text-cyan-400" />
                {formatShortDate(featured.starts_at)} · {formatTime(featured.starts_at)}
              </span>
              <span className="inline-flex items-center gap-1 text-slate-400">
                <MapPin size={13} className="text-cyan-400/80" />
                {featured.location || 'Campus'}
              </span>
            </div>
          </button>
        )}
      </div>
    </section>
  )
}
