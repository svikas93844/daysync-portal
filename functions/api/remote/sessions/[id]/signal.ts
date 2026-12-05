import type { RemoteIceCandidateItem } from '../../../../../shared/types';
import { errorResponse, jsonResponse } from '../../../../_lib/http';
import { requireRemoteStepUp, updateRemoteSignal } from '../../../../_lib/remote';
import type { Env } from '../../../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env, params }) => {
  const auth = await requireRemoteStepUp(request, env);
  if ('response' in auth) return auth.response;

  const rawId = typeof params.id === 'string' ? params.id : '';
  if (!rawId) return errorResponse('Session ID is required.', 400);

  let body: {
    peerSide?: 'host' | 'controller';
    offerSdp?: string;
    answerSdp?: string;
    iceCandidates?: RemoteIceCandidateItem[];
  };
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  if (body.peerSide !== 'host' && body.peerSide !== 'controller') {
    return errorResponse("peerSide must be 'host' or 'controller'.", 400);
  }

  const updated = await updateRemoteSignal(env.DB, rawId, auth.user, {
    peerSide: body.peerSide,
    offerSdp: body.offerSdp,
    answerSdp: body.answerSdp,
    iceCandidates: body.iceCandidates,
  });

  if (!updated) {
    return errorResponse('Remote session not found or already terminated.', 404);
  }

  return jsonResponse({ session: updated });
};
