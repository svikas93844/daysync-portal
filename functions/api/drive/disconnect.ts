import { deleteDriveConnection } from '../../_lib/db';
import { jsonResponse, requireAuth } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env, 'editor');
  if ('response' in auth) return auth.response;

  await deleteDriveConnection(env.DB);
  return jsonResponse({ ok: true });
};
