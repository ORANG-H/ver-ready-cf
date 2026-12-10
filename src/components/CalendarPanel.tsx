import { useMemo } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { CampusEvent } from '../types'
import { dateKey, formatLongDate } from '../lib/utils'

type Props = { month: Date; selected: Date; events: CampusEvent[]; onMonth: (d: Date) => void; onSelect: (d: Date) => void }
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

export default function CalendarPanel({ month, selected, events, onMonth, onSelect }: Props) {
  const y = month.getFullYear(), m = month.getMonth()
  const cells = useMemo(() => {
    const lead = (new Date(y, m, 1).getDay() + 6) % 7
    const count = new Date(y, m + 1, 0).getDate()
    return [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => new Date(y, m, i + 1))]
  }, [y, m])
  const byDay = useMemo(() => {
    const map = new Map<string, CampusEvent[]>()
    for (const e of events) { const k = dateKey(e.starts_at); map.set(k, [...(map.get(k) ?? []), e]) }
    return map
  }, [events])
  const todayKey = dateKey(new Date()), selKey = dateKey(selected)
  const goToday = () => { const t = new Date(); onMonth(t); onSelect(t) }

  return (
    <section aria-label="Calendar" className="rounded-xl border border-line bg-surface p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-xl font-bold" aria-live="polite">{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2>
        <div className="flex gap-1.5">
          <button className="icon-btn" aria-label="Previous month" onClick={() => onMonth(new Date(y, m - 1, 1))}><ChevronLeft size={18} /></button>
          <button className="icon-btn" aria-label="Next month" onClick={() => onMonth(new Date(y, m + 1, 1))}><ChevronRight size={18} /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-xs font-semibold text-mute" aria-hidden="true">
        {WEEKDAYS.map(d => <span key={d} className="pb-2">{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((d, i) => {
          if (!d) return <span key={`b${i}`} />
          const k = dateKey(d), list = byDay.get(k) ?? []
          const isToday = k === todayKey, isSel = k === selKey
          return (
            <button key={k} onClick={() => onSelect(d)} aria-pressed={isSel}
              aria-label={`${formatLongDate(d)}${isToday ? ', today' : ''}, ${list.length ? `${list.length} event${list.length > 1 ? 's' : ''}` : 'no events'}`}
              className={`relative mx-auto grid h-10 w-10 place-items-center text-sm font-semibold transition-colors
                ${isToday ? 'rounded-[9px] bg-ink text-white' : 'rounded-full text-body hover:bg-ink/5'}
                ${isSel && !isToday ? 'ring-2 ring-ink' : ''} ${isSel && isToday ? 'ring-2 ring-signal ring-offset-2 ring-offset-surface' : ''}`}>
              {d.getDate()}
              {list.length > 0 && (
                <span className="absolute bottom-[3px] flex gap-[3px]" aria-hidden="true">
                  {list.slice(0, 3).map(e => <i key={e.id} className="block h-[5px] w-[5px] rounded-full" style={{ background: isToday ? '#ffd43b' : e.button_color }} />)}
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-mute">
        <span className="flex items-center gap-4">
          <span className="flex items-center gap-1.5"><i className="block h-3 w-3 rounded-[3px] bg-ink" /> Today</span>
          <span className="flex items-center gap-1.5"><i className="block h-3 w-3 rounded-full border-[1.5px] border-mute" /> Other days</span>
        </span>
        <button onClick={goToday} className="font-semibold text-ink underline decoration-signal decoration-2 underline-offset-4">Go to today</button>
      </div>
    </section>
  )
}
