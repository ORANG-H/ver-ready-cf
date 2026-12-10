import { useMemo, useRef, useState } from 'react'
import { Building2, Check, Clock, Layers, Plus, RefreshCw, Search, ShieldCheck, Users, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import type { CampusEvent, Club, ManagerRow, Profile, Role } from '../types'
import { formatShortDate, formatTime, initials, roleLabel } from '../lib/utils'
import { RoleBadge, avatarAccentClasses } from './RoleBadge'
import { gsap, ScrollTrigger, useGSAP } from '../lib/motion'
import { useSmoothScroll } from './SmoothScrollProvider'

type Props = {
  adminRole: Role
  clubs: Club[]
  managerRows: ManagerRow[]
  events: CampusEvent[]
  pending: Record<string, number>
  onRefresh: () => Promise<void>
  onSyncEvents: () => Promise<void>
  onApproveEvent: (e: CampusEvent) => Promise<boolean>
  onRejectEvent: (e: CampusEvent) => Promise<boolean>
  onOpenEvent: (e: CampusEvent) => void
  onNotice: (message: string) => void
}

const activeClubs = (m: ManagerRow) =>
  (m.club_memberships ?? []).filter(x => x.active && x.club?.name).map(x => x.club!.name)

export default function AdminClubWorkspace({
  adminRole,
  clubs,
  managerRows,
  events,
  pending,
  onRefresh,
  onSyncEvents,
  onApproveEvent,
  onRejectEvent,
  onOpenEvent,
  onNotice,
}: Props) {
  const [clubName, setClubName] = useState('')
  const [studentSearch, setStudentSearch] = useState('')
  const [results, setResults] = useState<Profile[]>([])
  const [selectedClub, setSelectedClub] = useState('')
  const [managerSearch, setManagerSearch] = useState('')
  const [queueFilter, setQueueFilter] = useState<'pending' | 'all'>('pending')
  const [searched, setSearched] = useState(false)
  const [creating, setCreating] = useState(false)
  const [searching, setSearching] = useState(false)
  const [busyId, setBusyId] = useState('')

  const rootRef = useRef<HTMLDivElement>(null)
  const { reducedMotion } = useSmoothScroll()

  const q = managerSearch.trim().toLowerCase()
  const filtered = managerRows.filter(m =>
    `${m.first_name} ${m.last_name} ${m.email} ${activeClubs(m).join(' ')}`.toLowerCase().includes(q)
  )

  const activeClubCount = useMemo(() => clubs.filter(c => c.active).length, [clubs])
  const publishedCount = useMemo(() => events.filter(e => e.status === 'published').length, [events])
  const draftAndPendingEvents = useMemo(
    () => events.filter(e => e.status === 'draft' || (e.status === 'published' && (pending[e.id] ?? 0) > 0)),
    [events, pending]
  )
  const moderationEvents = useMemo(
    () =>
      queueFilter === 'pending'
        ? draftAndPendingEvents
        : events.filter(e => e.status === 'draft' || e.status === 'published'),
    [events, draftAndPendingEvents, queueFilter]
  )

  const { contextSafe } = useGSAP(
    () => {
      if (!rootRef.current) return
      const sections = rootRef.current.querySelectorAll('[data-admin-stagger]')
      const counters = rootRef.current.querySelectorAll<HTMLElement>('[data-kpi-target]')

      if (reducedMotion) {
        gsap.set(sections, { autoAlpha: 1, y: 0 })
        counters.forEach(el => {
          el.textContent = el.dataset.kpiTarget ?? '0'
        })
        ScrollTrigger.refresh()
        return
      }

      gsap.fromTo(
        sections,
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.045, ease: 'power2.out', clearProps: 'transform,willChange' }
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
    { scope: rootRef, dependencies: [activeClubCount, managerRows.length, draftAndPendingEvents.length, publishedCount, reducedMotion] }
  )

  const handleQueueDecision = contextSafe(async (ev: CampusEvent, action: 'approve' | 'reject') => {
    setBusyId(ev.id)
    const ok = action === 'approve' ? await onApproveEvent(ev) : await onRejectEvent(ev)
    if (!ok) {
      setBusyId('')
      return
    }

    const row = rootRef.current?.querySelector<HTMLElement>(`[data-queue-id="${ev.id}"]`)
    if (reducedMotion || !row) {
      await onSyncEvents()
      setBusyId('')
      ScrollTrigger.refresh()
      return
    }

    gsap.to(row, {
      autoAlpha: 0,
      x: action === 'approve' ? 28 : -28,
      height: 0,
      paddingTop: 0,
      paddingBottom: 0,
      marginTop: 0,
      marginBottom: 0,
      overflow: 'hidden',
      duration: 0.3,
      ease: 'power2.inOut',
      onComplete: () => {
        void (async () => {
          await onSyncEvents()
          setBusyId('')
          ScrollTrigger.refresh()
        })()
      },
    })
  })

  async function createClub(e: React.FormEvent) {
    e.preventDefault()
    const name = clubName.trim()
    if (!supabase || !name) return
    setCreating(true)
    const { error } = await supabase.from('clubs').insert({ name })
    setCreating(false)
    if (error) return onNotice(error.code === '23505' ? 'A club with that name already exists.' : error.message)
    setClubName('')
    onNotice(`Club “${name}” created.`)
    await onRefresh()
  }

  async function searchPeople(e: React.FormEvent) {
    e.preventDefault()
    if (!supabase) return
    // Strip characters that have meaning inside PostgREST filter syntax.
    const tokens = studentSearch
      .trim()
      .split(/\s+/)
      .map(t => t.replace(/[(),%_*\\"']/g, ''))
      .filter(Boolean)
    if (!tokens.length || tokens.join('').length < 2) return onNotice('Type at least two characters of a name or email.')
    setSearching(true)
    let query = supabase.from('profiles').select('id,first_name,last_name,email,role').in('role', ['student', 'manager'])
    for (const t of tokens) query = query.or(`first_name.ilike.%${t}%,last_name.ilike.%${t}%,email.ilike.%${t}%`)
    const { data, error } = await query.order('last_name').limit(20)
    setSearching(false)
    setSearched(true)
    if (error) return onNotice(error.message)
    setResults((data ?? []) as Profile[])
  }

  async function assign(p: Profile) {
    if (!supabase || !selectedClub) return
    setBusyId(p.id)
    const { error } = await supabase.rpc('assign_club_manager', { manager_email: p.email, target_club: selectedClub })
    setBusyId('')
    if (error) return onNotice(error.message)
    onNotice(`${p.first_name} ${p.last_name} now manages ${clubs.find(c => c.id === selectedClub)?.name ?? 'the club'}.`)
    setResults(cur => cur.filter(x => x.id !== p.id))
    await onRefresh()
  }

  async function demote(m: ManagerRow) {
    if (!supabase) return
    if (
      !window.confirm(
        `Remove ${m.first_name} ${m.last_name} as ${
          m.role === 'admin_b' ? 'Administrator B' : 'club manager'
        }? They become a regular student and lose access to every club.`
      )
    )
      return
    setBusyId(m.id)
    const { error } = await supabase.rpc('set_member_role', { target_user: m.id, new_role: 'student' })
    setBusyId('')
    onNotice(error ? error.message : `${m.first_name} ${m.last_name} is now a student.`)
    if (!error) await onRefresh()
  }

  return (
    <div ref={rootRef} className="mx-auto max-w-5xl px-4 pb-20 pt-10 sm:px-6">
      <div data-admin-stagger className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <RoleBadge role={adminRole} />
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-50 sm:text-5xl">Admin workspace</h1>
          <p className="mt-2 text-[15px] text-slate-400">
            Review the event approval queue, oversee platform KPIs, and manage club roles.
          </p>
        </div>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => {
            void onRefresh()
            void onSyncEvents()
          }}
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {/* KPI Summary Cards */}
      <dl data-admin-stagger className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Active clubs', value: activeClubCount, icon: Building2, tone: 'text-amber-300' },
          { label: 'Staff & admins', value: managerRows.length, icon: Users, tone: 'text-violet-300' },
          { label: 'Approval queue', value: draftAndPendingEvents.length, icon: Clock, tone: 'text-amber-300' },
          { label: 'Published events', value: publishedCount, icon: Layers, tone: 'text-emerald-300' },
        ].map(kpi => {
          const Icon = kpi.icon
          return (
            <div key={kpi.label} className="slate-card p-4 sm:p-5">
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <Icon size={14} className={kpi.tone} />
                {kpi.label}
              </dt>
              <dd data-kpi-target={kpi.value} className="mt-2 font-display text-3xl font-extrabold tabular-nums text-slate-50 sm:text-4xl">
                {kpi.value}
              </dd>
            </div>
          )
        })}
      </dl>

      {/* Event Approval Queue */}
      <section data-admin-stagger className="slate-card mt-6 overflow-hidden" aria-label="Event approval queue">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck size={18} className="text-amber-300" />
            <div>
              <h2 className="text-lg font-bold text-slate-50">Approval queue</h2>
              <p className="text-xs text-slate-400">Approve draft submissions to publish, or reject &amp; cancel.</p>
            </div>
          </div>
          <div className="flex gap-1.5 rounded-lg border border-white/10 bg-[#0D1322] p-1">
            <button
              type="button"
              onClick={() => setQueueFilter('pending')}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                queueFilter === 'pending' ? 'bg-amber-400 text-[#090D16]' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Needs action ({draftAndPendingEvents.length})
            </button>
            <button
              type="button"
              onClick={() => setQueueFilter('all')}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                queueFilter === 'all' ? 'bg-violet-400 text-[#090D16]' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              All active ({events.filter(e => e.status === 'draft' || e.status === 'published').length})
            </button>
          </div>
        </div>

        {moderationEvents.length ? (
          <ul className="divide-y divide-white/10">
            {moderationEvents.map(ev => (
              <li
                key={ev.id}
                data-queue-id={ev.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-white/[0.02]"
              >
                <button type="button" onClick={() => onOpenEvent(ev)} className="min-w-0 flex-1 basis-56 text-left">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-display text-base font-bold text-slate-100 hover:text-amber-200">
                      {ev.title}
                    </span>
                    <span
                      className={`chip ${
                        ev.status === 'draft'
                          ? 'border-amber-400/30 bg-amber-500/10 text-amber-300'
                          : 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                      }`}
                    >
                      {ev.status === 'draft' ? 'Pending approval' : 'Published'}
                    </span>
                    {(pending[ev.id] ?? 0) > 0 && (
                      <span className="chip border-violet-400/30 bg-violet-500/10 text-violet-300">
                        {pending[ev.id]} attendance pending
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {ev.club_name || 'University'} · {formatShortDate(ev.starts_at)} at {formatTime(ev.starts_at)} ·{' '}
                    {ev.location || 'Campus'}
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-2">
                  {ev.status === 'draft' && (
                    <button
                      type="button"
                      disabled={busyId === ev.id}
                      onClick={() => void handleQueueDecision(ev, 'approve')}
                      className="btn btn-emerald btn-sm"
                    >
                      <Check size={14} /> Approve
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === ev.id}
                    onClick={() => void handleQueueDecision(ev, 'reject')}
                    className="btn btn-danger btn-sm"
                  >
                    <X size={14} /> {ev.status === 'draft' ? 'Reject' : 'Cancel'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-slate-400">
            {queueFilter === 'pending' ? 'Approval queue is clear — no pending events right now.' : 'No active events found.'}
          </p>
        )}
      </section>

      {/* Club creation + Clubs list */}
      <div data-admin-stagger className="mt-6 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <form onSubmit={createClub} className="slate-card p-5">
          <h2 className="text-lg font-bold text-slate-50">New club</h2>
          <label className="label mt-3">
            Club name
            <input
              className="field"
              required
              maxLength={100}
              value={clubName}
              onChange={e => setClubName(e.target.value)}
              placeholder="Robotics Club"
            />
          </label>
          <button className="btn btn-signal btn-sm mt-3" disabled={creating}>
            <Plus size={15} />
            {creating ? 'Creating…' : 'Create club'}
          </button>
        </form>

        <section className="slate-card p-5" aria-label="Clubs">
          <h2 className="flex items-baseline justify-between text-lg font-bold text-slate-50">
            Clubs <span className="text-sm font-semibold text-slate-400">{clubs.length}</span>
          </h2>
          {clubs.length ? (
            <ul className="mt-2 max-h-48 divide-y divide-white/10 overflow-auto" data-lenis-prevent>
              {clubs.map(c => (
                <li key={c.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="font-medium text-slate-100">{c.name}</span>
                  <span
                    className={`chip ${
                      c.active
                        ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-white/10 bg-white/5 text-slate-400'
                    }`}
                  >
                    {c.active ? 'Active' : 'Inactive'}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-400">No clubs yet. Create the first one.</p>
          )}
        </section>
      </div>

      {/* Assign a manager */}
      <section data-admin-stagger className="slate-card mt-6 p-5" aria-label="Assign a manager">
        <h2 className="text-lg font-bold text-slate-50">Assign a manager</h2>
        <form onSubmit={searchPeople} className="mt-3 grid items-end gap-3 md:grid-cols-[1.3fr_1fr_auto]">
          <label className="label">
            Student name or email
            <input
              className="field"
              type="search"
              value={studentSearch}
              onChange={e => {
                setStudentSearch(e.target.value)
                setSearched(false)
                setResults([])
              }}
              placeholder="Ayşe Yılmaz"
            />
          </label>
          <label className="label">
            Club
            <select className="field" value={selectedClub} onChange={e => setSelectedClub(e.target.value)}>
              <option value="">Choose a club</option>
              {clubs
                .filter(c => c.active)
                .map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
          <button className="btn btn-primary" disabled={searching}>
            <Search size={16} />
            {searching ? 'Searching…' : 'Search'}
          </button>
        </form>
        {searched &&
          (results.length ? (
            <ul className="mt-4 divide-y divide-white/10 rounded-xl border border-white/10 bg-[#0D1322]">
              {results.map(p => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-100">
                      {p.first_name} {p.last_name} <span className="font-normal text-slate-400">· {roleLabel(p.role)}</span>
                    </div>
                    <div className="truncate text-xs text-slate-400">{p.email}</div>
                  </div>
                  <button
                    className="btn btn-ghost btn-sm shrink-0"
                    disabled={!selectedClub || busyId === p.id}
                    title={selectedClub ? undefined : 'Choose a club first'}
                    onClick={() => assign(p)}
                  >
                    {busyId === p.id ? 'Assigning…' : 'Make manager'}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate-400">No students or managers match that search. They need to register first.</p>
          ))}
      </section>

      {/* Role-management directory */}
      <section data-admin-stagger className="slate-card mt-6 overflow-hidden" aria-label="Current managers">
        <div className="flex items-center gap-2.5 border-b border-white/10 px-5 py-3.5">
          <Search size={16} className="text-slate-400" aria-hidden="true" />
          <input
            className="w-full bg-transparent text-[15px] text-slate-100 outline-none placeholder:text-slate-500"
            aria-label="Filter managers"
            value={managerSearch}
            onChange={e => setManagerSearch(e.target.value)}
            placeholder="Filter role directory by name, email or club"
          />
        </div>
        {filtered.length ? (
          <ul className="divide-y divide-white/10">
            {filtered.map(m => {
              const isAdm = m.role === 'admin_a' || m.role === 'admin_b'
              const clubsText = isAdm ? 'All clubs' : activeClubs(m).join(', ') || 'No club assigned'
              const canDemote = m.role === 'manager' || (adminRole === 'admin_a' && m.role === 'admin_b')
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border font-display text-sm font-bold ${avatarAccentClasses(
                      m.role
                    )}`}
                    aria-hidden="true"
                  >
                    {initials(m.first_name, m.last_name)}
                  </span>
                  <div className="min-w-0 flex-1 basis-48">
                    <div className="truncate text-sm font-semibold text-slate-100">
                      {m.first_name} {m.last_name}
                    </div>
                    <div className="truncate text-xs text-slate-400">{m.email}</div>
                  </div>
                  <div className="min-w-0 basis-52 text-sm">
                    <div className="truncate font-medium text-slate-200">{clubsText}</div>
                    <div className="mt-1">
                      <RoleBadge role={m.role} compact />
                    </div>
                  </div>
                  {canDemote && (
                    <button className="btn btn-danger btn-sm" disabled={busyId === m.id} onClick={() => demote(m)}>
                      Remove role
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-slate-400">
            {managerRows.length ? 'No one matches that filter.' : 'No managers yet.'}
          </p>
        )}
      </section>
    </div>
  )
}
