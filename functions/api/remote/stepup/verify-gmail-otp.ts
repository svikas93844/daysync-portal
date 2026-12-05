import {
  REMOTE_EMAIL_OTP_COOKIE,
  REMOTE_STEPUP_COOKIE,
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
  getSessionSecret,
  jsonResponse,
  requireAuth,
} from '../../../_lib/http';
import { appendRemoteAuditLog, type StepUpTokenPayload } from '../../../_lib/remote';
import type { Env } from '../../../_lib/types';

interface RemoteEmailOtpPayload extends Record<string, unknown> {
  userId: number;
  codeHash: string;
  toEmail: string;
  issuedAt: number;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const cookies = parseCookies(request);
  const otpToken = cookies[REMOTE_EMAIL_OTP_COOKIE];
  if (!otpToken) {
    return errorResponse('No Remote Control Gmail OTP has been sent yet.', 400);
  }

  let body: { code?: string };
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const code = body.code?.trim() ?? '';
  if (!/^\d{6}$/.test(code)) {
    return errorResponse('Enter the 6-digit OTP sent to your Gmail.', 400);
  }

  const secret = getSessionSecret(env);
  const parsed = await verifyToken<RemoteEmailOtpPayload>(otpToken, secret);
  if (!parsed || parsed.userId !== auth.user.id) {
    await appendRemoteAuditLog(env.DB, {
      actorUsername: auth.user.username,
      actorRole: auth.user.role,
      eventType: 'stepup_failed',
      details: 'Expired Gmail OTP on Remote Control step-up challenge',
    });
    return errorResponse('Gmail OTP expired (2m limit). Please request a new code.', 401);
  }

  const candidateHash = await sha256Hex(`remote:${auth.user.id}:${code}:${secret}`);
  if (!constantTimeEqual(candidateHash, parsed.codeHash)) {
    await appendRemoteAuditLog(env.DB, {
      actorUsername: auth.user.username,
      actorRole: auth.user.role,
      eventType: 'stepup_failed',
      details: 'Invalid Gmail OTP code on Remote Control step-up challenge',
    });
    return errorResponse('Invalid Gmail OTP code. Please check your inbox and retry.', 401);
  }

  const ttlSeconds = 900; // 15 minutes
  const stepUpToken = await signToken<StepUpTokenPayload>(
    {
      userId: auth.user.id,
      purpose: 'remote_stepup',
      nonce: crypto.randomUUID(),
    },
    secret,
    ttlSeconds
  );

  await appendRemoteAuditLog(env.DB, {
    actorUsername: auth.user.username,
    actorRole: auth.user.role,
    eventType: 'stepup_success',
    details: `Step-up 2FA passed via Gmail OTP fallback (${parsed.toEmail})`,
  });

  const headers = new Headers();
  headers.append('Set-Cookie', clearCookie(REMOTE_EMAIL_OTP_COOKIE, request.url));
  headers.append(
    'Set-Cookie',
    makeCookie(REMOTE_STEPUP_COOKIE, stepUpToken, ttlSeconds, request.url)
  );

  return jsonResponse(
    {
      verified: true,
      expiresAt: Math.floor(Date.now() / 1000) + ttlSeconds,
    },
    200,
    headers
  );
};
