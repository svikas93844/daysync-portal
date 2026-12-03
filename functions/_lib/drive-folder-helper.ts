import { ensureDaySyncFolder } from './google-drive';

export async function ensureDaySyncFolderSafe(
  accessToken: string,
  db: D1Database
): Promise<string> {
  const folderId = await ensureDaySyncFolder(accessToken);
  if (folderId) {
    await db
      .prepare(`UPDATE google_drive_tokens SET folder_id = ?, updated_at = datetime('now') WHERE id = 1`)
      .bind(folderId)
      .run();
  }
  return folderId;
}
