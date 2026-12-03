import { setAppSetting } from '../../_lib/db';
import { errorResponse, jsonResponse, requireAuth } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env, 'editor');
  if ('response' in auth) return auth.response;

  let body: { clientId?: string; clientSecret?: string };
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const clientId = body.clientId?.trim() ?? '';
  const clientSecret = body.clientSecret?.trim() ?? '';

  if (!clientId || !clientSecret) {
    return errorResponse('Both Google OAuth Client ID and Client Secret are required.', 400);
  }

  await Promise.all([
    setAppSetting(env.DB, 'google_client_id', clientId),
    setAppSetting(env.DB, 'google_client_secret', clientSecret),
  ]);

  return jsonResponse({ ok: true });
};
