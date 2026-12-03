import { deleteDriveConnection, setAppSetting } from '../../_lib/db';
import { jsonResponse, requireAuth } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env, 'editor');
  if ('response' in auth) return auth.response;

  await Promise.all([
    deleteDriveConnection(env.DB),
    setAppSetting(env.DB, 'calendar_drive_file_id', ''),
  ]);
  return jsonResponse({ ok: true });
};
