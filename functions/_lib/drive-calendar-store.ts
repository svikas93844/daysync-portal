import { parseDriveUrl } from '../../shared/drive';
import type {
  DailyLog,
  DailyLogInput,
  FileType,
  Presentation,
  PresentationInput,
} from '../../shared/types';
import {
  getAppSetting,
  listDailyLogs as listD1DailyLogs,
  listPresentations as listD1Presentations,
  setAppSetting,
} from './db';
import { ensureDaySyncFolderSafe } from './drive-folder-helper';
import { getValidDriveAccessToken } from './google-drive';
import type { Env } from './types';

export const CALENDAR_DATA_FILENAME = 'daysync-calendar-data.json';

export interface DriveCalendarStoreData {
  version: 1;
  updatedAt: string;
  nextId: number;
  presentations: Presentation[];
  dailyLogs: Record<string, DailyLog>;
}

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

export function filterAndSortPresentations(
  items: Presentation[],
  filters: { month?: string | null; date?: string | null; query?: string | null }
): Presentation[] {
  let out = items.slice();

  if (filters.date) {
    out = out.filter((p) => p.presentationDate === filters.date);
  } else if (filters.month) {
    out = out.filter((p) => p.presentationDate.startsWith(filters.month!));
  }

  if (filters.query && filters.query.trim()) {
    const q = filters.query.trim().toLowerCase();
    out = out.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.topicSummary.toLowerCase().includes(q) ||
        p.speakerNotes.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    );
  }

  out.sort((a, b) => {
    if (a.presentationDate !== b.presentationDate) {
      return a.presentationDate.localeCompare(b.presentationDate);
    }
    return a.id - b.id;
  });

  return out;
}

function resolveUrls(driveUrl: string, preferredFileType?: FileType) {
  const trimmed = driveUrl.trim();
  if (trimmed.startsWith('/sample-decks/')) {
    return {
      driveUrl: trimmed,
      embedUrl: trimmed,
      fileId: '',
      inferredType: 'slides' as FileType,
    };
  }
  const parsed = parseDriveUrl(trimmed, preferredFileType);
  if (!parsed.isValid) {
    throw new Error(parsed.error || 'Invalid Google Drive or presentation URL.');
  }
  return {
    driveUrl: parsed.originalUrl,
    embedUrl: parsed.embedUrl,
    fileId: parsed.fileId,
    inferredType: parsed.inferredFileType,
  };
}

async function findCalendarFileId(
  accessToken: string,
  folderId: string
): Promise<string | null> {
  const queries: string[] = [];
  if (folderId) {
    queries.push(
      `name = '${CALENDAR_DATA_FILENAME}' and '${folderId}' in parents and trashed = false`
    );
  }
  queries.push(`name = '${CALENDAR_DATA_FILENAME}' and trashed = false`);

  for (const q of queries) {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
        q
      )}&fields=files(id,name)&pageSize=1`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!res.ok) continue;
    const json = (await res.json()) as { files?: Array<{ id: string }> };
    if (json.files && json.files.length > 0) {
      return json.files[0].id;
    }
  }
  return null;
}

async function createCalendarFile(
  accessToken: string,
  folderId: string,
  data: DriveCalendarStoreData
): Promise<string> {
  const metadata: Record<string, unknown> = {
    name: CALENDAR_DATA_FILENAME,
    mimeType: 'application/json',
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const boundary = `daysync_json_${crypto.randomUUID().replace(/-/g, '')}`;
  const encoder = new TextEncoder();
  const payloadBytes = encoder.encode(JSON.stringify(data, null, 2));

  const headerPart = encoder.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
      metadata
    )}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n`
  );
  const footerPart = encoder.encode(`\r\n--${boundary}--`);
  const body = concatUint8Arrays([headerPart, payloadBytes, footerPart]);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to create calendar store in Google Drive: ${errText.slice(0, 200)}`);
  }

  const created = (await res.json()) as { id?: string };
  if (!created.id) {
    throw new Error('Google Drive did not return an ID for calendar store.');
  }
  return created.id;
}

async function readCalendarFile(
  accessToken: string,
  fileId: string
): Promise<DriveCalendarStoreData> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to read calendar store from Google Drive: ${errText.slice(0, 200)}`);
  }

  const raw = (await res.json()) as Partial<DriveCalendarStoreData>;
  const presentations = Array.isArray(raw.presentations) ? raw.presentations : [];
  const maxId = presentations.reduce((m, p) => (p.id > m ? p.id : m), 0);
  const dailyLogs =
    raw.dailyLogs && typeof raw.dailyLogs === 'object' && !Array.isArray(raw.dailyLogs)
      ? raw.dailyLogs
      : {};

  return {
    version: 1,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    nextId: typeof raw.nextId === 'number' && raw.nextId > maxId ? raw.nextId : maxId + 1,
    presentations,
    dailyLogs,
  };
}

async function writeCalendarFile(
  accessToken: string,
  fileId: string,
  data: DriveCalendarStoreData
): Promise<void> {
  const nextData: DriveCalendarStoreData = {
    ...data,
    version: 1,
    updatedAt: new Date().toISOString(),
  };

  const res = await fetch(
    `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
      fileId
    )}?uploadType=media`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify(nextData, null, 2),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to save calendar store to Google Drive: ${errText.slice(0, 200)}`);
  }
}

const CALENDAR_FILE_ID_SETTING = 'calendar_drive_file_id';

async function loadOrInitDriveCalendar(
  env: Env
): Promise<{ accessToken: string; fileId: string; data: DriveCalendarStoreData } | null> {
  const valid = await getValidDriveAccessToken(env);
  if (!valid) return null;

  // Fast path: use cached Google Drive file ID in D1 (0.2ms) to skip files.list search
  const cachedFileId = await getAppSetting(env.DB, CALENDAR_FILE_ID_SETTING);
  if (cachedFileId) {
    try {
      const data = await readCalendarFile(valid.accessToken, cachedFileId);
      return { accessToken: valid.accessToken, fileId: cachedFileId, data };
    } catch {
      // Fall through to re-discover or re-create if the file was deleted/moved in Drive
    }
  }

  let folderId = valid.connection.folder_id;
  if (!folderId) {
    folderId = await ensureDaySyncFolderSafe(valid.accessToken, env.DB);
  }

  let fileId = await findCalendarFileId(valid.accessToken, folderId);
  if (fileId) {
    await setAppSetting(env.DB, CALENDAR_FILE_ID_SETTING, fileId);
    const data = await readCalendarFile(valid.accessToken, fileId);
    return { accessToken: valid.accessToken, fileId, data };
  }

  // First-time migration: export existing D1 presentations & daily logs into Google Drive JSON
  const [existingFromD1, existingLogsFromD1] = await Promise.all([
    listD1Presentations(env.DB, {}),
    listD1DailyLogs(env.DB),
  ]);
  const maxId = existingFromD1.reduce((m, p) => (p.id > m ? p.id : m), 0);
  const initialData: DriveCalendarStoreData = {
    version: 1,
    updatedAt: new Date().toISOString(),
    nextId: maxId + 1,
    presentations: existingFromD1,
    dailyLogs: existingLogsFromD1,
  };

  fileId = await createCalendarFile(valid.accessToken, folderId, initialData);
  await setAppSetting(env.DB, CALENDAR_FILE_ID_SETTING, fileId);
  return { accessToken: valid.accessToken, fileId, data: initialData };
}

export async function listPresentationsFromDrive(
  env: Env,
  filters: { month?: string | null; date?: string | null; query?: string | null }
): Promise<{ presentations: Presentation[]; storage: 'google_drive' } | null> {
  const store = await loadOrInitDriveCalendar(env);
  if (!store) return null;
  return {
    presentations: filterAndSortPresentations(store.data.presentations, filters),
    storage: 'google_drive',
  };
}

export async function getPresentationFromDriveById(
  env: Env,
  id: number
): Promise<{ presentation: Presentation | null; storage: 'google_drive' } | null> {
  const store = await loadOrInitDriveCalendar(env);
  if (!store) return null;
  const found = store.data.presentations.find((p) => p.id === id) ?? null;
  return { presentation: found, storage: 'google_drive' };
}

export async function createPresentationInDrive(
  env: Env,
  input: PresentationInput,
  createdBy: string
): Promise<{ presentation: Presentation; storage: 'google_drive' } | null> {
  const store = await loadOrInitDriveCalendar(env);
  if (!store) return null;

  const resolved = resolveUrls(input.driveUrl, input.fileType);
  const nowIso = new Date().toISOString();
  const id = store.data.nextId;

  const newEntry: Presentation = {
    id,
    presentationDate: input.presentationDate,
    title: input.title.trim(),
    topicSummary: input.topicSummary.trim(),
    speakerNotes: input.speakerNotes,
    driveUrl: resolved.driveUrl,
    driveEmbedUrl: resolved.embedUrl,
    driveFileId: resolved.fileId,
    fileType: input.fileType || resolved.inferredType,
    status: input.status || 'planned',
    durationMinutes: typeof input.durationMinutes === 'number' ? input.durationMinutes : 30,
    tags: Array.isArray(input.tags) ? input.tags : [],
    createdBy,
    createdAt: nowIso,
    updatedAt: nowIso,
    links: (input.links ?? [])
      .filter((l) => l.label?.trim() && l.url?.trim())
      .map((l, idx) => ({
        id: idx + 1,
        label: l.label.trim(),
        url: l.url.trim(),
        linkType: l.linkType || 'external',
        relatedDate: l.relatedDate || null,
        sortOrder: idx,
      })),
  };

  store.data.presentations.push(newEntry);
  store.data.nextId = id + 1;
  await writeCalendarFile(store.accessToken, store.fileId, store.data);

  return { presentation: newEntry, storage: 'google_drive' };
}

export async function updatePresentationInDrive(
  env: Env,
  id: number,
  input: PresentationInput
): Promise<{ presentation: Presentation | null; storage: 'google_drive' } | null> {
  const store = await loadOrInitDriveCalendar(env);
  if (!store) return null;

  const idx = store.data.presentations.findIndex((p) => p.id === id);
  if (idx === -1) {
    return { presentation: null, storage: 'google_drive' };
  }

  const prev = store.data.presentations[idx];
  const resolved = resolveUrls(input.driveUrl, input.fileType);
  const updated: Presentation = {
    ...prev,
    presentationDate: input.presentationDate,
    title: input.title.trim(),
    topicSummary: input.topicSummary.trim(),
    speakerNotes: input.speakerNotes,
    driveUrl: resolved.driveUrl,
    driveEmbedUrl: resolved.embedUrl,
    driveFileId: resolved.fileId,
    fileType: input.fileType || resolved.inferredType,
    status: input.status || prev.status || 'planned',
    durationMinutes:
      typeof input.durationMinutes === 'number'
        ? input.durationMinutes
        : prev.durationMinutes ?? 30,
    tags: Array.isArray(input.tags) ? input.tags : [],
    updatedAt: new Date().toISOString(),
    links: (input.links ?? [])
      .filter((l) => l.label?.trim() && l.url?.trim())
      .map((l, i) => ({
        id: i + 1,
        label: l.label.trim(),
        url: l.url.trim(),
        linkType: l.linkType || 'external',
        relatedDate: l.relatedDate || null,
        sortOrder: i,
      })),
  };

  store.data.presentations[idx] = updated;
  await writeCalendarFile(store.accessToken, store.fileId, store.data);

  return { presentation: updated, storage: 'google_drive' };
}

export async function deletePresentationInDrive(
  env: Env,
  id: number
): Promise<{ deleted: boolean; storage: 'google_drive' } | null> {
  const store = await loadOrInitDriveCalendar(env);
  if (!store) return null;

  const before = store.data.presentations.length;
  store.data.presentations = store.data.presentations.filter((p) => p.id !== id);
  if (store.data.presentations.length === before) {
    return { deleted: false, storage: 'google_drive' };
  }

  await writeCalendarFile(store.accessToken, store.fileId, store.data);
  return { deleted: true, storage: 'google_drive' };
}

export async function listDailyLogsFromDrive(
  env: Env
): Promise<{ dailyLogs: Record<string, DailyLog>; storage: 'google_drive' } | null> {
  const store = await loadOrInitDriveCalendar(env);
  if (!store) return null;
  return { dailyLogs: store.data.dailyLogs ?? {}, storage: 'google_drive' };
}

export async function upsertDailyLogInDrive(
  env: Env,
  input: DailyLogInput
): Promise<{ dailyLog: DailyLog; storage: 'google_drive' } | null> {
  const store = await loadOrInitDriveCalendar(env);
  if (!store) return null;

  const nextLog: DailyLog = {
    date: input.date,
    focusGoal: (input.focusGoal ?? '').trim(),
    reflection: input.reflection ?? '',
    studyMinutes: Math.max(0, Math.round(input.studyMinutes || 0)),
    tasks: Array.isArray(input.tasks) ? input.tasks : [],
    updatedAt: new Date().toISOString(),
  };

  store.data.dailyLogs = {
    ...(store.data.dailyLogs ?? {}),
    [input.date]: nextLog,
  };

  await writeCalendarFile(store.accessToken, store.fileId, store.data);
  return { dailyLog: nextLog, storage: 'google_drive' };
}
