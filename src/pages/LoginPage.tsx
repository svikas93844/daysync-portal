import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, Sparkles, User } from 'lucide-react';
import { FullPageCartoonBackdrop, TomBoardWrapper } from '../components/TomJerryScene';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export function LoginPage() {
  const { applyAuthResponse } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusField, setFocusField] = useState<'none' | 'username' | 'password'>('none');
  const [isHoveringForm, setIsHoveringForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [showDemo, setShowDemo] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.login(username, password);
      applyAuthResponse(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    setError('');
  };

  return (
    <div className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-[#070910] px-4 py-6 text-slate-100 sm:px-8">
      {/* Full-Page Roaming Tom & Jerry Environment */}
      <FullPageCartoonBackdrop focusField={focusField} showPassword={showPassword} />

      {/* Top Full-Width Header Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-bold tracking-wide text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            DAYSYNC PORTAL
          </span>
          <span className="hidden text-xs font-medium text-slate-400 sm:inline">
            Cat &amp; Mouse Gatekeeper
          </span>
        </div>

        {/* 3-Step Flow Progress */}
        <div className="flex w-full max-w-sm items-center justify-between text-xs font-medium text-slate-400">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-xs font-bold text-slate-950">
              1
            </span>
            <span className="font-semibold text-amber-300">Credentials</span>
          </div>
          <div className="mx-2.5 h-px flex-1 bg-slate-800" />
          <div className="flex items-center gap-1.5 opacity-55">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-slate-700 text-xs">
              2
            </span>
            <span>Google 2FA</span>
          </div>
          <div className="mx-2.5 h-px flex-1 bg-slate-800" />
          <div className="flex items-center gap-1.5 opacity-55">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-slate-700 text-xs">
              3
            </span>
            <span>Calendar</span>
          </div>
        </div>
      </header>

      {/* Center Interactive Stage */}
      <main className="relative z-10 mx-auto my-auto flex w-full max-w-lg flex-col items-center py-6">
        <div className="mb-2 text-center">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Welcome to DaySync
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Step 1: Sign in as <span className="font-bold text-amber-300">JERRY</span> (Editor) or{' '}
            <span className="font-bold text-sky-300">TOM</span> (Viewer) before Google Authenticator.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          onMouseEnter={() => setIsHoveringForm(true)}
          onMouseLeave={() => setIsHoveringForm(false)}
          className="w-full space-y-4"
        >
          {/* Tom Roaming & Physically Holding the Username Wooden Board */}
          <TomBoardWrapper
            focusField={focusField}
            showPassword={showPassword}
            usernameLength={username.length}
            hasError={Boolean(error)}
            isHoveringForm={isHoveringForm}
          >
            <div className="rounded-2xl border-2 border-amber-500/45 bg-gradient-to-b from-[#231912] via-[#18120e] to-[#110d0a] px-6 py-4 shadow-[0_18px_40px_rgba(0,0,0,0.75)]">
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="username"
                  className="text-xs font-extrabold uppercase tracking-widest text-amber-300"
                >
                  Tom&apos;s Username Board
                </label>
                <span className="rounded-md bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                  ID CHECK
                </span>
              </div>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-300/80" />
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onFocus={() => setFocusField('username')}
                  onBlur={() => setFocusField('none')}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="JERRY or TOM"
                  className="w-full rounded-xl border border-amber-500/35 bg-slate-950/90 py-3 pl-10 pr-4 text-sm font-semibold text-white placeholder-slate-500 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/25"
                />
              </div>
            </div>
          </TomBoardWrapper>

          {/* Password Vault & Submit Card */}
          <div className="rounded-3xl border border-slate-800/90 bg-slate-900/85 p-5 shadow-2xl shadow-black/75 backdrop-blur-xl sm:p-6">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
                >
                  Password
                </label>
                {focusField === 'password' && (
                  <span className="text-[11px] font-semibold text-amber-300">
                    {showPassword ? 'Tom is peeking!' : 'Blindfold mode ON'}
                  </span>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onFocus={() => setFocusField('password')}
                  onBlur={() => setFocusField('none')}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-3 pl-10 pr-11 text-sm text-white placeholder-slate-500 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-800 hover:text-amber-300"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-200"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              {submitting ? 'Verifying Credentials...' : 'Continue to Google Authenticator →'}
            </button>

            {/* Collapsible Demo Credentials Helper */}
            <div className="mt-4 border-t border-slate-800 pt-3.5">
              <button
                type="button"
                onClick={() => setShowDemo((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-medium text-slate-400 transition hover:text-amber-300"
              >
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
                  Seeded Dual-Role Accounts
                </span>
                <span>{showDemo ? 'Hide' : 'Show'}</span>
              </button>

              {showDemo && (
                <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => fillDemo('JERRY', 'Editor@2026!')}
                    className="rounded-xl border border-slate-700 bg-slate-950/80 p-2.5 text-left transition hover:border-amber-400/60"
                  >
                    <div className="font-bold text-amber-300">JERRY (Editor)</div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-300">JERRY</div>
                    <div className="font-mono text-[11px] text-slate-400">Editor@2026!</div>
                    <div className="mt-1 text-[10px] text-slate-500">Full create &amp; edit</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemo('TOM', 'Viewer@2026!')}
                    className="rounded-xl border border-slate-700 bg-slate-950/80 p-2.5 text-left transition hover:border-sky-400/60"
                  >
                    <div className="font-bold text-sky-300">TOM (Viewer)</div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-300">TOM</div>
                    <div className="font-mono text-[11px] text-slate-400">Viewer@2026!</div>
                    <div className="mt-1 text-[10px] text-slate-500">Read-only delivery</div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </form>
      </main>

      <div className="h-2" />
    </div>
  );
}
