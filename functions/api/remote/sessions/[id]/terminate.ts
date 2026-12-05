import { errorResponse, jsonResponse } from '../../../../_lib/http';
import {
  getRemoteSessionByIdOrCode,
  requireRemoteStepUp,
  terminateRemoteSession,
} from '../../../../_lib/remote';
import type { Env } from '../../../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env, params }) => {
  const auth = await requireRemoteStepUp(request, env);
  if ('response' in auth) return auth.response;

  const rawId = typeof params.id === 'string' ? params.id : '';
  if (!rawId) return errorResponse('Session ID is required.', 400);

  const existing = await getRemoteSessionByIdOrCode(env.DB, rawId);
  if (!existing) return errorResponse('Remote session not found.', 404);

  const isHost = existing.hostUsername.toLowerCase() === auth.user.username.toLowerCase();
  if (auth.user.role !== 'editor' && !isHost) {
    return errorResponse('Only the host or JERRY (Editor) can terminate this session.', 403);
  }

  const terminated = await terminateRemoteSession(
    env.DB,
    existing.id,
    auth.user,
    `Terminated by ${auth.user.username} (${auth.user.role})`
  );

  return jsonResponse({ session: terminated });
};
