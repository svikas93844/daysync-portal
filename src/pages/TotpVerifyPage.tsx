import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Check,
  Copy,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export function TotpVerifyPage() {
  const { user, enrollment, applyAuthResponse, logout } = useAuth();
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(() => 30 - (Math.floor(Date.now() / 1000) % 30));
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft(30 - (Math.floor(Date.now() / 1000) % 30));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!enrollment?.otpauthUri) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(enrollment.otpauthUri, {
      width: 196,
      margin: 1,
      color: { dark: '#202124', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [enrollment?.otpauthUri]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const submitCode = async (code: string) => {
    if (!/^\d{6}$/.test(code) || submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await api.verifyTotp(code);
      applyAuthResponse(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
      setDigits(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDigitChange = (index: number, value: string) => {
    const cleaned = value.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    if (cleaned.length > 1) {
      // Pasted or fast-filled multiple digits
      const next = [...digits];
      for (let i = 0; i < 6; i++) {
        next[i] = cleaned[i] ?? '';
      }
      setDigits(next);
      const joined = next.join('');
      if (joined.length === 6) {
        void submitCode(joined);
      } else {
        inputRefs.current[Math.min(cleaned.length, 5)]?.focus();
      }
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    setError('');

    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    } else {
      const joined = next.join('');
      if (joined.length === 6) {
        void submitCode(joined);
      }
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const copySecret = async () => {
    if (!enrollment?.secret) return;
    await navigator.clipboard.writeText(enrollment.secret);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const joinedCode = digits.join('');

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f8f9fa] px-4 py-10 text-[#202124]">
      {/* Subtle Google 4-color floating aura */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-20 top-12 h-72 w-72 rounded-full bg-[#4285F4]/10 blur-3xl" />
        <div className="absolute right-0 top-1/4 h-72 w-72 rounded-full bg-[#34A853]/10 blur-3xl" />
        <div className="absolute bottom-10 left-1/3 h-72 w-72 rounded-full bg-[#FBBC05]/10 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        {/* Step Progress Header */}
        <div className="mb-5 flex items-center justify-between text-xs font-medium text-[#5f6368]">
          <div className="flex items-center gap-2 text-[#1e8e3e]">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#34A853] text-xs font-bold text-white">
              ✓
            </span>
            <span>Credentials</span>
          </div>
          <div className="mx-3 h-0.5 flex-1 bg-[#4285F4]" />
          <div className="flex items-center gap-2 text-[#1a73e8]">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#4285F4] text-xs font-bold text-white">
              2
            </span>
            <span className="font-semibold">Google 2FA</span>
          </div>
          <div className="mx-3 h-0.5 flex-1 bg-[#dadce0]" />
          <div className="flex items-center gap-2 opacity-60">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#dadce0] bg-white text-xs">
              3
            </span>
            <span>Calendar</span>
          </div>
        </div>

        {/* Google-themed Card */}
        <div className="overflow-hidden rounded-3xl border border-[#dadce0] bg-white shadow-[0_12px_40px_rgba(60,64,67,0.12)]">
          {/* Google 4-color animated accent bar */}
          <div className="grid h-1.5 w-full grid-cols-4">
            <div className="bg-[#4285F4]" />
            <div className="bg-[#EA4335]" />
            <div className="bg-[#FBBC05]" />
            <div className="bg-[#34A853]" />
          </div>

          <div className="p-6 sm:p-8">
            {/* Orbiting Google Authenticator Emblem */}
            <div className="mx-auto mb-5 flex flex-col items-center">
              <div className="relative flex h-20 w-20 items-center justify-center">
                <div className="animate-g-orbit absolute inset-0 rounded-full border-2 border-dashed border-[#dadce0]">
                  <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-[#4285F4]" />
                  <span className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-[#34A853]" />
                  <span className="absolute -left-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-[#FBBC05]" />
                  <span className="absolute -right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-[#EA4335]" />
                </div>
                <div className="animate-g-shield flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8f0fe] text-[#1a73e8]">
                  <ShieldCheck className="h-8 w-8" />
                </div>
              </div>

              <h1 className="mt-3 font-display text-2xl font-bold text-[#202124]">
                2-Step Verification
              </h1>
              <p className="mt-1 text-center text-sm text-[#5f6368]">
                Offline verification via <span className="font-semibold text-[#202124]">Google Authenticator</span>
              </p>

              {/* Signed-in user pill */}
              {user && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#dadce0] bg-[#f8f9fa] px-3.5 py-1 text-xs font-medium text-[#3c4043]">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      user.role === 'editor' ? 'bg-[#4285F4]' : 'bg-[#34A853]'
                    }`}
                  />
                  <span>{user.displayName}</span>
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#5f6368] border border-[#dadce0]">
                    {user.role}
                  </span>
                </div>
              )}
            </div>

            {/* First-time QR enrollment section */}
            {enrollment?.required && (
              <div className="mb-6 rounded-2xl border border-[#d2e3fc] bg-[#f4f8ff] p-4">
                <div className="flex items-start gap-2.5">
                  <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#1a73e8]" />
                  <div className="text-xs text-[#3c4043]">
                    <p className="font-semibold text-[#1967d2]">
                      First-Time Google Authenticator Setup
                    </p>
                    <p className="mt-0.5 text-[#5f6368]">
                      Scan this QR code in Google Authenticator (works offline with no SMS needed), then enter the 6-digit code below.
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="Google Authenticator QR Code"
                      className="h-36 w-36 rounded-xl border border-[#dadce0] bg-white p-1.5 shadow-sm"
                    />
                  ) : (
                    <div className="flex h-36 w-36 items-center justify-center rounded-xl border border-[#dadce0] bg-white text-xs text-[#5f6368]">
                      Generating QR...
                    </div>
                  )}

                  <div className="flex-1 text-xs">
                    <div className="font-medium text-[#5f6368]">Manual setup key:</div>
                    <div className="mt-1 break-all rounded-lg border border-[#dadce0] bg-white px-2.5 py-2 font-mono text-[11px] font-semibold text-[#202124]">
                      {enrollment.secret}
                    </div>
                    <button
                      type="button"
                      onClick={copySecret}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#dadce0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1a73e8] transition hover:bg-[#e8f0fe]"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#34A853]" />
                          Copied Key
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Setup Key
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 6-digit TOTP Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitCode(joinedCode);
              }}
              className="space-y-4"
            >
              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#3c4043]">Enter 6-digit code</span>
                  <span className="font-mono text-[11px] text-[#5f6368]">
                    Refreshes in {secondsLeft}s
                  </span>
                </div>

                <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                  {digits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                      maxLength={6}
                      value={digit}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(idx, e)}
                      aria-label={`Digit ${idx + 1}`}
                      className="h-12 w-full rounded-xl border-2 border-[#dadce0] bg-white text-center font-mono text-xl font-bold text-[#202124] outline-none transition focus:border-[#4285F4] focus:ring-4 focus:ring-[#4285F4]/15"
                    />
                  ))}
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#fad2cf] bg-[#fce8e6] px-3.5 py-2.5 text-xs font-medium text-[#c5221f]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || joinedCode.length !== 6}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1a73e8] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1557b0] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting
                  ? 'Verifying TOTP...'
                  : enrollment?.required
                    ? 'Verify & Activate Authenticator'
                    : 'Verify & Enter Workspace'}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between border-t border-[#f1f3f4] pt-4 text-xs">
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 font-medium text-[#5f6368] transition hover:text-[#202124]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Credential Login
              </button>
              <span className="text-[#80868b]">RFC 6238 · 30s TOTP</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
