import { getValidDriveAccessToken, mapDriveApiFile } from '../../../_lib/google-drive';
import { errorResponse, jsonResponse, requireAuth } from '../../../_lib/http';
import type { Env } from '../../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env, 'editor');
  if ('response' in auth) return auth.response;

  const valid = await getValidDriveAccessToken(env);
  if (!valid) {
    return errorResponse('Google Drive is not connected or token expired. Reconnect Drive.', 401);
  }

  const reqUrl = new URL(request.url);
  const scope = reqUrl.searchParams.get('scope') || 'all';
  const search = reqUrl.searchParams.get('q')?.trim() || '';

  const filters: string[] = [
    'trashed = false',
    "mimeType != 'application/vnd.google-apps.folder'",
  ];

  if (scope === 'folder' && valid.connection.folder_id) {
    filters.push(`'${valid.connection.folder_id}' in parents`);
  }

  if (search) {
    const escaped = search.replace(/'/g, "\\'");
    filters.push(`name contains '${escaped}'`);
  }

  const params = new URLSearchParams({
    q: filters.join(' and '),
    orderBy: 'modifiedTime desc',
    pageSize: '50',
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink,shared)',
  });

  const driveRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${valid.accessToken}` },
    }
  );

  if (!driveRes.ok) {
    const errText = await driveRes.text();
    return errorResponse(`Google Drive list failed: ${errText.slice(0, 200)}`, 502);
  }

  const data = (await driveRes.json()) as {
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      size?: string;
      modifiedTime?: string;
      webViewLink?: string;
      shared?: boolean;
    }>;
  };

  return jsonResponse({
    files: (data.files ?? []).map(mapDriveApiFile),
    folderId: valid.connection.folder_id,
  });
};
