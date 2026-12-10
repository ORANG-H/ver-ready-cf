import { useState } from 'react'
import { supabase } from '../lib/supabase'
import Modal from './Modal'
import { LogoMark } from './Logo'

export type AuthMode = 'signin' | 'signup' | 'forgot' | 'reset'
type Props = { mode: AuthMode; onMode: (m: AuthMode) => void; onClose: () => void; onNotice: (m: string) => void }

const COPY: Record<AuthMode, { title: string; intro: string; cta: string }> = {
  signin: { title: 'Sign in', intro: 'Confirm your attendance and follow your clubs.', cta: 'Sign in' },
  signup: { title: 'Create your account', intro: 'Use your university email. New accounts start as students.', cta: 'Create account' },
  forgot: { title: 'Reset your password', intro: 'Enter your email and we’ll send you a reset link.', cta: 'Send reset link' },
  reset: { title: 'Choose a new password', intro: 'Pick a password you haven’t used here before.', cta: 'Save new password' },
}

export default function AuthModal({ mode, onMode, onClose, onNotice }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const copy = COPY[mode]

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    if (!supabase) {
      setError('Connect Supabase to use accounts. See the README.')
      return
    }
    const fd = new FormData(e.currentTarget)
    const email = String(fd.get('email') ?? '').trim().toLowerCase()
    const password = String(fd.get('password') ?? '')
    setBusy(true)
    try {
      if (mode === 'signup') {
        if (password !== String(fd.get('repeat') ?? '')) {
          setError('The two passwords don’t match.')
          return
        }
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              first_name: String(fd.get('first_name') ?? '').trim(),
              last_name: String(fd.get('last_name') ?? '').trim(),
            },
          },
        })
        if (err) {
          setError(err.message)
          return
        }
        // Supabase returns an empty identities list (not an error) when the email is already registered.
        if (data.user && data.user.identities?.length === 0) {
          setError('An account with this email already exists. Sign in instead.')
          return
        }
        onNotice(data.session ? 'Account created. You’re signed in.' : 'Account created. Check your email to confirm it, then sign in.')
        onClose()
      } else if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password })
        if (err) {
          setError(err.message)
          return
        }
        onNotice('Signed in.')
        onClose()
      } else if (mode === 'forgot') {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
        if (err) {
          setError(err.message)
          return
        }
        onNotice('If that email has an account, a reset link is on its way.')
        onClose()
      } else {
        if (password !== String(fd.get('repeat') ?? '')) {
          setError('The two passwords don’t match.')
          return
        }
        const { error: err } = await supabase.auth.updateUser({ password })
        if (err) {
          setError(err.message)
          return
        }
        onNotice('Password updated.')
        onClose()
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={copy.title} onClose={onClose} width="max-w-md">
      <div className="p-6 sm:p-8">
        <LogoMark size={36} />
        <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-white">{copy.title}</h2>
        <p className="mb-6 mt-1.5 text-[15px] text-slate-400">{copy.intro}</p>
        <form onSubmit={submit} className="grid gap-4" noValidate={false}>
          {mode === 'signup' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="label">
                First name
                <input className="field" name="first_name" required autoComplete="given-name" />
              </label>
              <label className="label">
                Last name
                <input className="field" name="last_name" required autoComplete="family-name" />
              </label>
            </div>
          )}
          {mode !== 'reset' && (
            <label className="label">
              Email
              <input className="field" name="email" type="email" required autoComplete="email" placeholder="you@university.edu" />
            </label>
          )}
          {mode !== 'forgot' && (
            <label className="label">
              {mode === 'reset' ? 'New password' : 'Password'}
              <input
                className="field"
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                placeholder="At least 8 characters"
              />
            </label>
          )}
          {(mode === 'signup' || mode === 'reset') && (
            <label className="label">
              Repeat password
              <input className="field" name="repeat" type="password" required minLength={8} autoComplete="new-password" />
            </label>
          )}
          {error && (
            <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-300">
              {error}
            </p>
          )}
          <button className="btn btn-primary mt-1 w-full" disabled={busy}>
            {busy ? 'Please wait…' : copy.cta}
          </button>
        </form>
        <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
          {mode === 'signin' && (
            <>
              <button
                className="font-semibold text-cyan-300 underline decoration-cyan-400/50 decoration-2 underline-offset-4 hover:text-cyan-200"
                onClick={() => onMode('signup')}
              >
                Create an account
              </button>
              <button className="text-slate-400 hover:text-slate-200" onClick={() => onMode('forgot')}>
                Forgot password?
              </button>
            </>
          )}
          {(mode === 'signup' || mode === 'forgot') && (
            <button
              className="font-semibold text-cyan-300 underline decoration-cyan-400/50 decoration-2 underline-offset-4 hover:text-cyan-200"
              onClick={() => onMode('signin')}
            >
              Back to sign in
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
