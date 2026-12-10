import { useCallback, useEffect, useMemo, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import { demoEvents } from './lib/demo'
import { attendanceState, dateKey, isAdminRole } from './lib/utils'
import { ScrollTrigger } from './lib/motion'
import type { AttendanceStatus, CampusEvent, Club, ManagerRow, MembershipClub, Profile, Submission, View } from './types'
import { useSmoothScroll } from './components/SmoothScrollProvider'
import Header from './components/Header'
import EventDiscovery from './components/EventDiscovery'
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

  const { scrollToTop } = useSmoothScroll()
  const isAdmin = isAdminRole(profile?.role)
  const canManage = profile?.role === 'manager' || isAdmin
  const clearNotice = useCallback(() => setNotice(''), [])

  /* ---------- navigation ---------- */
  useEffect(() => {
    const onHash = () => setView(viewFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const navigate = (v: View) => {
    window.location.hash = `/${v}`
    setView(v)
    scrollToTop(true)
  }

  // Never show a page the signed-in role can't use.
  const effectiveView: View = view === 'admin' && !isAdmin ? 'events' : view === 'dashboard' && !profile ? 'events' : view

  // Refresh ScrollTrigger whenever role-view or dynamic data changes.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      ScrollTrigger.refresh()
    })
    return () => cancelAnimationFrame(id)
  }, [effectiveView, profile?.role, events.length, clubs.length, managerRows.length])

  /* ---------- data loading ---------- */
  const loadProfile = useCallback(async (id: string) => {
    if (!supabase) return
    const { data, error } = await supabase.from('profiles').select('id,first_name,last_name,email,role').eq('id', id).maybeSingle()
    if (error) {
      setNotice(error.message)
      return
    }
    if (!data) {
      setNotice('Your account has no profile yet. Sign out and back in, or ask an administrator.')
      return
    }
    const p = data as Profile
    setProfile(p)
    if (isAdminRole(p.role)) {
      const { data: all, error: e } = await supabase.from('clubs').select('id,name').eq('active', true).order('name')
      if (e) setNotice(e.message)
      else setMemberships(all ?? [])
    } else {
      const { data: ms, error: e } = await supabase
        .from('club_memberships')
        .select('club:clubs(id,name)')
        .eq('user_id', id)
        .eq('active', true)
      if (e) setNotice(e.message)
      else setMemberships((ms ?? []).map((x: any) => x.club).filter(Boolean))
    }
  }, [])

  const loadEvents = useCallback(async () => {
    if (!supabase) return
    const statuses = canManage ? ['draft', 'published', 'completed', 'cancelled'] : ['published', 'completed', 'cancelled']
    const { data, error } = await supabase.from('events').select('*,club:clubs(name)').in('status', statuses).order('starts_at')
    if (error) setNotice(`Couldn’t load events: ${error.message}`)
    else setEvents((data ?? []).map((e: any) => ({ ...e, club_name: e.club?.name || 'University' })) as CampusEvent[])
    setEventsLoaded(true)
  }, [canManage])

  const loadMine = useCallback(async (userId: string) => {
    if (!supabase) return
    const { data, error } = await supabase.from('attendance_submissions').select('event_id,status').eq('user_id', userId)
    if (error) {
      setNotice(error.message)
      return
    }
    setMine(new Map((data ?? []).map((r: any) => [r.event_id as string, r.status as AttendanceStatus])))
  }, [])

  const loadManagers = useCallback(async () => {
    if (!supabase) return
    const [people, clubList] = await Promise.all([
      supabase
        .from('profiles')
        .select('id,first_name,last_name,email,role,club_memberships(active,club:clubs(name))')
        .in('role', ['manager', 'admin_a', 'admin_b'])
        .order('last_name'),
      supabase.from('clubs').select('id,name,active').order('name'),
    ])
    if (people.error || clubList.error) {
      setNotice(people.error?.message || clubList.error?.message || 'Couldn’t load clubs and managers.')
      return
    }
    setManagerRows((people.data ?? []) as unknown as ManagerRow[])
    setClubs((clubList.data ?? []) as Club[])
    // Keep the "create event" club list fresh for admins right after they add a club.
    setMemberships(((clubList.data ?? []) as Club[]).filter(c => c.active).map(({ id, name }) => ({ id, name })))
  }, [])

  useEffect(() => {
    if (!supabase) return
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Defer: calling Supabase inside this callback can deadlock the auth client.
      setTimeout(() => {
        if (session) {
          void loadProfile(session.user.id)
          if (event === 'PASSWORD_RECOVERY') setAuthMode('reset')
        } else {
          setProfile(null)
          setMemberships([])
          setMine(new Map())
          setPending({})
          setSelectedId(null)
          setClubs([])
          setManagerRows([])
        }
      }, 0)
    })
    return () => subscription.unsubscribe()
  }, [loadProfile])

  useEffect(() => {
    void loadEvents()
  }, [loadEvents])
  useEffect(() => {
    if (profile) void loadMine(profile.id)
  }, [profile, loadMine])
  useEffect(() => {
    if (isAdmin) void loadManagers()
  }, [isAdmin, loadManagers])

  // Count pending submissions for the events this person reviews.
  const canReview = useCallback(
    (e: CampusEvent) => isAdmin || Boolean(e.club_id && memberships.some(m => m.id === e.club_id)),
    [isAdmin, memberships]
  )
  useEffect(() => {
    if (!supabase || !canManage) {
      setPending({})
      return
    }
    let cancelled = false
    supabase
      .from('attendance_submissions')
      .select('event_id')
      .eq('status', 'pending')
      .then(({ data }) => {
        if (cancelled || !data) return
        const reviewable = new Set(events.filter(canReview).map(e => e.id))
        const counts: Record<string, number> = {}
        for (const r of data as Array<{ event_id: string }>) {
          if (reviewable.has(r.event_id)) counts[r.event_id] = (counts[r.event_id] ?? 0) + 1
        }
        setPending(counts)
      })
    return () => {
      cancelled = true
    }
  }, [canManage, events, canReview, submissions])

  async function loadSubmissions(eventId: string) {
    if (!supabase) return
    const { data, error } = await supabase
      .from('attendance_submissions')
      .select('id,event_id,user_id,status,submitted_at,profile:profiles!user_id(first_name,last_name,email)')
      .eq('event_id', eventId)
      .order('submitted_at')
    if (error) setNotice(error.message)
    else setSubmissions((data ?? []) as unknown as Submission[])
  }

  /* ---------- actions ---------- */
  function openEvent(e: CampusEvent) {
    setSelectedId(e.id)
    setSubmissions([])
    if (canReview(e)) void loadSubmissions(e.id)
  }

  async function signOut() {
    if (supabase) await supabase.auth.signOut()
    setNotice('Signed out.')
    navigate('events')
  }

  async function attend(event: CampusEvent) {
    if (!profile) {
      setSelectedId(null)
      setAuthMode('signin')
      return
    }
    if (!supabase) {
      setNotice('Connect Supabase to submit attendance.')
      return
    }
    if (attendanceState(event, mine.get(event.id)) !== 'open') {
      setNotice('Attendance isn’t open for this event right now.')
      return
    }
    setAttending(true)
    const { error } = await supabase.from('attendance_submissions').insert({ event_id: event.id, user_id: profile.id, status: 'pending' })
    setAttending(false)
    if (error) {
      if (error.code === '23505') {
        setMine(m => new Map(m).set(event.id, 'pending'))
        setNotice('You’ve already submitted attendance for this event.')
      } else setNotice(error.message)
      return
    }
    setMine(m => new Map(m).set(event.id, 'pending'))
    setNotice('Attendance submitted. The organiser will review it.')
  }

  async function reviewSubmission(id: string, status: 'approved' | 'rejected') {
    if (!supabase || !profile) return
    const { data, error } = await supabase
      .from('attendance_submissions')
      .update({ status, reviewed_by: profile.id, reviewed_at: new Date().toISOString() })
      .eq('id', id)
      .select('id')
    if (error) return setNotice(error.message)
    if (!data?.length) return setNotice('That submission couldn’t be updated. It may already be reviewed, or you don’t manage this club.')
    setSubmissions(list => list.map(s => (s.id === id ? { ...s, status } : s)))
  }

  async function createEvent(n: NewEvent): Promise<string | null> {
    if (!supabase || !profile) return 'Connect Supabase and sign in to publish events.'
    const { error } = await supabase.from('events').insert({ ...n, status: 'published', created_by: profile.id })
    if (error) return error.message
    setShowCreate(false)
    setNotice('Event published.')
    await loadEvents()
    return null
  }

  async function approveEventFromQueue(e: CampusEvent): Promise<boolean> {
    if (!supabase) return false
    const { data, error } = await supabase
      .from('events')
      .update({ status: 'published', updated_at: new Date().toISOString() })
      .eq('id', e.id)
      .select('id')
    if (error) {
      setNotice(error.message)
      return false
    }
    if (!data?.length) {
      setNotice('You don’t have permission to approve this event.')
      return false
    }
    setNotice(`“${e.title}” published.`)
    return true
  }

  async function rejectEventFromQueue(e: CampusEvent): Promise<boolean> {
    if (!supabase) return false
    const { data, error } = await supabase
      .from('events')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', e.id)
      .select('id')
    if (error) {
      setNotice(error.message)
      return false
    }
    if (!data?.length) {
      setNotice('You don’t have permission to update this event.')
      return false
    }
    setNotice(`“${e.title}” cancelled.`)
    return true
  }

  async function cancelEvent(e: CampusEvent) {
    if (!supabase || !window.confirm(`Cancel “${e.title}”? Students will see it as cancelled and can no longer submit attendance.`)) return
    const { data, error } = await supabase
      .from('events')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', e.id)
      .select('id')
    if (error) return setNotice(error.message)
    if (!data?.length) return setNotice('You don’t have permission to cancel this event.')
    setNotice('Event cancelled.')
    await loadEvents()
  }

  async function deleteEvent(e: CampusEvent) {
    if (!supabase || !window.confirm(`Delete “${e.title}” permanently? This can’t be undone.`)) return
    const { data, error } = await supabase.from('events').delete().eq('id', e.id).select('id')
    if (error)
      return setNotice(
        error.code === '23503'
          ? 'This event already has attendance submissions, so it can’t be deleted. Cancel it instead.'
          : error.message
      )
    if (!data?.length)
      return setNotice('Events can only be deleted more than 6 hours before they start (administrators can always delete). Cancel it instead.')
    setSelectedId(null)
    setNotice('Event deleted.')
    await loadEvents()
  }

  /* ---------- derived ---------- */
  const publicEvents = useMemo(() => events.filter(e => e.status !== 'draft'), [events])
  const clubNames = useMemo(
    () => [...new Set(publicEvents.map(e => e.club_name).filter(Boolean) as string[])].sort(),
    [publicEvents]
  )
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return publicEvents.filter(
      e =>
        (!clubFilter || e.club_name === clubFilter) &&
        (!q || `${e.title} ${e.description} ${e.location} ${e.club_name}`.toLowerCase().includes(q))
    )
  }, [publicEvents, query, clubFilter])
  const dayEvents = visible.filter(e => dateKey(e.starts_at) === dateKey(selectedDate)).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const nextUp = useMemo(() => {
    const from = new Date(selectedDate)
    from.setHours(23, 59, 59, 999)
    return visible.filter(e => new Date(e.starts_at) > from && e.status !== 'cancelled').slice(0, 3)
  }, [visible, selectedDate])
  const selectedEvent = events.find(e => e.id === selectedId) ?? null

  return (
    <div className="flex min-h-screen flex-col bg-[#090D16] text-slate-200">
      <Header
        profile={profile}
        view={effectiveView}
        isAdmin={isAdmin}
        onNavigate={navigate}
        onSignIn={() => setAuthMode('signin')}
        onSignOut={signOut}
      />

      {!isSupabaseConfigured && (
        <div className="border-b border-cyan-400/20 bg-cyan-500/10">
          <p className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-xs text-cyan-100 sm:px-6 sm:text-sm">
            <Sparkles size={15} className="shrink-0 text-cyan-300" />
            <span>
              <strong className="font-semibold text-white">Preview mode.</strong> Sample events are displayed. Add Supabase keys to{' '}
              <code className="rounded bg-white/10 px-1.5 py-0.5 text-cyan-200">.env.local</code> to enable accounts, publishing, and attendance.
            </span>
          </p>
        </div>
      )}

      <main id="top" className="flex-1">
        {effectiveView === 'events' && (
          <EventDiscovery
            profile={profile}
            events={publicEvents}
            visible={visible}
            dayEvents={dayEvents}
            nextUp={nextUp}
            clubNames={clubNames}
            eventsLoaded={eventsLoaded}
            month={month}
            selectedDate={selectedDate}
            query={query}
            clubFilter={clubFilter}
            mine={mine}
            onMonth={setMonth}
            onSelectDate={setSelectedDate}
            onQuery={setQuery}
            onClubFilter={setClubFilter}
            onOpenEvent={openEvent}
            onSignIn={() => setAuthMode('signin')}
          />
        )}

        {effectiveView === 'dashboard' && profile && (
          <Dashboard
            profile={profile}
            events={events}
            mine={mine}
            memberships={memberships}
            pending={pending}
            canManage={canManage}
            onOpen={openEvent}
            onCreate={() => setShowCreate(true)}
          />
        )}

        {effectiveView === 'admin' && profile && isAdmin && (
          <AdminClubWorkspace
            adminRole={profile.role}
            clubs={clubs}
            managerRows={managerRows}
            events={events}
            pending={pending}
            onRefresh={loadManagers}
            onSyncEvents={loadEvents}
            onApproveEvent={approveEventFromQueue}
            onRejectEvent={rejectEventFromQueue}
            onOpenEvent={openEvent}
            onNotice={setNotice}
          />
        )}
      </main>

      <footer className="border-t border-white/10 bg-[#070A12] text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm sm:px-6">
          <Logo onDark />
          <span>One campus, every event.</span>
          <span>© {new Date().getFullYear()} CampusFlow</span>
        </div>
      </footer>

      {authMode && <AuthModal mode={authMode} onMode={setAuthMode} onClose={() => setAuthMode(null)} onNotice={setNotice} />}
      {showCreate && <CreateEventModal clubs={memberships} onClose={() => setShowCreate(false)} onCreate={createEvent} />}
      {selectedEvent && (
        <EventModal
          event={selectedEvent}
          mine={mine.get(selectedEvent.id)}
          signedIn={Boolean(profile)}
          canReview={Boolean(profile) && canReview(selectedEvent)}
          submissions={submissions}
          busy={attending}
          variant={effectiveView === 'dashboard' || effectiveView === 'admin' ? 'drawer' : 'dialog'}
          onClose={() => setSelectedId(null)}
          onAttend={attend}
          onReview={reviewSubmission}
          onCancelEvent={cancelEvent}
          onDeleteEvent={deleteEvent}
        />
      )}
      <Toast message={notice} onClose={clearNotice} />
    </div>
  )
}
