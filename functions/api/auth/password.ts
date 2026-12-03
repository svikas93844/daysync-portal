import type { UserRole } from '../../../shared/types';
import { hashPassword, verifyPassword, verifyToken } from '../../_lib/crypto';
import { getUserByRole, updateUserPassword } from '../../_lib/db';
import {
  errorResponse,
  getSessionSecret,
  jsonResponse,
  requireAuth,
} from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  let body: {
    targetRole?: UserRole;
    currentPassword?: string;
    resetToken?: string;
    newPassword?: string;
  };
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const targetRole: UserRole =
    body.targetRole === 'viewer' || body.targetRole === 'editor'
      ? body.targetRole
      : auth.user.role;

  if (targetRole !== auth.user.role && auth.user.role !== 'editor') {
    return errorResponse('Only the Editor (JERRY) can update another account password.', 403);
  }

  const currentPassword = body.currentPassword ?? '';
  const resetToken = body.resetToken ?? '';
  const newPassword = body.newPassword ?? '';

  if (newPassword.length < 8) {
    return errorResponse('New password must be at least 8 characters long.', 400);
  }

  const targetUser = await getUserByRole(env.DB, targetRole);
  if (!targetUser) {
    return errorResponse('Target account not found.', 404);
  }

  let authorized = false;

  if (resetToken) {
    const parsed = await verifyToken<{
      actorUserId: number;
      targetRole: UserRole;
      purpose: string;
    }>(resetToken, getSessionSecret(env));

    if (
      parsed &&
      parsed.purpose === 'password_reset' &&
      parsed.actorUserId === auth.user.id &&
      parsed.targetRole === targetRole
    ) {
      authorized = true;
    } else {
      return errorResponse(
        'Google Authenticator verification expired. Please verify your 6-digit code again.',
        401
      );
    }
  } else if (currentPassword) {
    const valid = await verifyPassword(currentPassword, targetUser.password_hash);
    if (!valid) {
      return errorResponse(`Current password for ${targetUser.username} is incorrect.`, 401);
    }
    authorized = true;
  } else {
    return errorResponse(
      `Authentication required: enter ${targetUser.username}'s current password or verify with Google Authenticator.`,
      400
    );
  }

  if (!authorized) {
    return errorResponse('Password change authorization failed.', 401);
  }

  const nextHash = await hashPassword(newPassword);
  await updateUserPassword(env.DB, targetUser.id, nextHash);
  return jsonResponse({ ok: true, username: targetUser.username, role: targetUser.role });
};
