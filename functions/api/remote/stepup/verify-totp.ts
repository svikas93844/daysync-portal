import { REMOTE_STEPUP_COOKIE, makeCookie } from '../../../_lib/cookies';
import { signToken, verifyTotpCode } from '../../../_lib/crypto';
import { getUserById } from '../../../_lib/db';
import {
  errorResponse,
  getSessionSecret,
  jsonResponse,
  requireAuth,
} from '../../../_lib/http';
import { appendRemoteAuditLog, type StepUpTokenPayload } from '../../../_lib/remote';
import type { Env } from '../../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  let body: { code?: string };
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const code = body.code?.trim() ?? '';
  if (!/^\d{6}$/.test(code)) {
    return errorResponse('Enter a valid 6-digit Google Authenticator code.', 400);
  }

  const userRow = await getUserById(env.DB, auth.user.id);
  if (!userRow) return errorResponse('User not found.', 404);

  const valid = await verifyTotpCode(userRow.totp_secret, code, 1);
  if (!valid) {
    await appendRemoteAuditLog(env.DB, {
      actorUsername: auth.user.username,
      actorRole: auth.user.role,
      eventType: 'stepup_failed',
      details: 'Invalid Google Authenticator TOTP code on Remote Control challenge',
    });
    return errorResponse('Invalid or expired 6-digit Google Authenticator code.', 401);
  }

  const ttlSeconds = 900; // 15 minutes
  const token = await signToken<StepUpTokenPayload>(
    {
      userId: auth.user.id,
      purpose: 'remote_stepup',
      nonce: crypto.randomUUID(),
    },
    getSessionSecret(env),
    ttlSeconds
  );

  await appendRemoteAuditLog(env.DB, {
    actorUsername: auth.user.username,
    actorRole: auth.user.role,
    eventType: 'stepup_success',
    details: 'Step-up 2FA passed via Google Authenticator (TOTP)',
  });

  const headers = new Headers();
  headers.append(
    'Set-Cookie',
    makeCookie(REMOTE_STEPUP_COOKIE, token, ttlSeconds, request.url)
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
