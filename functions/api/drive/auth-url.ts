import { signToken } from '../../_lib/crypto';
import { getGoogleOAuthConfig, getRedirectUri } from '../../_lib/google-drive';
import { errorResponse, getSessionSecret, jsonResponse, requireAuth } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env, 'editor');
  if ('response' in auth) return auth.response;

  const oauth = await getGoogleOAuthConfig(env);
  if (!oauth.clientId || !oauth.clientSecret) {
    return errorResponse(
      'Google OAuth credentials are not configured yet. Add Client ID and Client Secret first.',
      400
    );
  }

  const state = await signToken(
    { userId: auth.user.id, purpose: 'google_drive_oauth' },
    getSessionSecret(env),
    600
  );

  const params = new URLSearchParams({
    client_id: oauth.clientId,
    redirect_uri: getRedirectUri(request.url),
    response_type: 'code',
    scope: [
      'https://www.googleapis.com/auth/drive',
      'https://www.googleapis.com/auth/gmail.send',
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/userinfo.profile',
    ].join(' '),
    access_type: 'offline',
    prompt: 'consent',
    state,
  });

  return jsonResponse({
    url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
  });
};
