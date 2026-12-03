import type { AuthStatusResponse } from '../../../shared/types';
import { buildOtpAuthUri } from '../../_lib/crypto';
import {
  getAppName,
  getOtpGmailTarget,
  getPreAuthUser,
  getSessionUser,
  jsonResponse,
} from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const sessionUser = await getSessionUser(request, env);
  if (sessionUser) {
    const payload: AuthStatusResponse = {
      stage: 'authenticated',
      user: sessionUser,
    };
    return jsonResponse(payload);
  }

  const preAuthUser = await getPreAuthUser(request, env);
  if (preAuthUser) {
    const issuer = getAppName(env);
    const payload: AuthStatusResponse = {
      stage: 'totp_pending',
      gmailOtpTarget: getOtpGmailTarget(env),
      user: {
        id: preAuthUser.id,
        username: preAuthUser.username,
        displayName: preAuthUser.display_name,
        role: preAuthUser.role,
        totpEnabled: preAuthUser.totp_enabled === 1,
      },
      ...(preAuthUser.totp_enabled === 0
        ? {
            enrollment: {
              required: true,
              otpauthUri: buildOtpAuthUri(issuer, preAuthUser.username, preAuthUser.totp_secret),
              secret: preAuthUser.totp_secret,
              issuer,
              accountName: preAuthUser.username,
            },
          }
        : {}),
    };
    return jsonResponse(payload);
  }

  return jsonResponse({ stage: 'unauthenticated' } satisfies AuthStatusResponse);
};
