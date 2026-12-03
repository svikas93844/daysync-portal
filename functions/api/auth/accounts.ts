import { listAccountSummaries } from '../../_lib/db';
import { jsonResponse, requireAuth } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env, 'editor');
  if ('response' in auth) return auth.response;

  const accounts = await listAccountSummaries(env.DB);
  return jsonResponse({ accounts });
};
