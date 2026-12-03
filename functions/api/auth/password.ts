import { hashPassword, verifyPassword } from '../../_lib/crypto';
import { getUserById, updateUserPassword } from '../../_lib/db';
import { errorResponse, jsonResponse, requireAuth } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  let body: { currentPassword?: string; newPassword?: string };
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const currentPassword = body.currentPassword ?? '';
  const newPassword = body.newPassword ?? '';

  if (!currentPassword || newPassword.length < 8) {
    return errorResponse('Current password and a new password (min 8 characters) are required.', 400);
  }

  const userRow = await getUserById(env.DB, auth.user.id);
  if (!userRow) return errorResponse('User not found.', 404);

  const valid = await verifyPassword(currentPassword, userRow.password_hash);
  if (!valid) {
    return errorResponse('Current password is incorrect.', 401);
  }

  const nextHash = await hashPassword(newPassword);
  await updateUserPassword(env.DB, auth.user.id, nextHash);
  return jsonResponse({ ok: true });
};
