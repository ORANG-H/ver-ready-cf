import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, CalendarX2, Search, Sparkles } from 'lucide-react'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import { demoEvents } from './lib/demo'
import { attendanceState, dateKey, formatLongDate, formatShortDate, isAdminRole } from './lib/utils'
import type { AttendanceStatus, CampusEvent, Club, ManagerRow, MembershipClub, Profile, Submission, View } from './types'
import Header from './components/Header'
import CalendarPanel from './components/CalendarPanel'
import EventRow from './components/EventRow'
import EventModal from './components/EventModal'
import CreateEventModal, { type NewEvent } from './components/CreateEventModal'
import AuthModal, { type AuthMode } from './components/AuthModal'
import Dashboard from './components/Dashboard'
import AdminClubWorkspace from './components/AdminClubWorkspace'
import Toast from './components/Toast'
import Logo from './components/Logo'

const viewFromHash = (): View => {
  const h = window.location.hash.replace('#/', '')
  return h === 'dashboard' || h === 'admin' ? h : 'events'
}

export default function App() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [events, setEvents] = useState<CampusEvent[]>(isSupabaseConfigured ? [] : demoEvents)
  const [eventsLoaded, setEventsLoaded] = useState(!isSupabaseConfigured)
  const [clubs, setClubs] = useState<Club[]>([])
  const [memberships, setMemberships] = useState<MembershipClub[]>([])
  const [managerRows, setManagerRows] = useState<ManagerRow[]>([])
  const [mine, setMine] = useState<Map<string, AttendanceStatus>>(new Map())
  const [pending, setPending] = useState<Record<string, number>>({})
  const [submissions, setSubmissions] = useState<Submission[]>([])

  const [view, setView] = useState<View>(viewFromHash)
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const [month, setMonth] = useState(() => new Date())
  const [query, setQuery] = useState('')
  const [clubFilter, setClubFilter] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [authMode, setAuthMode] = useState<AuthMode | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [notice, setNotice] = useState('')
  const [attending, setAttending] = useState(false)

  const isAdmin = isAdminRole(profile?.role)
  const canManage = profile?.role === 'manager' || isAdmin
  const clearNotice = useCallback(() => setNotice(''), [])

  /* ---------- navigation ---------- */
  useEffect(() => {
    const onHash = () => setView(viewFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const navigate = (v: View) => { window.location.hash = `/${v}`; setView(v); window.scrollTo({ top: 0 }) }
  // Never show a page the signed-in role can't use.
  const effectiveView: View = view === 'admin' && !isAdmin ? 'events' : view === 'dashboard' && !profile ? 'events' : view

  /* ---------- data loading ---------- */
  const loadProfile = useCallback(async (id: string) => {
    if (!supabase) return
    const { data, error } = await supabase.from('profiles').select('id,first_name,last_name,email,role').eq('id', id).maybeSingle()
    if (error) { setNotice(error.message); return }
    if (!data) { setNotice('Your account has no profile yet. Sign out and back in, or ask an administrator.'); return }
    const p = data as Profile
    setProfile(p)
    if (isAdminRole(p.role)) {
      const { data: all, error: e } = await supabase.from('clubs').select('id,name').eq('active', true).order('name')
      if (e) setNotice(e.message); else setMemberships(all ?? [])
    } else {
      const { data: ms, error: e } = await supabase.from('club_memberships').select('club:clubs(id,name)').eq('user_id', id).eq('active', true)
      if (e) setNotice(e.message)
      else setMemberships((ms ?? []).map((x: any) => x.club).filter(Boolean))
    }
  }, [])

  const loadEvents = useCallback(async () => {
    if (!supabase) return
    const { data, error } = await supabase.from('events').select('*,club:clubs(name)').in('status', ['published', 'completed', 'cancelled']).order('starts_at')
    if (error) setNotice(`Couldn’t load events: ${error.message}`)
    else setEvents((data ?? []).map((e: any) => ({ ...e, club_name: e.club?.name || 'University' })) as CampusEvent[])
    setEventsLoaded(true)
  }, [])

  const loadMine = useCallback(async (userId: string) => {
    if (!supabase) return
    const { data, error } = await supabase.from('attendance_submissions').select('event_id,status').eq('user_id', userId)
    if (error) { setNotice(error.message); return }
    setMine(new Map((data ?? []).map((r: any) => [r.event_id as string, r.status as AttendanceStatus])))
  }, [])

  const loadManagers = useCallback(async () => {
    if (!supabase) return
    const [people, clubList] = await Promise.all([
      supabase.from('profiles').select('id,first_name,last_name,email,role,club_memberships(active,club:clubs(name))').in('role', ['manager', 'admin_a', 'admin_b']).order('last_name'),
      supabase.from('clubs').select('id,name,active').order('name'),
    ])
    if (people.error || clubList.error) { setNotice(people.error?.message || clubList.error?.message || 'Couldn’t load clubs and managers.'); return }
    setManagerRows((people.data ?? []) as unknown as ManagerRow[])
    setClubs((clubList.data ?? []) as Club[])
    // Keep the "create event" club list fresh for admins right after they add a club.
    setMemberships(((clubList.data ?? []) as Club[]).filter(c => c.active).map(({ id, name }) => ({ id, name })))
  }, [])

  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Defer: calling Supabase inside this callback can deadlock the auth client.
      setTimeout(() => {
        if (session) {
          void loadProfile(session.user.id)
          if (event === 'PASSWORD_RECOVERY') setAuthMode('reset')
        } else { setProfile(null); setMemberships([]); setMine(new Map()); setPending({}); setSelectedId(null); setClubs([]); setManagerRows([]) }
      }, 0)
    })
    return () => subscription.unsubscribe()
  }, [loadProfile])

  useEffect(() => { void loadEvents() }, [loadEvents])
  useEffect(() => { if (profile) void loadMine(profile.id) }, [profile, loadMine])
  useEffect(() => { if (isAdmin) void loadManagers() }, [isAdmin, loadManagers])

  // Count pending submissions for the events this person reviews.
  const canReview = useCallback((e: CampusEvent) => isAdmin || Boolean(e.club_id && memberships.some(m => m.id === e.club_id)), [isAdmin, memberships])
  useEffect(() => {
    if (!supabase || !canManage) { setPending({}); return }
    let cancelled = false
    supabase.from('attendance_submissions').select('event_id').eq('status', 'pending').then(({ data }) => {
      if (cancelled || !data) return
      const reviewable = new Set(events.filter(canReview).map(e => e.id))
      const counts: Record<string, number> = {}
      for (const r of data as Array<{ event_id: string }>) if (reviewable.has(r.event_id)) counts[r.event_id] = (counts[r.event_id] ?? 0) + 1
      setPending(counts)
    })
    return () => { cancelled = true }
  }, [canManage, events, canReview, submissions])

  async function loadSubmissions(eventId: string) {
    if (!supabase) return
    // attendance_submissions has two foreign keys to profiles (user_id, reviewed_by), so the embed must name one.
    const { data, error } = await supabase.from('attendance_submissions').select('id,event_id,user_id,status,submitted_at,profile:profiles!user_id(first_name,last_name,email)').eq('event_id', eventId).order('submitted_at')
    if (error) setNotice(error.message); else setSubmissions((data ?? []) as unknown as Submission[])
  }

  /* ---------- actions ---------- */
  function openEvent(e: CampusEvent) {
    setSelectedId(e.id); setSubmissions([])
    if (canReview(e)) void loadSubmissions(e.id)
  }

  async function signOut() {
    if (supabase) await supabase.auth.signOut()
    setNotice('Signed out.'); navigate('events')
  }

  async function attend(event: CampusEvent) {
    if (!profile) { setSelectedId(null); setAuthMode('signin'); return }
    if (!supabase) { setNotice('Connect Supabase to submit attendance.'); return }
    if (attendanceState(event, mine.get(event.id)) !== 'open') { setNotice('Attendance isn’t open for this event right now.'); return }
    setAttending(true)
    const { error } = await supabase.from('attendance_submissions').insert({ event_id: event.id, user_id: profile.id, status: 'pending' })
    setAttending(false)
    if (error) {
      if (error.code === '23505') { setMine(m => new Map(m).set(event.id, 'pending')); setNotice('You’ve already submitted attendance for this event.') }
      else setNotice(error.message)
      return
    }
    setMine(m => new Map(m).set(event.id, 'pending'))
    setNotice('Attendance submitted. The organiser will review it.')
  }

  async function reviewSubmission(id: string, status: 'approved' | 'rejected') {
    if (!supabase || !profile) return
    const { data, error } = await supabase.from('attendance_submissions').update({ status, reviewed_by: profile.id, reviewed_at: new Date().toISOString() }).eq('id', id).select('id')
    if (error) return setNotice(error.message)
    // RLS filters rows silently, so "no error" can still mean "nothing changed".
    if (!data?.length) return setNotice('That submission couldn’t be updated. It may already be reviewed, or you don’t manage this club.')
    setSubmissions(list => list.map(s => (s.id === id ? { ...s, status } : s)))
  }

  async function createEvent(n: NewEvent): Promise<string | null> {
    if (!supabase || !profile) return 'Connect Supabase and sign in to publish events.'
    const { error } = await supabase.from('events').insert({ ...n, status: 'published', created_by: profile.id })
    if (error) return error.message
    setShowCreate(false); setNotice('Event published.')
    await loadEvents()
    return null
  }

  async function cancelEvent(e: CampusEvent) {
    if (!supabase || !window.confirm(`Cancel “${e.title}”? Students will see it as cancelled and can no longer submit attendance.`)) return
    const { data, error } = await supabase.from('events').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', e.id).select('id')
    if (error) return setNotice(error.message)
    if (!data?.length) return setNotice('You don’t have permission to cancel this event.')
    setNotice('Event cancelled.'); await loadEvents()
  }

  async function deleteEvent(e: CampusEvent) {
    if (!supabase || !window.confirm(`Delete “${e.title}” permanently? This can’t be undone.`)) return
    const { data, error } = await supabase.from('events').delete().eq('id', e.id).select('id')
    if (error) return setNotice(error.code === '23503' ? 'This event already has attendance submissions, so it can’t be deleted. Cancel it instead.' : error.message)
    if (!data?.length) return setNotice('Events can only be deleted more than 6 hours before they start (administrators can always delete). Cancel it instead.')
    setSelectedId(null); setNotice('Event deleted.'); await loadEvents()
  }

  /* ---------- derived ---------- */
  const clubNames = useMemo(() => [...new Set(events.map(e => e.club_name).filter(Boolean) as string[])].sort(), [events])
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return events.filter(e => (!clubFilter || e.club_name === clubFilter) && (!q || `${e.title} ${e.description} ${e.location} ${e.club_name}`.toLowerCase().includes(q)))
  }, [events, query, clubFilter])
  const dayEvents = visible.filter(e => dateKey(e.starts_at) === dateKey(selectedDate)).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const nextUp = useMemo(() => {
    const from = new Date(selectedDate); from.setHours(23, 59, 59, 999)
    return visible.filter(e => new Date(e.starts_at) > from && e.status !== 'cancelled').slice(0, 3)
  }, [visible, selectedDate])
  const selectedEvent = events.find(e => e.id === selectedId) ?? null
  const isToday = dateKey(selectedDate) === dateKey(new Date())

  return (
    <div className="flex min-h-screen flex-col">
      <Header profile={profile} view={effectiveView} isAdmin={isAdmin} onNavigate={navigate} onSignIn={() => setAuthMode('signin')} onSignOut={signOut} />

      {!isSupabaseConfigured && (
        <div className="border-b border-signal/60 bg-signal/40">
          <p className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-sm text-ink sm:px-6"><Sparkles size={15} className="shrink-0" /><span><b>Preview mode.</b> You’re looking at sample events. Add your Supabase keys to <code className="rounded bg-white/60 px-1">.env.local</code> to turn on accounts, publishing and attendance.</span></p>
        </div>
      )}

      <main id="top" className="flex-1">
        {effectiveView === 'events' && (
          <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
            {!profile && (
              <p className="mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-mute">
                Browse freely. You only need an account to confirm you were there.
                <button className="inline-flex items-center gap-1 font-semibold text-ink underline decoration-signal decoration-2 underline-offset-4" onClick={() => setAuthMode('signin')}>Sign in or register <ArrowRight size={14} /></button>
              </p>
            )}
            <div className="grid items-start gap-6 lg:grid-cols-[360px_1fr]">
              <div className="lg:sticky lg:top-24">
                <CalendarPanel month={month} selected={selectedDate} events={visible} onMonth={setMonth} onSelect={d => { setSelectedDate(d); setMonth(d) }} />
              </div>
              <section aria-label="Events on the selected day">
                <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
                  <div>
                    <h1 className="text-5xl font-extrabold leading-none tracking-tight sm:text-6xl">{isToday ? 'Today' : selectedDate.toLocaleDateString('en-GB', { weekday: 'long' })}</h1>
                    <p className="mt-2 text-[15px] text-mute" aria-live="polite">{formatLongDate(selectedDate)} · {dayEvents.length} {dayEvents.length === 1 ? 'event' : 'events'}</p>
                  </div>
                  <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                    <label className="relative min-w-0 flex-1 sm:w-52 sm:flex-none"><span className="sr-only">Search events</span><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
                      <input className="field !py-2 pl-9" type="search" placeholder="Search events" value={query} onChange={e => setQuery(e.target.value)} /></label>
                    <label className="min-w-0 flex-1 sm:w-48 sm:flex-none"><span className="sr-only">Filter by club</span>
                      <select className="field !py-2" value={clubFilter} onChange={e => setClubFilter(e.target.value)}><option value="">All clubs</option>{clubNames.map(n => <option key={n}>{n}</option>)}</select></label>
                  </div>
                </div>

                <div className="mt-6">
                  {!eventsLoaded ? (
                    <p className="rounded-lg border border-dashed border-line px-4 py-10 text-center text-mute">Loading events…</p>
                  ) : dayEvents.length ? (
                    <ul className="grid gap-3">{dayEvents.map(e => <EventRow key={e.id} event={e} mine={mine.get(e.id)} onOpen={openEvent} />)}</ul>
                  ) : (
                    <div className="rounded-xl border border-dashed border-line px-5 py-8">
                      <div className="flex items-center gap-3 text-ink"><CalendarX2 size={22} /><p className="font-display text-xl font-bold">{query || clubFilter ? 'Nothing matches on this day' : 'Nothing scheduled this day'}</p></div>
                      {nextUp.length > 0 ? (
                        <>
                          <p className="mt-3 text-[15px] text-mute">Coming up next:</p>
                          <ul className="mt-2 grid gap-1.5">{nextUp.map(e => (
                            <li key={e.id}><button className="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left hover:bg-ink/5" onClick={() => { const d = new Date(e.starts_at); setSelectedDate(d); setMonth(d) }}>
                              <span className="min-w-0 truncate font-semibold text-ink">{e.title}</span><span className="shrink-0 text-sm text-mute">{formatShortDate(e.starts_at)}</span></button></li>))}</ul>
                        </>
                      ) : <p className="mt-3 text-[15px] text-mute">No later events either. Check back soon{query || clubFilter ? ', or clear your search and club filter' : ''}.</p>}
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}

        {effectiveView === 'dashboard' && profile && (
          <Dashboard profile={profile} events={events} mine={mine} memberships={memberships} pending={pending} canManage={canManage} onOpen={openEvent} onCreate={() => setShowCreate(true)} />
        )}
        {effectiveView === 'admin' && profile && isAdmin && (
          <AdminClubWorkspace adminRole={profile.role} clubs={clubs} managerRows={managerRows} onRefresh={loadManagers} onNotice={setNotice} />
        )}
      </main>

      <footer className="on-dark bg-ink text-white/70">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm sm:px-6">
          <Logo onDark /><span>One campus, every event.</span><span>© {new Date().getFullYear()} CampusFlow</span>
        </div>
      </footer>

      {authMode && <AuthModal mode={authMode} onMode={setAuthMode} onClose={() => setAuthMode(null)} onNotice={setNotice} />}
      {showCreate && <CreateEventModal clubs={memberships} onClose={() => setShowCreate(false)} onCreate={createEvent} />}
      {selectedEvent && (
        <EventModal event={selectedEvent} mine={mine.get(selectedEvent.id)} signedIn={Boolean(profile)} canReview={Boolean(profile) && canReview(selectedEvent)} submissions={submissions} busy={attending}
          onClose={() => setSelectedId(null)} onAttend={attend} onReview={reviewSubmission} onCancelEvent={cancelEvent} onDeleteEvent={deleteEvent} />
      )}
      <Toast message={notice} onClose={clearNotice} />
    </div>
  )
}
