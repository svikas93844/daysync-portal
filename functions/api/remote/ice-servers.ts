import { jsonResponse } from '../../_lib/http';
import { requireRemoteStepUp } from '../../_lib/remote';
import type { Env } from '../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireRemoteStepUp(request, env);
  if ('response' in auth) return auth.response;

  const iceServers: Array<{
    urls: string | string[];
    username?: string;
    credential?: string;
  }> = [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:stun2.l.google.com:19302',
      ],
    },
  ];

  if (env.TURN_URL) {
    iceServers.push({
      urls: env.TURN_URL,
      ...(env.TURN_USERNAME ? { username: env.TURN_USERNAME } : {}),
      ...(env.TURN_CREDENTIAL ? { credential: env.TURN_CREDENTIAL } : {}),
    });
  }

  return jsonResponse({ iceServers });
};
