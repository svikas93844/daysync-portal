import React, { useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Copy, KeyRound, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

interface SecuritySettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SecuritySettingsModal({ open, onClose }: SecuritySettingsModalProps) {
  const { user, refreshAuth } = useAuth();
  const [tab, setTab] = useState<'totp' | 'password'>('totp');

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

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  if (!open || !user) return null;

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

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr('');
    setPwMsg('');
    setPwBusy(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setPwMsg('Password updated successfully.');
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-950">
                Security Settings
              </h2>
              <p className="text-xs text-slate-600">
                Account: <span className="font-bold">{user.username}</span> ({user.role})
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
            onClick={() => setTab('totp')}
            className={`border-b-2 px-4 py-3 text-xs font-bold uppercase tracking-wide transition ${
              tab === 'totp'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Google Authenticator (2FA)
          </button>
          <button
            type="button"
            onClick={() => setTab('password')}
            className={`border-b-2 px-4 py-3 text-xs font-bold uppercase tracking-wide transition ${
              tab === 'password'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Change Password
          </button>
        </div>

        <div className="p-6">
          {tab === 'totp' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  TOTP Two-Factor Protection Active
                </div>
                <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800 border border-emerald-200">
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
          ) : (
            <form onSubmit={submitPassword} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-950 outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                  New Password (min 8 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-950 outline-none focus:border-blue-600"
                />
              </div>

              {pwMsg && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
                  {pwMsg}
                </div>
              )}
              {pwErr && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800">
                  {pwErr}
                </div>
              )}

              <button
                type="submit"
                disabled={pwBusy}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {pwBusy ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
