import { verifyToken } from '../../_lib/crypto';
import { saveDriveConnection } from '../../_lib/db';
import {
  ensureDaySyncFolder,
  getGoogleOAuthConfig,
  getRedirectUri,
} from '../../_lib/google-drive';
import { getSessionSecret, getSessionUser } from '../../_lib/http';
import type { Env } from '../../_lib/types';

function redirectWith(origin: string, params: Record<string, string>): Response {
  const qs = new URLSearchParams(params).toString();
  return Response.redirect(`${origin}/?${qs}`, 302);
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const reqUrl = new URL(request.url);
  const origin = reqUrl.origin;

  const oauthError = reqUrl.searchParams.get('error');
  if (oauthError) {
    return redirectWith(origin, { drive: 'error', reason: oauthError });
  }

  const code = reqUrl.searchParams.get('code');
  const state = reqUrl.searchParams.get('state');
  if (!code || !state) {
    return redirectWith(origin, { drive: 'error', reason: 'missing_code_or_state' });
  }

  const user = await getSessionUser(request, env);
  if (!user || user.role !== 'editor') {
    return redirectWith(origin, { drive: 'error', reason: 'editor_session_required' });
  }

  const parsedState = await verifyToken<{ userId: number; purpose: string }>(
    state,
    getSessionSecret(env)
  );
  if (
    !parsedState ||
    parsedState.purpose !== 'google_drive_oauth' ||
    parsedState.userId !== user.id
  ) {
    return redirectWith(origin, { drive: 'error', reason: 'invalid_state' });
  }

  const oauth = await getGoogleOAuthConfig(env);
  if (!oauth.clientId || !oauth.clientSecret) {
    return redirectWith(origin, { drive: 'error', reason: 'oauth_not_configured' });
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: oauth.clientId,
      client_secret: oauth.clientSecret,
      redirect_uri: getRedirectUri(request.url),
      grant_type: 'authorization_code',
    }),
  });

  if (!tokenRes.ok) {
    return redirectWith(origin, { drive: 'error', reason: 'token_exchange_failed' });
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  if (!tokenJson.access_token) {
    return redirectWith(origin, { drive: 'error', reason: 'no_access_token' });
  }

  const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });
  const userInfo = userInfoRes.ok
    ? ((await userInfoRes.json()) as { email?: string; name?: string })
    : {};

  const folderId = await ensureDaySyncFolder(tokenJson.access_token);
  const expiresAt = Math.floor(Date.now() / 1000) + (tokenJson.expires_in ?? 3500);

  await saveDriveConnection(env.DB, {
    email: userInfo.email || 'Connected Google Account',
    displayName: userInfo.name || '',
    accessToken: tokenJson.access_token,
    refreshToken: tokenJson.refresh_token || '',
    expiresAt,
    folderId,
  });

  return redirectWith(origin, { drive: 'connected' });
};
