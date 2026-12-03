import type { DriveFileItem, FileType } from '../../shared/types';
import {
  getAppSetting,
  getDriveConnection,
  updateDriveAccessToken,
  type DbDriveTokenRow,
} from './db';
import type { Env } from './types';

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  configuredVia: 'env' | 'db' | 'none';
}

export async function getGoogleOAuthConfig(env: Env): Promise<GoogleOAuthConfig> {
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    return {
      clientId: env.GOOGLE_CLIENT_ID.trim(),
      clientSecret: env.GOOGLE_CLIENT_SECRET.trim(),
      configuredVia: 'env',
    };
  }

  const [dbId, dbSecret] = await Promise.all([
    getAppSetting(env.DB, 'google_client_id'),
    getAppSetting(env.DB, 'google_client_secret'),
  ]);

  if (dbId && dbSecret) {
    return {
      clientId: dbId.trim(),
      clientSecret: dbSecret.trim(),
      configuredVia: 'db',
    };
  }

  return {
    clientId: '',
    clientSecret: '',
    configuredVia: 'none',
  };
}

export function getRedirectUri(requestUrl: string): string {
  const url = new URL(requestUrl);
  return `${url.origin}/api/drive/callback`;
}

export function inferFileTypeFromMime(mimeType: string, name: string): FileType {
  const lower = name.toLowerCase();
  if (mimeType === 'application/vnd.google-apps.presentation') return 'slides';
  if (mimeType === 'application/vnd.google-apps.document') return 'doc';
  if (mimeType === 'application/vnd.google-apps.spreadsheet') return 'sheet';
  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) return 'pdf';
  if (
    mimeType.includes('presentation') ||
    mimeType.includes('powerpoint') ||
    lower.endsWith('.ppt') ||
    lower.endsWith('.pptx') ||
    lower.endsWith('.key')
  ) {
    return 'pptx';
  }
  if (mimeType.includes('word') || lower.endsWith('.doc') || lower.endsWith('.docx')) {
    return 'doc';
  }
  if (mimeType.includes('sheet') || mimeType.includes('excel') || lower.endsWith('.xlsx')) {
    return 'sheet';
  }
  return 'other';
}

export function buildDriveEmbedFromMime(fileId: string, mimeType: string): {
  viewUrl: string;
  embedUrl: string;
} {
  if (mimeType === 'application/vnd.google-apps.presentation') {
    return {
      viewUrl: `https://docs.google.com/presentation/d/${fileId}/edit`,
      embedUrl: `https://docs.google.com/presentation/d/${fileId}/preview`,
    };
  }
  if (mimeType === 'application/vnd.google-apps.document') {
    return {
      viewUrl: `https://docs.google.com/document/d/${fileId}/view`,
      embedUrl: `https://docs.google.com/document/d/${fileId}/preview`,
    };
  }
  if (mimeType === 'application/vnd.google-apps.spreadsheet') {
    return {
      viewUrl: `https://docs.google.com/spreadsheets/d/${fileId}/view`,
      embedUrl: `https://docs.google.com/spreadsheets/d/${fileId}/preview`,
    };
  }
  return {
    viewUrl: `https://drive.google.com/file/d/${fileId}/view`,
    embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
  };
}

export async function getValidDriveAccessToken(
  env: Env
): Promise<{ accessToken: string; connection: DbDriveTokenRow } | null> {
  const conn = await getDriveConnection(env.DB);
  if (!conn) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (conn.expires_at > nowSec + 60) {
    return { accessToken: conn.access_token, connection: conn };
  }

  if (!conn.refresh_token) return null;
  const oauth = await getGoogleOAuthConfig(env);
  if (!oauth.clientId || !oauth.clientSecret) return null;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: oauth.clientId,
      client_secret: oauth.clientSecret,
      refresh_token: conn.refresh_token,
      grant_type: 'refresh_token',
    }),
  });

  if (!res.ok) {
    return null;
  }

  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!data.access_token) return null;

  const expiresAt = nowSec + (data.expires_in ?? 3500);
  await updateDriveAccessToken(env.DB, data.access_token, expiresAt);

  return {
    accessToken: data.access_token,
    connection: { ...conn, access_token: data.access_token, expires_at: expiresAt },
  };
}

export async function ensureDaySyncFolder(accessToken: string): Promise<string> {
  const q = encodeURIComponent(
    "name = 'DaySync Presentations' and mimeType = 'application/vnd.google-apps.folder' and trashed = false"
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=1`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (searchRes.ok) {
    const searchJson = (await searchRes.json()) as {
      files?: Array<{ id: string; name: string }>;
    };
    if (searchJson.files && searchJson.files.length > 0) {
      return searchJson.files[0].id;
    }
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: 'DaySync Presentations',
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });

  if (!createRes.ok) return '';
  const created = (await createRes.json()) as { id?: string };
  return created.id ?? '';
}

export async function setAnyoneReaderPermission(
  accessToken: string,
  fileId: string,
  makePublic: boolean
): Promise<boolean> {
  if (makePublic) {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          role: 'reader',
          type: 'anyone',
        }),
      }
    );
    return res.ok;
  }

  const listRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions?fields=permissions(id,type)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!listRes.ok) return false;
  const listJson = (await listRes.json()) as {
    permissions?: Array<{ id: string; type: string }>;
  };
  const anyonePerm = listJson.permissions?.find((p) => p.type === 'anyone');
  if (!anyonePerm) return true;

  const delRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions/${encodeURIComponent(anyonePerm.id)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  return delRes.ok;
}

export function mapDriveApiFile(raw: {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  shared?: boolean;
}): DriveFileItem {
  const { viewUrl, embedUrl } = buildDriveEmbedFromMime(raw.id, raw.mimeType);
  const isNativeGoogleApp = raw.mimeType.startsWith('application/vnd.google-apps.');
  return {
    id: raw.id,
    name: raw.name,
    mimeType: raw.mimeType,
    size: Number(raw.size ?? 0),
    modifiedTime: raw.modifiedTime ?? '',
    webViewLink: isNativeGoogleApp ? raw.webViewLink || viewUrl : viewUrl,
    embedUrl,
    inferredFileType: inferFileTypeFromMime(raw.mimeType, raw.name),
    shared: Boolean(raw.shared),
  };
}
