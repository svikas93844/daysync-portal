import { verifyToken, verifyTotpCode } from '../../../_lib/crypto';
import { updateUserTotp } from '../../../_lib/db';
import { errorResponse, getSessionSecret, jsonResponse, requireAuth } from '../../../_lib/http';
import type { Env } from '../../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  let body: { pendingToken?: string; code?: string };
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const pendingToken = body.pendingToken ?? '';
  const code = body.code?.trim() ?? '';

  if (!pendingToken || !/^\d{6}$/.test(code)) {
    return errorResponse('Pending setup token and a 6-digit authenticator code are required.', 400);
  }

  const parsed = await verifyToken<{ userId: number; secret: string; purpose: string }>(
    pendingToken,
    getSessionSecret(env)
  );
  if (!parsed || parsed.purpose !== 'totp_reenroll' || parsed.userId !== auth.user.id) {
    return errorResponse('Authenticator setup session expired. Please generate a new QR code.', 400);
  }

  const valid = await verifyTotpCode(parsed.secret, code, 1);
  if (!valid) {
    return errorResponse('Code did not match the new QR key. Check Google Authenticator and retry.', 400);
  }

  await updateUserTotp(env.DB, auth.user.id, parsed.secret, true);
  return jsonResponse({ ok: true, totpEnabled: true });
};
