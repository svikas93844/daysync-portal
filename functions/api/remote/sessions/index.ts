import type { RemotePermissions } from '../../../../shared/types';
import { errorResponse, jsonResponse } from '../../../_lib/http';
import {
  createRemoteSession,
  listActiveRemoteSessions,
  listRemoteAuditLogs,
  requireRemoteStepUp,
} from '../../../_lib/remote';
import type { Env } from '../../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireRemoteStepUp(request, env);
  if ('response' in auth) return auth.response;

  const [sessions, auditLogs] = await Promise.all([
    listActiveRemoteSessions(env.DB),
    auth.user.role === 'editor' ? listRemoteAuditLogs(env.DB, 40) : Promise.resolve([]),
  ]);

  return jsonResponse({ sessions, auditLogs });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  // Strictly Editor (JERRY) can click Share This PC to host a workstation session
  const auth = await requireRemoteStepUp(request, env, 'editor');
  if ('response' in auth) return auth.response;

  let body: { offerSdp?: string; permissions?: Partial<RemotePermissions> } = {};
  try {
    body = await request.json();
  } catch {
    // Allow empty JSON body when host creates session before SDP offer
  }

  try {
    const session = await createRemoteSession(
      env.DB,
      auth.user,
      body.offerSdp ?? null,
      body.permissions ?? null
    );
    return jsonResponse({ session }, 201);
  } catch (err) {
    return errorResponse(
      err instanceof Error ? err.message : 'Failed to create remote session.',
      500
    );
  }
};
