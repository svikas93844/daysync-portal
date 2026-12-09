import type { AuthStatusResponse } from '../../../shared/types';
import {
  EMAIL_OTP_COOKIE,
  PREAUTH_COOKIE,
  SESSION_COOKIE,
  clearCookie,
  makeCookie,
} from '../../_lib/cookies';
import { buildOtpAuthUri, signToken, verifyPassword } from '../../_lib/crypto';
import { consumeValidPasswordRecovery, getUserByUsername } from '../../_lib/db';
import {
  errorResponse,
  getAppName,
  getOtpGmailTarget,
  getSessionSecret,
  jsonResponse,
} from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: { username?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const username = body.username?.trim() ?? '';
  const password = body.password ?? '';

  if (!username || !password) {
    return errorResponse('Username and password are required.', 400);
  }

  const user = await getUserByUsername(env.DB, username);
  if (!user) {
    return errorResponse('Invalid username or password.', 401);
  }

  let valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    valid = await consumeValidPasswordRecovery(env.DB, user.id, password);
  }
  if (!valid) {
    return errorResponse('Invalid username or password.', 401);
  }

  const preAuthToken = await signToken(
    { userId: user.id, role: user.role, stage: 'preauth' },
    getSessionSecret(env),
    600 // 10 minutes to complete Page 2 verification
  );

  const issuer = getAppName(env);
  const payload: AuthStatusResponse = {
    stage: 'totp_pending',
    gmailOtpTarget: getOtpGmailTarget(env),
    user: {
      id: user.id,
      username: user.username,
      displayName: user.display_name,
      role: user.role,
      totpEnabled: user.totp_enabled === 1,
    },
    ...(user.totp_enabled === 0
      ? {
          enrollment: {
            required: true,
            otpauthUri: buildOtpAuthUri(issuer, user.username, user.totp_secret),
            secret: user.totp_secret,
            issuer,
            accountName: user.username,
          },
        }
      : {}),
  };

  const headers = new Headers();
  headers.append('Set-Cookie', clearCookie(SESSION_COOKIE, request.url));
  headers.append('Set-Cookie', clearCookie(EMAIL_OTP_COOKIE, request.url));
  headers.append('Set-Cookie', makeCookie(PREAUTH_COOKIE, preAuthToken, 600, request.url));

  return jsonResponse(payload, 200, headers);
};
