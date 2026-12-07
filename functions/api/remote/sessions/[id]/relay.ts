import { errorResponse, jsonResponse } from '../../../../_lib/http';
import { exchangeRemoteRelay, requireRemoteStepUp } from '../../../../_lib/remote';
import type { Env } from '../../../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env, params }) => {
  const auth = await requireRemoteStepUp(request, env);
  if ('response' in auth) return auth.response;

  const rawId = typeof params.id === 'string' ? params.id : '';
  if (!rawId) return errorResponse('Session ID is required.', 400);

  let body: {
    peerSide?: 'host' | 'controller';
    frameData?: string | null;
    companionLinked?: boolean;
    requestRelay?: boolean;
    afterFrameSeq?: number;
    afterEventId?: number;
    outgoingEvents?: Array<Record<string, unknown>>;
  };
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  if (body.peerSide !== 'host' && body.peerSide !== 'controller') {
    return errorResponse("peerSide must be 'host' or 'controller'.", 400);
  }
  if (body.peerSide === 'host' && auth.user.role !== 'editor') {
    return errorResponse('Only Editor can publish host relay frames.', 403);
  }

  const res = await exchangeRemoteRelay(env.DB, rawId, auth.user, {
    peerSide: body.peerSide,
    frameData: body.frameData,
    companionLinked: body.companionLinked,
    requestRelay: body.requestRelay,
    afterFrameSeq: body.afterFrameSeq,
    afterEventId: body.afterEventId,
    outgoingEvents: body.outgoingEvents,
  });

  if (!res) {
    return errorResponse('Remote session not found or already terminated.', 404);
  }

  return jsonResponse(res);
};
