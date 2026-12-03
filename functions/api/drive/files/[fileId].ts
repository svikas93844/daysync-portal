import {
  getValidDriveAccessToken,
  mapDriveApiFile,
  setAnyoneReaderPermission,
} from '../../../_lib/google-drive';
import { errorResponse, jsonResponse, requireAuth } from '../../../_lib/http';
import type { Env } from '../../../_lib/types';

function getFileId(raw: string | string[] | undefined): string | null {
  if (typeof raw !== 'string' || !/^[a-zA-Z0-9_-]{8,}$/.test(raw)) return null;
  return raw;
}

export const onRequestPatch: PagesFunction<Env> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, 'editor');
  if ('response' in auth) return auth.response;

  const fileId = getFileId(params.fileId);
  if (!fileId) return errorResponse('Invalid Google Drive file ID.', 400);

  const valid = await getValidDriveAccessToken(env);
  if (!valid) {
    return errorResponse('Google Drive is not connected.', 401);
  }

  const contentType = request.headers.get('Content-Type') || '';

  // Case 1: Multipart upload to replace existing Drive file contents (and/or rename)
  if (contentType.includes('multipart/form-data')) {
    const form = await request.formData();
    const replacementFile = form.get('file');
    const newName = form.get('name')?.toString().trim();

    if (newName) {
      const metaRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${valid.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ name: newName }),
        }
      );
      if (!metaRes.ok) {
        return errorResponse('Failed to update file name on Google Drive.', 502);
      }
    }

    if (replacementFile instanceof File) {
      const bytes = await replacementFile.arrayBuffer();
      const mediaRes = await fetch(
        `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
          fileId
        )}?uploadType=media&fields=id,name,mimeType,size,modifiedTime,webViewLink,shared`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${valid.accessToken}`,
            'Content-Type': replacementFile.type || 'application/octet-stream',
          },
          body: bytes,
        }
      );
      if (!mediaRes.ok) {
        const errText = await mediaRes.text();
        return errorResponse(`Failed to replace file content: ${errText.slice(0, 200)}`, 502);
      }
      const updated = (await mediaRes.json()) as {
        id: string;
        name: string;
        mimeType: string;
        size?: string;
        modifiedTime?: string;
        webViewLink?: string;
        shared?: boolean;
      };
      return jsonResponse({ file: mapDriveApiFile(updated) });
    }
  }

  // Case 2: JSON metadata / sharing permission update
  let body: { name?: string; sharePublic?: boolean };
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid request body.', 400);
  }

  if (typeof body.name === 'string' && body.name.trim()) {
    const patchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${valid.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: body.name.trim() }),
      }
    );
    if (!patchRes.ok) {
      return errorResponse('Failed to rename file on Google Drive.', 502);
    }
  }

  if (typeof body.sharePublic === 'boolean') {
    await setAnyoneReaderPermission(valid.accessToken, fileId, body.sharePublic);
  }

  const getRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?fields=id,name,mimeType,size,modifiedTime,webViewLink,shared`,
    {
      headers: { Authorization: `Bearer ${valid.accessToken}` },
    }
  );
  if (!getRes.ok) {
    return errorResponse('Updated file, but failed to fetch latest metadata.', 502);
  }

  const latest = (await getRes.json()) as {
    id: string;
    name: string;
    mimeType: string;
    size?: string;
    modifiedTime?: string;
    webViewLink?: string;
    shared?: boolean;
  };
  return jsonResponse({ file: mapDriveApiFile(latest) });
};

export const onRequestDelete: PagesFunction<Env> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, 'editor');
  if ('response' in auth) return auth.response;

  const fileId = getFileId(params.fileId);
  if (!fileId) return errorResponse('Invalid Google Drive file ID.', 400);

  const valid = await getValidDriveAccessToken(env);
  if (!valid) {
    return errorResponse('Google Drive is not connected.', 401);
  }

  const delRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${valid.accessToken}` },
    }
  );

  if (!delRes.ok && delRes.status !== 204) {
    const errText = await delRes.text();
    return errorResponse(`Google Drive delete failed: ${errText.slice(0, 200)}`, 502);
  }

  return jsonResponse({ ok: true, deletedId: fileId });
};
