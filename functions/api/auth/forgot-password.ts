import { generateRecoveryPassword, hashPassword } from '../../_lib/crypto';
import {
  createPasswordRecovery,
  getRecentRecoveryCreatedAt,
  getUserByUsername,
} from '../../_lib/db';
import { sendGmailPasswordRecoveryEmail } from '../../_lib/gmail';
import { getValidDriveAccessToken } from '../../_lib/google-drive';
import { errorResponse, getOtpGmailTarget, jsonResponse } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: { username?: string } = {};
  try {
    body = await request.json();
  } catch {
    // Allow default fallback below if empty body
  }

  const requestedName = (body.username || 'JERRY').trim();
  const user = await getUserByUsername(env.DB, requestedName);
  if (!user) {
    return errorResponse('Please choose account JERRY or TOM.', 404);
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const lastSentAt = await getRecentRecoveryCreatedAt(env.DB, user.id);
  if (lastSentAt && nowSec - lastSentAt < 30) {
    const wait = 30 - (nowSec - lastSentAt);
    return errorResponse(
      `Recovery email was just sent. Please wait ${wait}s before trying again.`,
      429
    );
  }

  const googleAuth = await getValidDriveAccessToken(env);
  if (!googleAuth) {
    return errorResponse(
      'Google account is not linked yet to send emails. Sign in once and link Google Drive in Editor Mode.',
      400
    );
  }

  const recoveryPassword = generateRecoveryPassword();
  const expiresInMinutes = 15;
  const toEmail = getOtpGmailTarget(env);

  const sent = await sendGmailPasswordRecoveryEmail({
    accessToken: googleAuth.accessToken,
    toEmail,
    fromEmail: googleAuth.connection.email || toEmail,
    username: user.username,
    role: user.role,
    recoveryPassword,
    expiresInMinutes,
  });

  if (!sent.ok) {
    return errorResponse(sent.error, sent.needsReauth ? 403 : 502);
  }

  const recoveryHash = await hashPassword(recoveryPassword);
  await createPasswordRecovery(
    env.DB,
    user.id,
    recoveryHash,
    nowSec + expiresInMinutes * 60,
    nowSec
  );

  return jsonResponse({
    ok: true,
    username: user.username,
    toEmail,
    expiresInMinutes,
  });
};
