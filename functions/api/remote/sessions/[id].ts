import { errorResponse, jsonResponse } from '../../../_lib/http';
import { getRemoteSessionByIdOrCode, requireRemoteStepUp } from '../../../_lib/remote';
import type { Env } from '../../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) => {
  const auth = await requireRemoteStepUp(request, env);
  if ('response' in auth) return auth.response;

  const rawId = typeof params.id === 'string' ? params.id : '';
  if (!rawId) return errorResponse('Session ID or code is required.', 400);

  const session = await getRemoteSessionByIdOrCode(env.DB, rawId);
  if (!session) return errorResponse('Remote session not found or expired.', 404);

  return jsonResponse({ session });
};
