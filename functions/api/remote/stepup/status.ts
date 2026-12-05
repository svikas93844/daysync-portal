import type { RemoteStepUpStatusResponse } from '../../../../shared/types';
import { getOtpGmailTarget, jsonResponse, requireAuth } from '../../../_lib/http';
import { getStepUpInfo } from '../../../_lib/remote';
import type { Env } from '../../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const stepUp = await getStepUpInfo(request, env, auth.user.id);
  const payload: RemoteStepUpStatusResponse = {
    verified: stepUp.verified,
    expiresAt: stepUp.expiresAt,
    gmailOtpTarget: getOtpGmailTarget(env),
    totpEnabled: auth.user.totpEnabled,
  };
  return jsonResponse(payload);
};
