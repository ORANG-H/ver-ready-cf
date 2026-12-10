import { LogIn, LogOut } from 'lucide-react'
import Logo from './Logo'
import { RoleBadge, avatarAccentClasses } from './RoleBadge'
import type { Profile, View } from '../types'
import { initials } from '../lib/utils'

type Props = {
  profile: Profile | null
  view: View
  isAdmin: boolean
  onNavigate: (v: View) => void
  onSignIn: () => void
  onSignOut: () => void
}

export default function Header({ profile, view, isAdmin, onNavigate, onSignIn, onSignOut }: Props) {
  const tabs: Array<{ id: View; label: string }> = [{ id: 'events', label: 'Events' }]
  if (profile) tabs.push({ id: 'dashboard', label: profile.role === 'student' ? 'My attendance' : 'Dashboard' })
  if (isAdmin) tabs.push({ id: 'admin', label: 'Admin workspace' })

  const activeIndicator =
    profile?.role === 'admin_a'
      ? 'bg-amber-400'
      : profile?.role === 'admin_b'
        ? 'bg-violet-400'
        : profile?.role === 'manager'
          ? 'bg-emerald-400'
          : 'bg-cyan-400'

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#090D16]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3 sm:px-6">
        <a href="#/events" onClick={() => onNavigate('events')} aria-label="CampusFlow home">
          <Logo onDark />
        </a>
        <nav aria-label="Main" className="order-3 -mb-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:mb-0 sm:w-auto">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => onNavigate(t.id)}
              aria-current={view === t.id ? 'page' : undefined}
              className={`relative whitespace-nowrap px-3 py-2 text-sm font-semibold transition-colors ${
                view === t.id ? 'text-white' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {t.label}
              {view === t.id && (
                <span className={`absolute inset-x-3 -bottom-[13px] h-[2px] rounded-full max-sm:bottom-0 ${activeIndicator}`} />
              )}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          {profile ? (
            <>
              <div className="hidden items-center gap-2.5 sm:flex">
                <RoleBadge role={profile.role} compact />
                <div className="text-right leading-tight">
                  <div className="text-sm font-semibold text-slate-100">
                    {profile.first_name} {profile.last_name}
                  </div>
                </div>
              </div>
              <span
                className={`grid h-9 w-9 place-items-center rounded-full border font-display text-sm font-bold ${avatarAccentClasses(profile.role)}`}
                aria-hidden="true"
              >
                {initials(profile.first_name, profile.last_name, profile.email[0]?.toUpperCase())}
              </span>
              <button className="icon-btn" onClick={onSignOut} aria-label="Sign out" title="Sign out">
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={onSignIn}>
              <LogIn size={15} /> Sign in
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
