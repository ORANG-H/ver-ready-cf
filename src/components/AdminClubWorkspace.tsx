import { useState } from 'react'
import { Plus, Search, RefreshCw } from 'lucide-react'
import { supabase } from '../lib/supabase'
import type { Club, ManagerRow, Profile, Role } from '../types'
import { initials, roleLabel } from '../lib/utils'

type Props = {
  adminRole: Role
  clubs: Club[]
  managerRows: ManagerRow[]
  onRefresh: () => Promise<void>
  onNotice: (message: string) => void
}

const activeClubs = (m: ManagerRow) => (m.club_memberships ?? []).filter(x => x.active && x.club?.name).map(x => x.club!.name)

export default function AdminClubWorkspace({ adminRole, clubs, managerRows, onRefresh, onNotice }: Props) {
  const [clubName, setClubName] = useState('')
  const [studentSearch, setStudentSearch] = useState('')
  const [results, setResults] = useState<Profile[]>([])
  const [selectedClub, setSelectedClub] = useState('')
  const [managerSearch, setManagerSearch] = useState('')
  const [searched, setSearched] = useState(false)
  const [creating, setCreating] = useState(false)
  const [searching, setSearching] = useState(false)
  const [busyId, setBusyId] = useState('')

  const q = managerSearch.trim().toLowerCase()
  const filtered = managerRows.filter(m => `${m.first_name} ${m.last_name} ${m.email} ${activeClubs(m).join(' ')}`.toLowerCase().includes(q))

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
    const tokens = studentSearch.trim().split(/\s+/).map(t => t.replace(/[(),%_*\\"']/g, '')).filter(Boolean)
    if (!tokens.length || tokens.join('').length < 2) return onNotice('Type at least two characters of a name or email.')
    setSearching(true)
    // Each .or() is ANDed, so "ayse yilmaz" matches first_name=ayse AND last_name=yilmaz in any order.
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
    if (!window.confirm(`Remove ${m.first_name} ${m.last_name} as ${m.role === 'admin_b' ? 'Administrator B' : 'club manager'}? They become a regular student and lose access to every club.`)) return
    setBusyId(m.id)
    const { error } = await supabase.rpc('set_member_role', { target_user: m.id, new_role: 'student' })
    setBusyId('')
    onNotice(error ? error.message : `${m.first_name} ${m.last_name} is now a student.`)
    if (!error) await onRefresh()
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Clubs & managers</h1>
          <p className="mt-2 text-[15px] text-mute">Create clubs, then give a registered student the keys.</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => void onRefresh()}><RefreshCw size={15} /> Refresh</button>
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <form onSubmit={createClub} className="rounded-xl border border-line bg-surface p-5">
          <h2 className="text-lg font-bold">New club</h2>
          <label className="label mt-3">Club name<input className="field" required maxLength={100} value={clubName} onChange={e => setClubName(e.target.value)} placeholder="Robotics Club" /></label>
          <button className="btn btn-primary btn-sm mt-3" disabled={creating}><Plus size={15} />{creating ? 'Creating…' : 'Create club'}</button>
        </form>
        <section className="rounded-xl border border-line bg-surface p-5" aria-label="Clubs">
          <h2 className="flex items-baseline justify-between text-lg font-bold">Clubs <span className="text-sm font-semibold text-mute">{clubs.length}</span></h2>
          {clubs.length ? (
            <ul className="mt-2 max-h-48 divide-y divide-line overflow-auto">
              {clubs.map(c => <li key={c.id} className="flex items-center justify-between py-2 text-[15px]"><span className="font-medium text-ink">{c.name}</span><span className={`chip ${c.active ? 'bg-ok/10 text-ok' : 'bg-ink/5 text-mute'}`}>{c.active ? 'Active' : 'Inactive'}</span></li>)}
            </ul>
          ) : <p className="mt-3 text-[15px] text-mute">No clubs yet. Create the first one.</p>}
        </section>
      </div>

      <section className="mt-4 rounded-xl border border-line bg-surface p-5" aria-label="Assign a manager">
        <h2 className="text-lg font-bold">Assign a manager</h2>
        <form onSubmit={searchPeople} className="mt-3 grid items-end gap-3 md:grid-cols-[1.3fr_1fr_auto]">
          <label className="label">Student name or email<input className="field" type="search" value={studentSearch} onChange={e => { setStudentSearch(e.target.value); setSearched(false); setResults([]) }} placeholder="Ayşe Yılmaz" /></label>
          <label className="label">Club
            <select className="field" value={selectedClub} onChange={e => setSelectedClub(e.target.value)}>
              <option value="">Choose a club</option>
              {clubs.filter(c => c.active).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <button className="btn btn-primary" disabled={searching}><Search size={16} />{searching ? 'Searching…' : 'Search'}</button>
        </form>
        {searched && (
          results.length ? (
            <ul className="mt-4 divide-y divide-line rounded-lg border border-line bg-white">
              {results.map(p => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0"><div className="truncate text-sm font-semibold text-ink">{p.first_name} {p.last_name} <span className="font-normal text-mute">· {roleLabel(p.role)}</span></div><div className="truncate text-xs text-mute">{p.email}</div></div>
                  <button className="btn btn-ghost btn-sm shrink-0" disabled={!selectedClub || busyId === p.id} title={selectedClub ? undefined : 'Choose a club first'} onClick={() => assign(p)}>{busyId === p.id ? 'Assigning…' : 'Make manager'}</button>
                </li>
              ))}
            </ul>
          ) : <p className="mt-4 text-[15px] text-mute">No students or managers match that search. They need to register first.</p>
        )}
      </section>

      <section className="mt-4 overflow-hidden rounded-xl border border-line bg-surface" aria-label="Current managers">
        <div className="flex items-center gap-2.5 border-b border-line px-5 py-3">
          <Search size={17} className="text-mute" aria-hidden="true" />
          <input className="w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-mute/70" aria-label="Filter managers" value={managerSearch} onChange={e => setManagerSearch(e.target.value)} placeholder="Filter by name, email or club" />
        </div>
        {filtered.length ? (
          <ul className="divide-y divide-line">
            {filtered.map(m => {
              const isAdm = m.role === 'admin_a' || m.role === 'admin_b'
              const clubsText = isAdm ? 'All clubs' : activeClubs(m).join(', ') || 'No club assigned'
              const canDemote = m.role === 'manager' || (adminRole === 'admin_a' && m.role === 'admin_b')
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-signal font-display text-sm font-bold text-ink" aria-hidden="true">{initials(m.first_name, m.last_name)}</span>
                  <div className="min-w-0 flex-1 basis-48"><div className="truncate text-sm font-semibold text-ink">{m.first_name} {m.last_name}</div><div className="truncate text-xs text-mute">{m.email}</div></div>
                  <div className="min-w-0 basis-48 text-sm"><div className="truncate font-medium text-ink">{clubsText}</div><div className="text-xs text-mute">{roleLabel(m.role)}</div></div>
                  {canDemote && <button className="btn btn-danger btn-sm" disabled={busyId === m.id} onClick={() => demote(m)}>Remove role</button>}
                </li>
              )
            })}
          </ul>
        ) : <p className="px-5 py-8 text-center text-[15px] text-mute">{managerRows.length ? 'No one matches that filter.' : 'No managers yet.'}</p>}
      </section>
    </div>
  )
}
