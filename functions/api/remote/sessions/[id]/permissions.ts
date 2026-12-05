import type { RemotePermissions } from '../../../../../shared/types';
import { errorResponse, jsonResponse } from '../../../../_lib/http';
import { requireRemoteStepUp, updateRemotePermissions } from '../../../../_lib/remote';
import type { Env } from '../../../../_lib/types';

export const onRequestPatch: PagesFunction<Env> = async ({ request, env, params }) => {
  // Strictly Editor (JERRY) only — Viewers (TOM) receive 403 Forbidden
  const auth = await requireRemoteStepUp(request, env, 'editor');
  if ('response' in auth) return auth.response;

  const rawId = typeof params.id === 'string' ? params.id : '';
  if (!rawId) return errorResponse('Session ID is required.', 400);

  let body: Partial<RemotePermissions>;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const updated = await updateRemotePermissions(env.DB, rawId, auth.user, body);
  if (!updated) {
    return errorResponse('Remote session not found or already terminated.', 404);
  }

  return jsonResponse({ session: updated });
};
