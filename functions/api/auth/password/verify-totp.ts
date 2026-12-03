import type { UserRole } from '../../../../shared/types';
import { signToken, verifyTotpCode } from '../../../_lib/crypto';
import { getUserById, getUserByRole } from '../../../_lib/db';
import {
  errorResponse,
  getSessionSecret,
  jsonResponse,
  requireAuth,
} from '../../../_lib/http';
import type { Env } from '../../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  let body: { targetRole?: UserRole; code?: string };
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const targetRole: UserRole = body.targetRole === 'viewer' ? 'viewer' : 'editor';
  if (targetRole !== auth.user.role && auth.user.role !== 'editor') {
    return errorResponse('Only the Editor (JERRY) can manage both accounts.', 403);
  }

  const code = body.code?.trim() ?? '';
  if (!/^\d{6}$/.test(code)) {
    return errorResponse('Enter the 6-digit code from Google Authenticator.', 400);
  }

  const [actorUser, targetUser] = await Promise.all([
    getUserById(env.DB, auth.user.id),
    getUserByRole(env.DB, targetRole),
  ]);

  if (!actorUser || !targetUser) {
    return errorResponse('Account not found.', 404);
  }

  let matched = false;
  let verifiedWith = targetUser.username;

  if (targetUser.totp_enabled === 1) {
    matched = await verifyTotpCode(targetUser.totp_secret, code, 1);
  }

  // In the Editor window, if changing TOM (viewer) and TOM isn't enrolled yet—or Editor uses JERRY's 2FA—allow Editor's verified TOTP
  if (!matched && targetRole === 'viewer' && actorUser.role === 'editor') {
    const actorMatched = await verifyTotpCode(actorUser.totp_secret, code, 1);
    if (actorMatched) {
      matched = true;
      verifiedWith = actorUser.username;
    }
  }

  if (!matched) {
    return errorResponse(
      `Invalid or expired 6-digit Google Authenticator code for ${targetUser.username}.`,
      401
    );
  }

  const resetToken = await signToken(
    {
      actorUserId: auth.user.id,
      targetRole,
      purpose: 'password_reset',
    },
    getSessionSecret(env),
    300 // 5 minutes to enter new password
  );

  return jsonResponse({
    ok: true,
    targetRole,
    verifiedWith,
    resetToken,
  });
};
