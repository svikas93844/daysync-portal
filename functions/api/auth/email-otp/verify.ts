import type { AuthStatusResponse } from '../../../../shared/types';
import {
  EMAIL_OTP_COOKIE,
  PREAUTH_COOKIE,
  SESSION_COOKIE,
  clearCookie,
  makeCookie,
  parseCookies,
} from '../../../_lib/cookies';
import {
  constantTimeEqual,
  sha256Hex,
  signToken,
  verifyToken,
} from '../../../_lib/crypto';
import {
  errorResponse,
  getPreAuthUser,
  getSessionSecret,
  jsonResponse,
} from '../../../_lib/http';
import type { Env } from '../../../_lib/types';

interface EmailOtpTokenPayload extends Record<string, unknown> {
  userId: number;
  codeHash: string;
  toEmail: string;
  issuedAt: number;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const preUser = await getPreAuthUser(request, env);
  if (!preUser) {
    return errorResponse('Verification session expired. Please sign in again.', 401);
  }

  const cookies = parseCookies(request);
  const otpToken = cookies[EMAIL_OTP_COOKIE];
  if (!otpToken) {
    return errorResponse('No Gmail OTP has been sent yet. Click "Send OTP to Gmail" first.', 400);
  }

  let body: { code?: string };
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const code = body.code?.trim() ?? '';
  if (!/^\d{6}$/.test(code)) {
    return errorResponse('Enter the 6-digit OTP code from your Gmail.', 400);
  }

  const secret = getSessionSecret(env);
  const parsed = await verifyToken<EmailOtpTokenPayload>(otpToken, secret);
  if (!parsed || parsed.userId !== preUser.id) {
    return errorResponse('Gmail OTP expired. Please request a new code.', 401);
  }

  const candidateHash = await sha256Hex(`${preUser.id}:${code}:${secret}`);
  if (!constantTimeEqual(candidateHash, parsed.codeHash)) {
    return errorResponse('Invalid Gmail OTP code. Please check your inbox and retry.', 401);
  }

  const sessionToken = await signToken(
    { userId: preUser.id, role: preUser.role, stage: 'session' },
    secret,
    60 * 60 * 12 // 12 hours
  );

  const payload: AuthStatusResponse = {
    stage: 'authenticated',
    user: {
      id: preUser.id,
      username: preUser.username,
      displayName: preUser.display_name,
      role: preUser.role,
      totpEnabled: preUser.totp_enabled === 1,
    },
  };

  const headers = new Headers();
  headers.append('Set-Cookie', clearCookie(PREAUTH_COOKIE, request.url));
  headers.append('Set-Cookie', clearCookie(EMAIL_OTP_COOKIE, request.url));
  headers.append('Set-Cookie', makeCookie(SESSION_COOKIE, sessionToken, 60 * 60 * 12, request.url));

  return jsonResponse(payload, 200, headers);
};
