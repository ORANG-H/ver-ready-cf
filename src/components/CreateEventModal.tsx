import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, Check, MapPin } from 'lucide-react'
import Modal from './Modal'
import type { MembershipClub } from '../types'
import { readableOn, toLocalInput } from '../lib/utils'
import { gsap, useGSAP } from '../lib/motion'
import { useSmoothScroll } from './SmoothScrollProvider'

export type NewEvent = {
  title: string
  description: string
  location: string
  club_id: string
  starts_at: string
  ends_at: string
  attendance_opens_at: string
  attendance_closes_at: string
  background_color: string
  button_color: string
}

const SWATCHES = [
  { name: 'Cyan', bg: '#0c2432', accent: '#22d3ee' },
  { name: 'Emerald', bg: '#0b2920', accent: '#10b981' },
  { name: 'Blue', bg: '#111d3a', accent: '#60a5fa' },
  { name: 'Violet', bg: '#1e1636', accent: '#a78bfa' },
  { name: 'Amber', bg: '#2b200d', accent: '#f59e0b' },
  { name: 'Rose', bg: '#2d1220', accent: '#fb7185' },
]

const STEPS = [
  { id: 0, label: 'Details' },
  { id: 1, label: 'Schedule' },
  { id: 2, label: 'Style & Publish' },
]

const addMin = (iso: string, min: number) => toLocalInput(new Date(new Date(iso).getTime() + min * 60000))

type Props = { clubs: MembershipClub[]; onClose: () => void; onCreate: (e: NewEvent) => Promise<string | null> }

export default function CreateEventModal({ clubs, onClose, onCreate }: Props) {
  const start0 = new Date()
  start0.setHours(start0.getHours() + 1, 0, 0, 0)
  const s0 = toLocalInput(start0)
  const e0 = addMin(s0, 120)

  const [f, setF] = useState({
    title: '',
    description: '',
    location: '',
    club_id: clubs.length === 1 ? clubs[0].id : '',
    starts: s0,
    ends: e0,
    opens: addMin(s0, -30),
    closes: addMin(e0, 30),
  })
  const [touched, setTouched] = useState(false)
  const [swatch, setSwatch] = useState(0)
  const [step, setStep] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const formRef = useRef<HTMLFormElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const directionRef = useRef<1 | -1>(1)
  const { reducedMotion } = useSmoothScroll()

  const set = (k: keyof typeof f, v: string) => setF(p => ({ ...p, [k]: v }))

  function setTimes(k: 'starts' | 'ends', v: string) {
    setF(p => {
      const next = { ...p, [k]: v }
      if (!touched && v) {
        next.opens = addMin(next.starts, -30)
        next.closes = addMin(next.ends, 30)
      }
      return next
    })
  }

  useGSAP(
    () => {
      const progress = progressRef.current
      const panel = formRef.current?.querySelector('[data-step-panel]')
      const items = formRef.current?.querySelectorAll('[data-step-item]')

      if (reducedMotion) {
        if (progress) gsap.set(progress, { scaleX: (step + 1) / STEPS.length })
        if (panel) gsap.set(panel, { autoAlpha: 1, x: 0 })
        if (items?.length) gsap.set(items, { autoAlpha: 1, y: 0 })
        return
      }

      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
      if (progress) {
        tl.to(progress, { scaleX: (step + 1) / STEPS.length, duration: 0.32, ease: 'power2.inOut' }, 0)
      }
      if (panel) {
        tl.fromTo(
          panel,
          { autoAlpha: 0, x: directionRef.current * 24 },
          { autoAlpha: 1, x: 0, duration: 0.3, clearProps: 'transform,willChange' },
          0.02
        )
      }
      if (items?.length) {
        tl.fromTo(
          items,
          { autoAlpha: 0, y: 8 },
          { autoAlpha: 1, y: 0, duration: 0.24, stagger: 0.04, clearProps: 'transform,willChange' },
          0.06
        )
      }
    },
    { scope: formRef, dependencies: [step, reducedMotion] }
  )

  function validateStep(targetStep: number): boolean {
    setError('')
    if (targetStep === 0) {
      if (!f.title.trim()) {
        setError('Give your event a clear name.')
        return false
      }
      if (!f.description.trim()) {
        setError('Add a short description so students know what to expect.')
        return false
      }
      if (!f.club_id) {
        setError('Choose the club that is hosting this event.')
        return false
      }
    }
    if (targetStep === 1) {
      const t = { s: new Date(f.starts), e: new Date(f.ends), o: new Date(f.opens), c: new Date(f.closes) }
      if ([t.s, t.e, t.o, t.c].some(d => Number.isNaN(d.getTime()))) {
        setError('Fill in all four date and time fields.')
        return false
      }
      if (t.e <= t.s) {
        setError('The event must end after it starts.')
        return false
      }
      if (t.c <= t.o) {
        setError('Attendance must close after it opens.')
        return false
      }
      if (t.o > t.e) {
        setError('Attendance should open before the event ends.')
        return false
      }
    }
    return true
  }

  function goToStep(next: number) {
    if (next === step) return
    if (next > step) {
      for (let s = step; s < next; s++) {
        if (!validateStep(s)) return
      }
    } else {
      setError('')
    }
    directionRef.current = next > step ? 1 : -1
    setStep(next)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!validateStep(0) || !validateStep(1)) return
    const t = { s: new Date(f.starts), e: new Date(f.ends), o: new Date(f.opens), c: new Date(f.closes) }
    const sw = SWATCHES[swatch]
    setBusy(true)
    const err = await onCreate({
      title: f.title.trim(),
      description: f.description.trim(),
      location: f.location.trim(),
      club_id: f.club_id,
      starts_at: t.s.toISOString(),
      ends_at: t.e.toISOString(),
      attendance_opens_at: t.o.toISOString(),
      attendance_closes_at: t.c.toISOString(),
      background_color: sw.bg,
      button_color: sw.accent,
    })
    setBusy(false)
    if (err) setError(err)
  }

  const selectedClubName = clubs.find(c => c.id === f.club_id)?.name || 'Hosting club'
  const activeSwatch = SWATCHES[swatch]

  return (
    <Modal title="Create event" onClose={onClose} width="max-w-2xl">
      <form ref={formRef} onSubmit={submit} className="p-6 sm:p-8">
        <div className="pr-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            Staff Event Studio
          </span>
          <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-50 sm:text-3xl">Create an event</h2>
          <p className="mt-1 text-sm text-slate-400">
            Step {step + 1} of {STEPS.length} — {STEPS[step].label}
          </p>
        </div>

        {/* Stepper + GSAP progress bar */}
        <div className="mt-5">
          <div className="mb-2.5 grid grid-cols-3 gap-2">
            {STEPS.map(s => {
              const active = step === s.id
              const complete = step > s.id
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goToStep(s.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                      : complete
                        ? 'border-white/15 bg-white/[0.04] text-slate-200 hover:border-white/25'
                        : 'border-white/10 bg-[#0D1322] text-slate-500'
                  }`}
                >
                  {complete ? <Check size={13} className="text-emerald-400" /> : <span>{s.id + 1}.</span>}
                  <span>{s.label}</span>
                </button>
              )
            })}
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              ref={progressRef}
              className="h-full w-full origin-left rounded-full bg-emerald-400"
              style={{ transform: `scaleX(${(step + 1) / STEPS.length})` }}
            />
          </div>
        </div>

        <div data-step-panel key={step} className="mt-6 grid gap-4">
          {step === 0 && (
            <>
              <label data-step-item className="label">
                Event name
                <input
                  className="field"
                  required
                  maxLength={120}
                  value={f.title}
                  onChange={e => set('title', e.target.value)}
                  placeholder="Creative coding night"
                />
              </label>
              <label data-step-item className="label">
                Description
                <textarea
                  className="field"
                  required
                  rows={3}
                  maxLength={1000}
                  value={f.description}
                  onChange={e => set('description', e.target.value)}
                  placeholder="What will happen, and who is it for?"
                />
              </label>
              <div data-step-item className="grid gap-4 sm:grid-cols-2">
                <label className="label">
                  Club
                  <select className="field" required value={f.club_id} onChange={e => set('club_id', e.target.value)}>
                    <option value="" disabled>
                      {clubs.length ? 'Choose a club' : 'No club assigned to you'}
                    </option>
                    {clubs.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="label">
                  Location
                  <input
                    className="field"
                    value={f.location}
                    onChange={e => set('location', e.target.value)}
                    placeholder="Building and room"
                  />
                </label>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <fieldset data-step-item className="grid gap-4 sm:grid-cols-2">
                <legend className="sr-only">Event time</legend>
                <label className="label">
                  Starts
                  <input className="field" type="datetime-local" required value={f.starts} onChange={e => setTimes('starts', e.target.value)} />
                </label>
                <label className="label">
                  Ends
                  <input className="field" type="datetime-local" required value={f.ends} onChange={e => setTimes('ends', e.target.value)} />
                </label>
              </fieldset>
              <fieldset data-step-item className="slate-subcard grid gap-4 p-4 sm:grid-cols-2">
                <legend className="px-1 text-sm font-semibold text-emerald-300">Attendance window</legend>
                <label className="label">
                  Opens
                  <input
                    className="field"
                    type="datetime-local"
                    required
                    value={f.opens}
                    onChange={e => {
                      setTouched(true)
                      set('opens', e.target.value)
                    }}
                  />
                </label>
                <label className="label">
                  Closes
                  <input
                    className="field"
                    type="datetime-local"
                    required
                    value={f.closes}
                    onChange={e => {
                      setTouched(true)
                      set('closes', e.target.value)
                    }}
                  />
                </label>
                <p className="text-xs text-slate-400 sm:col-span-2">
                  Students can only submit attendance inside this window. It defaults to 30 minutes before start and 30 minutes after end.
                </p>
              </fieldset>
            </>
          )}

          {step === 2 && (
            <>
              <fieldset data-step-item>
                <legend className="mb-2 text-sm font-semibold text-slate-200">Accent colour</legend>
                <div className="flex flex-wrap gap-2">
                  {SWATCHES.map((s, i) => (
                    <label key={s.name} className="cursor-pointer">
                      <input type="radio" name="swatch" className="peer sr-only" checked={swatch === i} onChange={() => setSwatch(i)} />
                      <span
                        className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0D1322] px-3 py-2 text-xs font-semibold text-slate-200 peer-checked:border-emerald-400 peer-checked:ring-2 peer-checked:ring-emerald-400/25"
                      >
                        <i className="block h-3.5 w-3.5 rounded-full" style={{ background: s.accent }} />
                        {s.name}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div data-step-item className="slate-subcard overflow-hidden">
                <div className="border-b border-white/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Live card preview
                </div>
                <div className="grid grid-cols-[92px_1fr]">
                  <div
                    className="flex flex-col justify-center px-3 py-4"
                    style={{ background: activeSwatch.accent, color: readableOn(activeSwatch.accent) }}
                  >
                    <span className="font-display text-2xl font-extrabold leading-none tabular-nums">
                      {f.starts ? f.starts.slice(11, 16) : '18:00'}
                    </span>
                    <span className="mt-1 text-[11px] font-semibold opacity-85">
                      until {f.ends ? f.ends.slice(11, 16) : '20:00'}
                    </span>
                  </div>
                  <div className="min-w-0 p-4">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">{selectedClubName}</div>
                    <div className="mt-1 truncate font-display text-lg font-bold text-slate-50">
                      {f.title.trim() || 'Untitled event'}
                    </div>
                    <div className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {f.description.trim() || 'Your event description appears here.'}
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays size={13} className="text-emerald-400" />
                        {f.starts ? f.starts.slice(0, 10) : 'TBD'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={13} className="text-emerald-400" />
                        {f.location.trim() || 'Campus venue'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-300">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-between gap-2 border-t border-white/10 pt-4">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={step === 0 ? onClose : () => goToStep(step - 1)}
          >
            {step === 0 ? (
              'Cancel'
            ) : (
              <>
                <ArrowLeft size={15} /> Back
              </>
            )}
          </button>

          {step < STEPS.length - 1 ? (
            <button type="button" className="btn btn-emerald" onClick={() => goToStep(step + 1)}>
              Next step <ArrowRight size={15} />
            </button>
          ) : (
            <button type="submit" className="btn btn-emerald" disabled={busy}>
              {busy ? 'Publishing…' : 'Publish event'}
            </button>
          )}
        </div>
      </form>
    </Modal>
  )
}
