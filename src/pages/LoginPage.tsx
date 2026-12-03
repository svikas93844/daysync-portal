import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, Sparkles, User } from 'lucide-react';
import { TomJerryScene } from '../components/TomJerryScene';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export function LoginPage() {
  const { applyAuthResponse } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusField, setFocusField] = useState<'none' | 'username' | 'password'>('none');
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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070910] px-4 py-10 text-slate-100">
      {/* Dark atmospheric theatre backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, #f8fafc 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-md">
        {/* Top Stage Indicator */}
        <div className="mb-5 flex items-center justify-between text-xs font-medium text-slate-400">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-xs font-bold text-slate-950">
              1
            </span>
            <span className="text-amber-300">Credential Check</span>
          </div>
          <div className="h-px flex-1 bg-slate-800 mx-3" />
          <div className="flex items-center gap-2 opacity-50">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-slate-700 text-xs">
              2
            </span>
            <span>Google 2FA</span>
          </div>
          <div className="h-px flex-1 bg-slate-800 mx-3" />
          <div className="flex items-center gap-2 opacity-50">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-slate-700 text-xs">
              3
            </span>
            <span>Calendar</span>
          </div>
        </div>

        {/* Main Dark Login Card */}
        <div className="rounded-3xl border border-slate-800/90 bg-slate-900/85 p-6 shadow-2xl shadow-black/70 backdrop-blur-xl sm:p-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-amber-300">
                <Sparkles className="h-3 w-3" />
                DAYSYNC PORTAL
              </span>
              <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white">
                Cat &amp; Mouse Gatekeeper
              </h1>
              <p className="mt-0.5 text-xs text-slate-400">
                Sign in with your Editor or Viewer credentials to continue to 2-Step TOTP.
              </p>
            </div>
          </div>

          {/* Animated Tom & Jerry Scene */}
          <TomJerryScene focusField={focusField} showPassword={showPassword} />

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="username"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onFocus={() => setFocusField('username')}
                  onBlur={() => setFocusField('none')}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="editor or viewer"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/75 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Password
              </label>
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
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/75 py-2.5 pl-10 pr-11 text-sm text-white placeholder-slate-500 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                />
                <button
                  type="button"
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
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-200"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              {submitting ? 'Verifying Credentials...' : 'Continue to Google Authenticator →'}
            </button>
          </form>

          {/* Collapsible Demo Credentials Helper */}
          <div className="mt-5 border-t border-slate-800 pt-4">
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
                  onClick={() => fillDemo('editor', 'Editor@2026!')}
                  className="rounded-xl border border-slate-700 bg-slate-950/80 p-2.5 text-left transition hover:border-amber-400/60"
                >
                  <div className="font-bold text-amber-300">Editor Account</div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-300">editor</div>
                  <div className="font-mono text-[11px] text-slate-400">Editor@2026!</div>
                  <div className="mt-1 text-[10px] text-slate-500">Full create &amp; edit</div>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('viewer', 'Viewer@2026!')}
                  className="rounded-xl border border-slate-700 bg-slate-950/80 p-2.5 text-left transition hover:border-sky-400/60"
                >
                  <div className="font-bold text-sky-300">Viewer Account</div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-300">viewer</div>
                  <div className="font-mono text-[11px] text-slate-400">Viewer@2026!</div>
                  <div className="mt-1 text-[10px] text-slate-500">Read-only delivery</div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
