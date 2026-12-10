import { useMemo } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { CampusEvent } from '../types'
import { dateKey, formatLongDate, safeHex } from '../lib/utils'

type Props = { month: Date; selected: Date; events: CampusEvent[]; onMonth: (d: Date) => void; onSelect: (d: Date) => void }
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

export default function CalendarPanel({ month, selected, events, onMonth, onSelect }: Props) {
  const y = month.getFullYear()
  const m = month.getMonth()
  const cells = useMemo(() => {
    const lead = (new Date(y, m, 1).getDay() + 6) % 7
    const count = new Date(y, m + 1, 0).getDate()
    return [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => new Date(y, m, i + 1))]
  }, [y, m])

  const byDay = useMemo(() => {
    const map = new Map<string, CampusEvent[]>()
    for (const e of events) {
      const k = dateKey(e.starts_at)
      map.set(k, [...(map.get(k) ?? []), e])
    }
    return map
  }, [events])

  const todayKey = dateKey(new Date())
  const selKey = dateKey(selected)
  const goToday = () => {
    const t = new Date()
    onMonth(t)
    onSelect(t)
  }

  return (
    <section aria-label="Calendar" className="slate-card p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-xl font-bold text-slate-50" aria-live="polite">
          {month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
        </h2>
        <div className="flex gap-1.5">
          <button className="icon-btn" aria-label="Previous month" onClick={() => onMonth(new Date(y, m - 1, 1))}>
            <ChevronLeft size={18} />
          </button>
          <button className="icon-btn" aria-label="Next month" onClick={() => onMonth(new Date(y, m + 1, 1))}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-xs font-semibold text-slate-400" aria-hidden="true">
        {WEEKDAYS.map(d => (
          <span key={d} className="pb-2">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((d, i) => {
          if (!d) return <span key={`b${i}`} />
          const k = dateKey(d)
          const list = byDay.get(k) ?? []
          const isToday = k === todayKey
          const isSel = k === selKey
          return (
            <button
              key={k}
              onClick={() => onSelect(d)}
              aria-pressed={isSel}
              aria-label={`${formatLongDate(d)}${isToday ? ', today' : ''}, ${
                list.length ? `${list.length} event${list.length > 1 ? 's' : ''}` : 'no events'
              }`}
              className={`relative mx-auto grid h-10 w-10 place-items-center text-sm font-semibold transition-colors ${
                isToday
                  ? 'rounded-[9px] bg-cyan-400 text-[#090D16]'
                  : 'rounded-full text-slate-200 hover:bg-white/[0.07]'
              } ${isSel && !isToday ? 'bg-white/10 ring-1 ring-cyan-400/70' : ''} ${
                isSel && isToday ? 'ring-2 ring-white ring-offset-2 ring-offset-[#111827]' : ''
              }`}
            >
              {d.getDate()}
              {list.length > 0 && (
                <span className="absolute bottom-[3px] flex gap-[3px]" aria-hidden="true">
                  {list.slice(0, 3).map(e => (
                    <i
                      key={e.id}
                      className="block h-[5px] w-[5px] rounded-full"
                      style={{ background: isToday ? '#090D16' : safeHex(e.button_color, '#22d3ee') }}
                    />
                  ))}
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-slate-400">
        <span className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <i className="block h-3 w-3 rounded-[3px] bg-cyan-400" /> Today
          </span>
          <span className="flex items-center gap-1.5">
            <i className="block h-3 w-3 rounded-full border border-slate-500" /> Other days
          </span>
        </span>
        <button
          onClick={goToday}
          className="font-semibold text-cyan-300 underline decoration-cyan-400/40 decoration-2 underline-offset-4 hover:text-cyan-200"
        >
          Go to today
        </button>
      </div>
    </section>
  )
}
