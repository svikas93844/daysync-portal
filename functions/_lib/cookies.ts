export const PREAUTH_COOKIE = 'dv_preauth';
export const SESSION_COOKIE = 'dv_session';
export const EMAIL_OTP_COOKIE = 'dv_email_otp';
export const REMOTE_STEPUP_COOKIE = 'dv_remote_stepup';
export const REMOTE_EMAIL_OTP_COOKIE = 'dv_remote_email_otp';

export function parseCookies(request: Request): Record<string, string> {
  const header = request.headers.get('Cookie');
  if (!header) return {};
  const cookies: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) {
      cookies[key] = decodeURIComponent(val);
    }
  }
  return cookies;
}

export function makeCookie(
  name: string,
  value: string,
  maxAgeSeconds: number,
  requestUrl: string
): string {
  const isHttps = new URL(requestUrl).protocol === 'https:';
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function clearCookie(name: string, requestUrl: string): string {
  const isHttps = new URL(requestUrl).protocol === 'https:';
  const parts = [
    `${name}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  return parts.join('; ');
}
