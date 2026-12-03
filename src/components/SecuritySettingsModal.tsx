import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import type { UserRole } from '../../shared/types';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

interface SecuritySettingsModalProps {
  open: boolean;
  onClose: () => void;
}

interface AccountPasswordColumnProps {
  targetRole: UserRole;
  title: string;
  subtitle: string;
  badgeText: string;
  accent: 'amber' | 'sky';
  totpHint: string;
}

function AccountPasswordColumn({
  targetRole,
  title,
  subtitle,
  badgeText,
  accent,
  totpHint,
}: AccountPasswordColumnProps) {
  const [mode, setMode] = useState<'password' | 'forgot_totp' | 'forgot_verified'>('password');
  const [currentPassword, setCurrentPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [verifiedWith, setVerifiedWith] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const accentBadge =
    accent === 'amber'
      ? 'bg-amber-100 text-amber-900 border-amber-200'
      : 'bg-sky-100 text-sky-900 border-sky-200';
  const accentBtn =
    accent === 'amber'
      ? 'bg-slate-950 hover:bg-slate-800 text-white'
      : 'bg-blue-600 hover:bg-blue-700 text-white';

  const resetAllInputs = () => {
    setCurrentPassword('');
    setTotpCode('');
    setResetToken('');
    setVerifiedWith('');
    setNewPassword('');
    setConfirmPassword('');
  };

  const handleVerifyGoogleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const res = await api.verifyPasswordResetTotp(targetRole, totpCode);
      setResetToken(res.resetToken);
      setVerifiedWith(res.verifiedWith);
      setMode('forgot_verified');
      setTotpCode('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Google Authenticator verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');

    if (newPassword.length < 8) {
      setErr('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErr('New password and confirmation do not match.');
      return;
    }

    setBusy(true);
    try {
      await api.changePassword({
        targetRole,
        ...(mode === 'forgot_verified' ? { resetToken } : { currentPassword }),
        newPassword,
      });
      resetAllInputs();
      setMode('password');
      setMsg(`Password updated for ${title}.`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to update password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div>
        {/* Column Header */}
        <div className="mb-3 flex items-start justify-between gap-2 border-b border-slate-200 pb-2.5">
          <div>
            <h3 className="font-display text-sm font-extrabold text-slate-950">{title}</h3>
            <p className="text-[11px] font-medium text-slate-600">{subtitle}</p>
          </div>
          <span
            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${accentBadge}`}
          >
            {badgeText}
          </span>
        </div>

        {/* Step 1 of Forgot Password: Verify via Google Authenticator */}
        {mode === 'forgot_totp' ? (
          <form onSubmit={handleVerifyGoogleAuth} className="space-y-3">
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950">
              <div className="flex items-center gap-1.5 font-bold text-blue-800">
                <Smartphone className="h-3.5 w-3.5" />
                Google Authenticator Verification
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-blue-900">{totpHint}</p>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-700">
                6-Digit Google Auth Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-center font-mono text-base font-bold tracking-widest text-slate-950 outline-none focus:border-blue-600"
              />
            </div>

            {err && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-800">
                {err}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || totpCode.length !== 6}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {busy ? 'Verifying...' : 'Verify & Proceed to Change Password →'}
            </button>

            <button
              type="button"
              onClick={() => {
                setErr('');
                setMode('password');
              }}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-950"
            >
              <ArrowLeft className="h-3 w-3" />
              Back to Current Password
            </button>
          </form>
        ) : (
          /* Standard Password Change OR Verified Google Auth Password Change */
          <form onSubmit={handleChangePassword} className="space-y-3">
            {mode === 'forgot_verified' ? (
              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-900">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Verified via Google Auth ({verifiedWith})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    resetAllInputs();
                    setMode('password');
                  }}
                  className="text-emerald-800 underline"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="text-[11px] font-bold uppercase text-slate-700">
                    Current Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setErr('');
                      setMsg('');
                      setMode('forgot_totp');
                    }}
                    className="text-[11px] font-bold text-blue-700 hover:underline"
                  >
                    Forgot current password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-8 pr-3 text-xs text-slate-950 outline-none focus:border-blue-600"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-700">
                New Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New strong password"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-700">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 outline-none focus:border-blue-600"
              />
            </div>

            {msg && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-800">
                {msg}
              </div>
            )}
            {err && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-800">
                {err}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition disabled:opacity-60 ${accentBtn}`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {busy
                ? 'Updating...'
                : mode === 'forgot_verified'
                  ? `Set New ${badgeText} Password`
                  : `Update ${badgeText} Password`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function SecuritySettingsModal({ open, onClose }: SecuritySettingsModalProps) {
  const { user, refreshAuth } = useAuth();
  const [tab, setTab] = useState<'passwords' | 'totp'>('passwords');

  // Account summary for Editor window
  const [accounts, setAccounts] = useState<
    Array<{
      id: number;
      username: string;
      displayName: string;
      role: UserRole;
      totpEnabled: boolean;
    }>
  >([]);

  // TOTP re-enrollment state
  const [setupData, setSetupData] = useState<{
    secret: string;
    otpauthUri: string;
    pendingToken: string;
    qrDataUrl: string;
  } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [totpMsg, setTotpMsg] = useState('');
  const [totpErr, setTotpErr] = useState('');
  const [totpBusy, setTotpBusy] = useState(false);

  useEffect(() => {
    if (!open || user?.role !== 'editor') return;
    void api
      .getAccounts()
      .then((res) => setAccounts(res.accounts))
      .catch(() => {});
  }, [open, user?.role]);

  if (!open || !user) return null;

  const jerryAccount = accounts.find((a) => a.role === 'editor');
  const tomAccount = accounts.find((a) => a.role === 'viewer');

  const startReenroll = async () => {
    setTotpErr('');
    setTotpMsg('');
    setTotpBusy(true);
    try {
      const res = await api.setupTotpReenroll();
      const qrDataUrl = await QRCode.toDataURL(res.otpauthUri, {
        width: 180,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      setSetupData({
        secret: res.secret,
        otpauthUri: res.otpauthUri,
        pendingToken: res.pendingToken,
        qrDataUrl,
      });
      setTotpCode('');
    } catch (err) {
      setTotpErr(err instanceof Error ? err.message : 'Failed to generate new QR.');
    } finally {
      setTotpBusy(false);
    }
  };

  const confirmReenroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setupData) return;
    setTotpErr('');
    setTotpMsg('');
    setTotpBusy(true);
    try {
      await api.confirmTotpReenroll(setupData.pendingToken, totpCode);
      setSetupData(null);
      setTotpCode('');
      setTotpMsg('Google Authenticator key rotated and verified successfully.');
      await refreshAuth();
    } catch (err) {
      setTotpErr(err instanceof Error ? err.message : 'Confirmation failed.');
    } finally {
      setTotpBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-2xl border border-slate-300 bg-white shadow-2xl ${
          user.role === 'editor' && tab === 'passwords' ? 'max-w-3xl' : 'max-w-lg'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-950">
                Passwords &amp; Security Settings
              </h2>
              <p className="text-xs text-slate-600">
                Signed in as <span className="font-bold">{user.username}</span> ({user.role})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close security settings"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6">
          <button
            type="button"
            onClick={() => setTab('passwords')}
            className={`border-b-2 px-4 py-3 text-xs font-bold uppercase tracking-wide transition ${
              tab === 'passwords'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Passwords {user.role === 'editor' ? '(JERRY & TOM)' : ''}
          </button>
          <button
            type="button"
            onClick={() => setTab('totp')}
            className={`border-b-2 px-4 py-3 text-xs font-bold uppercase tracking-wide transition ${
              tab === 'totp'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Google Authenticator (2FA)
          </button>
        </div>

        <div className="p-6">
          {tab === 'passwords' ? (
            <div className="space-y-4">
              <p className="text-xs text-slate-600">
                {user.role === 'editor'
                  ? 'Both JERRY (Editor) and TOM (Viewer) passwords require authentication to update — enter the current password or use "Forgot current password?" to verify with Google Authenticator.'
                  : 'Authenticate with your current password or verify with Google Authenticator to change TOM (Viewer) password.'}
              </p>

              {user.role === 'editor' ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <AccountPasswordColumn
                    targetRole="editor"
                    title={jerryAccount ? `${jerryAccount.username} (Editor)` : 'JERRY (Editor)'}
                    subtitle="Full calendar & Google Drive access"
                    badgeText="JERRY"
                    accent="amber"
                    totpHint="Open Google Authenticator and enter the 6-digit code for DaySync (JERRY)."
                  />
                  <AccountPasswordColumn
                    targetRole="viewer"
                    title={tomAccount ? `${tomAccount.username} (Viewer)` : 'TOM (Viewer)'}
                    subtitle="Read-only presentation delivery"
                    badgeText="TOM"
                    accent="sky"
                    totpHint={
                      tomAccount?.totpEnabled
                        ? 'Enter the 6-digit code from Google Authenticator (TOM or JERRY).'
                        : 'TOM has not enrolled 2FA yet — enter the 6-digit code from JERRY Google Authenticator.'
                    }
                  />
                </div>
              ) : (
                <AccountPasswordColumn
                  targetRole="viewer"
                  title={`${user.username} (Viewer)`}
                  subtitle="Read-only presentation delivery"
                  badgeText="TOM"
                  accent="sky"
                  totpHint="Open Google Authenticator and enter the 6-digit code for DaySync (TOM)."
                />
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  TOTP Two-Factor Protection Active
                </div>
                <span className="rounded border border-emerald-200 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                  Google Authenticator
                </span>
              </div>

              <p className="text-sm text-slate-600">
                Need to transfer your authenticator to a new phone or rotate your TOTP secret?
                Generate a fresh QR key below; your existing secret remains active until you verify
                the new 6-digit code.
              </p>

              {!setupData ? (
                <button
                  type="button"
                  onClick={() => void startReenroll()}
                  disabled={totpBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  <RefreshCw className="h-4 w-4" />
                  {totpBusy ? 'Generating Key...' : 'Re-Enroll Google Authenticator'}
                </button>
              ) : (
                <form
                  onSubmit={confirmReenroll}
                  className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="flex flex-col items-center gap-4 sm:flex-row">
                    <img
                      src={setupData.qrDataUrl}
                      alt="New TOTP QR Code"
                      className="h-36 w-36 rounded-xl border border-slate-300 bg-white p-1.5"
                    />
                    <div className="flex-1 space-y-2 text-xs">
                      <div className="font-bold text-slate-900">
                        Scan with Google Authenticator
                      </div>
                      <div className="break-all rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-[11px] font-semibold text-slate-900">
                        {setupData.secret}
                      </div>
                      <button
                        type="button"
                        onClick={() => void navigator.clipboard.writeText(setupData.secret)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy Base32 Secret
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                      Confirm 6-Digit Code from New Entry
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-base font-bold tracking-widest text-slate-950 outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={totpBusy || totpCode.length !== 6}
                      className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {totpBusy ? 'Confirming...' : 'Confirm & Rotate Key'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSetupData(null)}
                      className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {totpMsg && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
                  {totpMsg}
                </div>
              )}
              {totpErr && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800">
                  {totpErr}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
