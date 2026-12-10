import { LogIn, LogOut } from 'lucide-react'
import Logo from './Logo'
import type { Profile, View } from '../types'
import { initials, roleLabel } from '../lib/utils'

type Props = { profile: Profile | null; view: View; isAdmin: boolean; onNavigate: (v: View) => void; onSignIn: () => void; onSignOut: () => void }

export default function Header({ profile, view, isAdmin, onNavigate, onSignIn, onSignOut }: Props) {
  const tabs: Array<{ id: View; label: string }> = [{ id: 'events', label: 'Events' }]
  if (profile) tabs.push({ id: 'dashboard', label: profile.role === 'student' ? 'My attendance' : 'Dashboard' })
  if (isAdmin) tabs.push({ id: 'admin', label: 'Clubs & managers' })

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3 sm:px-6">
        <a href="#/events" onClick={() => onNavigate('events')} aria-label="CampusFlow home"><Logo /></a>
        <nav aria-label="Main" className="order-3 -mb-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:mb-0 sm:w-auto">
          {tabs.map(t => (
            <button key={t.id} onClick={() => onNavigate(t.id)} aria-current={view === t.id ? 'page' : undefined}
              className={`relative whitespace-nowrap px-3 py-2 text-sm font-semibold transition-colors ${view === t.id ? 'text-ink' : 'text-mute hover:text-ink'}`}>
              {t.label}
              {view === t.id && <span className="absolute inset-x-3 -bottom-[13px] h-[3px] rounded-full bg-ink max-sm:bottom-0" />}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2.5">
          {profile ? (
            <>
              <div className="hidden text-right leading-tight sm:block">
                <div className="text-sm font-semibold text-ink">{profile.first_name} {profile.last_name}</div>
                <div className="text-xs text-mute">{roleLabel(profile.role)}</div>
              </div>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-signal font-display text-sm font-bold text-ink" aria-hidden="true">{initials(profile.first_name, profile.last_name, profile.email[0]?.toUpperCase())}</span>
              <button className="icon-btn" onClick={onSignOut} aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>
            </>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={onSignIn}><LogIn size={15} /> Sign in</button>
          )}
        </div>
      </div>
    </header>
  )
}
