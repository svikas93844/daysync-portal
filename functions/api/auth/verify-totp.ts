import type { AuthStatusResponse } from '../../../shared/types';
import { PREAUTH_COOKIE, SESSION_COOKIE, clearCookie, makeCookie } from '../../_lib/cookies';
import { signToken, verifyTotpCode } from '../../_lib/crypto';
import { enableUserTotp } from '../../_lib/db';
import { errorResponse, getPreAuthUser, getSessionSecret, jsonResponse } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const preUser = await getPreAuthUser(request, env);
  if (!preUser) {
    return errorResponse('Verification session expired. Please sign in again.', 401);
  }

  let body: { code?: string };
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const code = body.code?.trim() ?? '';
  if (!/^\d{6}$/.test(code)) {
    return errorResponse('Enter the 6-digit verification code from Google Authenticator.', 400);
  }

  const valid = await verifyTotpCode(preUser.totp_secret, code, 1);
  if (!valid) {
    return errorResponse('Invalid or expired 6-digit code. Please check Google Authenticator.', 401);
  }

  if (preUser.totp_enabled === 0) {
    await enableUserTotp(env.DB, preUser.id);
  }

  const sessionToken = await signToken(
    { userId: preUser.id, role: preUser.role, stage: 'session' },
    getSessionSecret(env),
    60 * 60 * 12 // 12 hours
  );

  const payload: AuthStatusResponse = {
    stage: 'authenticated',
    user: {
      id: preUser.id,
      username: preUser.username,
      displayName: preUser.display_name,
      role: preUser.role,
      totpEnabled: true,
    },
  };

  const headers = new Headers();
  headers.append('Set-Cookie', clearCookie(PREAUTH_COOKIE, request.url));
  headers.append('Set-Cookie', makeCookie(SESSION_COOKIE, sessionToken, 60 * 60 * 12, request.url));

  return jsonResponse(payload, 200, headers);
};
