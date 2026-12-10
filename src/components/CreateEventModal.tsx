import { useState } from 'react'
import Modal from './Modal'
import type { MembershipClub } from '../types'
import { toLocalInput } from '../lib/utils'

export type NewEvent = { title: string; description: string; location: string; club_id: string; starts_at: string; ends_at: string; attendance_opens_at: string; attendance_closes_at: string; background_color: string; button_color: string }

const SWATCHES = [
  { name: 'Blue', bg: '#e6edff', accent: '#3552d9' },
  { name: 'Orange', bg: '#ffeadb', accent: '#c4561f' },
  { name: 'Green', bg: '#dcf3e8', accent: '#14754f' },
  { name: 'Violet', bg: '#ece6ff', accent: '#6b46c1' },
  { name: 'Pink', bg: '#fde4ea', accent: '#b8325a' },
  { name: 'Gold', bg: '#fff3c9', accent: '#a87500' },
]
const addMin = (iso: string, min: number) => toLocalInput(new Date(new Date(iso).getTime() + min * 60000))

type Props = { clubs: MembershipClub[]; onClose: () => void; onCreate: (e: NewEvent) => Promise<string | null> }

export default function CreateEventModal({ clubs, onClose, onCreate }: Props) {
  const start0 = new Date(); start0.setHours(start0.getHours() + 1, 0, 0, 0)
  const s0 = toLocalInput(start0), e0 = addMin(s0, 120)
  const [f, setF] = useState({ title: '', description: '', location: '', club_id: clubs.length === 1 ? clubs[0].id : '', starts: s0, ends: e0, opens: addMin(s0, -30), closes: addMin(e0, 30) })
  const [touched, setTouched] = useState(false) // once the organiser edits the attendance window, stop auto-filling it
  const [swatch, setSwatch] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k: keyof typeof f, v: string) => setF(p => ({ ...p, [k]: v }))

  function setTimes(k: 'starts' | 'ends', v: string) {
    setF(p => {
      const next = { ...p, [k]: v }
      if (!touched && v) { next.opens = addMin(next.starts, -30); next.closes = addMin(next.ends, 30) }
      return next
    })
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    const t = { s: new Date(f.starts), e: new Date(f.ends), o: new Date(f.opens), c: new Date(f.closes) }
    if ([t.s, t.e, t.o, t.c].some(d => Number.isNaN(d.getTime()))) return setError('Fill in all four date and time fields.')
    if (t.e <= t.s) return setError('The event must end after it starts.')
    if (t.c <= t.o) return setError('Attendance must close after it opens.')
    if (t.o > t.e) return setError('Attendance should open before the event ends.')
    if (!f.club_id) return setError('Choose the club that is hosting this event.')
    const sw = SWATCHES[swatch]
    setBusy(true)
    const err = await onCreate({ title: f.title.trim(), description: f.description.trim(), location: f.location.trim(), club_id: f.club_id, starts_at: t.s.toISOString(), ends_at: t.e.toISOString(), attendance_opens_at: t.o.toISOString(), attendance_closes_at: t.c.toISOString(), background_color: sw.bg, button_color: sw.accent })
    setBusy(false)
    if (err) setError(err)
  }

  return (
    <Modal title="Create event" onClose={onClose} width="max-w-2xl">
      <form onSubmit={submit} className="p-6 sm:p-8">
        <h2 className="text-3xl font-extrabold tracking-tight">Create an event</h2>
        <p className="mb-6 mt-1.5 text-[15px] text-mute">It appears on the public calendar as soon as you publish it.</p>
        <div className="grid gap-4">
          <label className="label">Event name<input className="field" required maxLength={120} value={f.title} onChange={e => set('title', e.target.value)} placeholder="Creative coding night" /></label>
          <label className="label">Description<textarea className="field" required rows={3} maxLength={1000} value={f.description} onChange={e => set('description', e.target.value)} placeholder="What will happen, and who is it for?" /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="label">Club
              <select className="field" required value={f.club_id} onChange={e => set('club_id', e.target.value)}>
                <option value="" disabled>{clubs.length ? 'Choose a club' : 'No club assigned to you'}</option>
                {clubs.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="label">Location<input className="field" value={f.location} onChange={e => set('location', e.target.value)} placeholder="Building and room" /></label>
          </div>
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="sr-only">Event time</legend>
            <label className="label">Starts<input className="field" type="datetime-local" required value={f.starts} onChange={e => setTimes('starts', e.target.value)} /></label>
            <label className="label">Ends<input className="field" type="datetime-local" required value={f.ends} onChange={e => setTimes('ends', e.target.value)} /></label>
          </fieldset>
          <fieldset className="grid gap-4 rounded-lg border border-line bg-white p-4 sm:grid-cols-2">
            <legend className="px-1 text-sm font-semibold text-ink">Attendance window</legend>
            <label className="label">Opens<input className="field" type="datetime-local" required value={f.opens} onChange={e => { setTouched(true); set('opens', e.target.value) }} /></label>
            <label className="label">Closes<input className="field" type="datetime-local" required value={f.closes} onChange={e => { setTouched(true); set('closes', e.target.value) }} /></label>
            <p className="text-xs text-mute sm:col-span-2">Students can only submit attendance inside this window. It starts 30 minutes before the event and ends 30 minutes after, unless you change it.</p>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-ink">Card colour</legend>
            <div className="flex flex-wrap gap-2">
              {SWATCHES.map((s, i) => (
                <label key={s.name} className="cursor-pointer">
                  <input type="radio" name="swatch" className="peer sr-only" checked={swatch === i} onChange={() => setSwatch(i)} />
                  <span className="flex items-center gap-2 rounded-md border border-line px-2.5 py-1.5 text-sm font-semibold text-ink peer-checked:border-ink peer-checked:ring-2 peer-checked:ring-signal peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2" style={{ background: s.bg }}>
                    <i className="block h-3.5 w-3.5 rounded-full" style={{ background: s.accent }} />{s.name}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {error && <p role="alert" className="rounded-md bg-bad/10 px-3 py-2 text-sm font-medium text-bad">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Publishing…' : 'Publish event'}</button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
