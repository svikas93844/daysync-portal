import { buildOtpAuthUri, generateBase32Secret, signToken } from '../../../_lib/crypto';
import { getAppName, getSessionSecret, jsonResponse, requireAuth } from '../../../_lib/http';
import type { Env } from '../../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const secret = generateBase32Secret(20);
  const issuer = getAppName(env);
  const otpauthUri = buildOtpAuthUri(issuer, auth.user.username, secret);

  const pendingToken = await signToken(
    { userId: auth.user.id, secret, purpose: 'totp_reenroll' },
    getSessionSecret(env),
    600 // 10 min
  );

  return jsonResponse({
    secret,
    otpauthUri,
    issuer,
    accountName: auth.user.username,
    pendingToken,
  });
};
