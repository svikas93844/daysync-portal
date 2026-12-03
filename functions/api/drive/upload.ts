import {
  ensureDaySyncFolder,
  getValidDriveAccessToken,
  mapDriveApiFile,
  setAnyoneReaderPermission,
} from '../../_lib/google-drive';
import { errorResponse, jsonResponse, requireAuth } from '../../_lib/http';
import type { Env } from '../../_lib/types';

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env, 'editor');
  if ('response' in auth) return auth.response;

  const valid = await getValidDriveAccessToken(env);
  if (!valid) {
    return errorResponse('Google Drive is not connected. Please link your Google Drive first.', 401);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse('Expected multipart/form-data upload.', 400);
  }

  const fileEntry = form.get('file');
  if (!(fileEntry instanceof File)) {
    return errorResponse('Please select a file to upload.', 400);
  }

  const customName = (form.get('name')?.toString() || '').trim();
  const fileName = customName || fileEntry.name || 'presentation-file';
  const mimeType = fileEntry.type || 'application/octet-stream';
  const sharePublic = form.get('sharePublic')?.toString() !== 'false';
  const useDaySyncFolder = form.get('useFolder')?.toString() !== 'false';

  let folderId = valid.connection.folder_id;
  if (useDaySyncFolder && !folderId) {
    folderId = await ensureDaySyncFolder(valid.accessToken);
  }

  const metadata: Record<string, unknown> = {
    name: fileName,
  };
  if (useDaySyncFolder && folderId) {
    metadata.parents = [folderId];
  }

  const boundary = `daysync_${crypto.randomUUID().replace(/-/g, '')}`;
  const encoder = new TextEncoder();
  const fileBytes = new Uint8Array(await fileEntry.arrayBuffer());

  const headerPart = encoder.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
      metadata
    )}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`
  );
  const footerPart = encoder.encode(`\r\n--${boundary}--`);
  const multipartBody = concatUint8Arrays([headerPart, fileBytes, footerPart]);

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,shared',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${valid.accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    return errorResponse(`Google Drive upload failed: ${errText.slice(0, 200)}`, 502);
  }

  const uploaded = (await uploadRes.json()) as {
    id: string;
    name: string;
    mimeType: string;
    size?: string;
    modifiedTime?: string;
    webViewLink?: string;
    shared?: boolean;
  };

  let shared = Boolean(uploaded.shared);
  if (sharePublic) {
    const permOk = await setAnyoneReaderPermission(valid.accessToken, uploaded.id, true);
    if (permOk) shared = true;
  }

  return jsonResponse({
    file: mapDriveApiFile({ ...uploaded, shared }),
  }, 201);
};
