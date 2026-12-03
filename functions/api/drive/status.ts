import type { DriveStatusResponse } from '../../../shared/types';
import { getDriveConnection } from '../../_lib/db';
import { getGoogleOAuthConfig, getRedirectUri } from '../../_lib/google-drive';
import { jsonResponse, requireAuth } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env, 'editor');
  if ('response' in auth) return auth.response;

  const [oauth, conn] = await Promise.all([
    getGoogleOAuthConfig(env),
    getDriveConnection(env.DB),
  ]);

  const payload: DriveStatusResponse = {
    oauthConfigured: Boolean(oauth.clientId && oauth.clientSecret),
    configuredVia: oauth.configuredVia,
    connected: Boolean(conn),
    email: conn?.email,
    displayName: conn?.display_name,
    folderId: conn?.folder_id,
    redirectUri: getRedirectUri(request.url),
  };

  return jsonResponse(payload);
};
