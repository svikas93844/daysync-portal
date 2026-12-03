import type {
  DailyLog,
  DailyLogInput,
  DailyTask,
  FileType,
  LinkType,
  Presentation,
  PresentationInput,
  PresentationLink,
  PresentationStatus,
  UserRole,
} from '../../shared/types';
import { parseDriveUrl } from '../../shared/drive';
import { generateBase32Secret, hashPassword } from './crypto';

export interface DbUserRow {
  id: number;
  username: string;
  display_name: string;
  password_hash: string;
  role: UserRole;
  totp_secret: string;
  totp_enabled: number;
  created_at: string;
  updated_at: string;
}

interface DbPresentationRow {
  id: number;
  presentation_date: string;
  title: string;
  topic_summary: string;
  speaker_notes: string;
  drive_url: string;
  drive_embed_url: string;
  drive_file_id: string;
  file_type: FileType;
  status?: PresentationStatus;
  duration_minutes?: number;
  tags: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface DbLinkRow {
  id: number;
  presentation_id: number;
  label: string;
  url: string;
  link_type: LinkType;
  related_date: string | null;
  sort_order: number;
}

let bootstrapPromise: Promise<void> | null = null;

function formatDateOffset(baseDate: Date, offsetDays: number): string {
  const d = new Date(baseDate.getTime());
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export async function ensureDatabaseBootstrapped(db: D1Database): Promise<void> {
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            display_name TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK (role IN ('editor', 'viewer')),
            totp_secret TEXT NOT NULL,
            totp_enabled INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          )`
        )
        .run();

      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS presentations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            presentation_date TEXT NOT NULL,
            title TEXT NOT NULL,
            topic_summary TEXT NOT NULL DEFAULT '',
            speaker_notes TEXT NOT NULL DEFAULT '',
            drive_url TEXT NOT NULL,
            drive_embed_url TEXT NOT NULL,
            drive_file_id TEXT NOT NULL DEFAULT '',
            file_type TEXT NOT NULL DEFAULT 'pptx' CHECK (file_type IN ('pptx', 'pdf', 'doc', 'slides', 'sheet', 'other')),
            tags TEXT NOT NULL DEFAULT '[]',
            created_by TEXT NOT NULL DEFAULT 'editor',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          )`
        )
        .run();

      await db
        .prepare(
          `CREATE INDEX IF NOT EXISTS idx_presentations_date ON presentations(presentation_date)`
        )
        .run();

      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS presentation_links (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            presentation_id INTEGER NOT NULL REFERENCES presentations(id) ON DELETE CASCADE,
            label TEXT NOT NULL,
            url TEXT NOT NULL,
            link_type TEXT NOT NULL DEFAULT 'external' CHECK (link_type IN ('related_topic', 'external', 'docs', 'repo')),
            related_date TEXT,
            sort_order INTEGER NOT NULL DEFAULT 0
          )`
        )
        .run();

      await db
        .prepare(
          `CREATE INDEX IF NOT EXISTS idx_presentation_links_pid ON presentation_links(presentation_id)`
        )
        .run();

      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS app_settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          )`
        )
        .run();

      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS google_drive_tokens (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            email TEXT NOT NULL,
            display_name TEXT NOT NULL DEFAULT '',
            access_token TEXT NOT NULL,
            refresh_token TEXT NOT NULL,
            expires_at INTEGER NOT NULL,
            folder_id TEXT NOT NULL DEFAULT '',
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          )`
        )
        .run();

      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS daily_logs (
            log_date TEXT PRIMARY KEY,
            focus_goal TEXT NOT NULL DEFAULT '',
            reflection TEXT NOT NULL DEFAULT '',
            study_minutes INTEGER NOT NULL DEFAULT 0,
            tasks TEXT NOT NULL DEFAULT '[]',
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          )`
        )
        .run();

      // Ensure status and duration_minutes columns exist on presentations
      const { results: cols } = await db
        .prepare(`PRAGMA table_info(presentations)`)
        .all<{ name: string }>();
      const colNames = new Set((cols ?? []).map((c) => c.name));
      if (!colNames.has('status')) {
        await db
          .prepare(`ALTER TABLE presentations ADD COLUMN status TEXT NOT NULL DEFAULT 'presented'`)
          .run();
      }
      if (!colNames.has('duration_minutes')) {
        await db
          .prepare(`ALTER TABLE presentations ADD COLUMN duration_minutes INTEGER NOT NULL DEFAULT 30`)
          .run();
      }

      const existing = await db
        .prepare(`SELECT COUNT(*) AS count FROM users`)
        .first<{ count: number }>();

      if (!existing || existing.count === 0) {
        const [editorHash, viewerHash] = await Promise.all([
          hashPassword('Editor@2026!'),
          hashPassword('Viewer@2026!'),
        ]);

        await db
          .prepare(
            `INSERT INTO users (username, display_name, password_hash, role, totp_secret, totp_enabled)
             VALUES (?, ?, ?, 'editor', ?, 0)`
          )
          .bind('JERRY', 'JERRY (Editor)', editorHash, generateBase32Secret())
          .run();

        await db
          .prepare(
            `INSERT INTO users (username, display_name, password_hash, role, totp_secret, totp_enabled)
             VALUES (?, ?, ?, 'viewer', ?, 0)`
          )
          .bind('TOM', 'TOM (Viewer)', viewerHash, generateBase32Secret())
          .run();
      } else {
        // Migrate legacy 'editor' / 'viewer' usernames to 'JERRY' / 'TOM' while preserving secrets & passwords
        await db
          .prepare(
            `UPDATE users
             SET username = 'JERRY', display_name = 'JERRY (Editor)', updated_at = datetime('now')
             WHERE lower(username) = 'editor'
               AND NOT EXISTS (SELECT 1 FROM users WHERE lower(username) = 'jerry')`
          )
          .run();
        await db
          .prepare(
            `UPDATE users
             SET username = 'TOM', display_name = 'TOM (Viewer)', updated_at = datetime('now')
             WHERE lower(username) = 'viewer'
               AND NOT EXISTS (SELECT 1 FROM users WHERE lower(username) = 'tom')`
          )
          .run();
      }

      const existingPresentations = await db
        .prepare(`SELECT COUNT(*) AS count FROM presentations`)
        .first<{ count: number }>();

      if (!existingPresentations || existingPresentations.count === 0) {
        await seedInitialPresentations(db);
      } else {
        // Fix any existing uploaded PPTX/Office entries that mistakenly used docs.google.com/presentation/.../preview
        await db
          .prepare(
            `UPDATE presentations
             SET drive_embed_url = 'https://drive.google.com/file/d/' || drive_file_id || '/preview',
                 updated_at = datetime('now')
             WHERE drive_file_id != ''
               AND drive_embed_url LIKE 'https://docs.google.com/presentation/d/%/preview'
               AND (file_type IN ('pptx', 'pdf', 'other') OR drive_url LIKE '%usp=drivesdk%' OR drive_url LIKE '%rtpof=true%')`
          )
          .run();
      }
    })().catch((err) => {
      bootstrapPromise = null;
      throw err;
    });
  }
  return bootstrapPromise;
}

async function seedInitialPresentations(db: D1Database): Promise<void> {
  const now = new Date();
  const today = formatDateOffset(now, 0);
  const minus3 = formatDateOffset(now, -3);
  const minus1 = formatDateOffset(now, -1);
  const plus2 = formatDateOffset(now, 2);
  const plus5 = formatDateOffset(now, 5);

  const samples: Array<{
    date: string;
    title: string;
    topicSummary: string;
    speakerNotes: string;
    driveUrl: string;
    fileType: FileType;
    tags: string[];
    links: Array<{ label: string; url: string; linkType: LinkType; relatedDate?: string }>;
  }> = [
    {
      date: today,
      title: 'Zero-Cost Edge Architecture: Cloudflare Pages + D1',
      topicSummary:
        'Daily technical architecture walkthrough covering global static edge delivery, Pages Functions, and SQLite-backed D1 storage.',
      speakerNotes:
        '• Start with the conference room problem statement: zero personal laptop risk.\n• Highlight 0ms cold starts on Cloudflare Pages Functions.\n• Walk through how Google Drive share links convert dynamically into /preview embed URLs.\n• Demo Viewer vs Editor role isolation.',
      driveUrl: '/sample-decks/deck-viewer.html?deck=edge-architecture',
      fileType: 'slides',
      tags: ['Architecture', 'Cloudflare', 'Serverless'],
      links: [
        {
          label: 'Previous: TOTP Security Model',
          url: `#date:${minus1}`,
          linkType: 'related_topic',
          relatedDate: minus1,
        },
        {
          label: 'Cloudflare Pages Functions Docs',
          url: 'https://developers.cloudflare.com/pages/functions/',
          linkType: 'docs',
        },
        {
          label: 'Cloudflare D1 SQL Reference',
          url: 'https://developers.cloudflare.com/d1/',
          linkType: 'docs',
        },
      ],
    },
    {
      date: today,
      title: 'Google Drive Embed Pipeline & Link Normalization',
      topicSummary:
        'How shareable Drive, Slides, Docs, and PDF links are sanitized and transformed into projector-ready embedded viewers.',
      speakerNotes:
        '• Explain why storing large PPTX/PDF binaries in Google Drive avoids D1 storage bottlenecks.\n• Point out the 1-click Projector Fullscreen button for conference room TVs.',
      driveUrl: '/sample-decks/deck-viewer.html?deck=drive-pipeline',
      fileType: 'pptx',
      tags: ['Google Drive', 'Storage', 'Frontend'],
      links: [
        {
          label: 'Upcoming: Performance & Caching Review',
          url: `#date:${plus2}`,
          linkType: 'related_topic',
          relatedDate: plus2,
        },
      ],
    },
    {
      date: minus3,
      title: 'React 19 Concurrent Rendering & State Patterns',
      topicSummary:
        'Study review on transitions, optimistic updates, and keeping calendar UIs responsive at 60fps.',
      speakerNotes:
        '• Compare memoization vs compiler optimizations.\n• Show calendar grid hover tooltip positioning without layout shift.',
      driveUrl: '/sample-decks/deck-viewer.html?deck=react-patterns',
      fileType: 'pdf',
      tags: ['React', 'Study Review', 'UI'],
      links: [
        {
          label: 'React Official Reference',
          url: 'https://react.dev/reference/react',
          linkType: 'docs',
        },
      ],
    },
    {
      date: minus1,
      title: 'Offline TOTP (RFC 6238) & Dual-Role Access Control',
      topicSummary:
        'Deep dive into HMAC-SHA1 6-digit Google Authenticator tokens, pre-auth cookies, and Editor/Viewer separation.',
      speakerNotes:
        '• Emphasize SMS-free operation in shielded basement conference rooms.\n• Show how re-enrollment in Settings rotates the Base32 secret safely.',
      driveUrl: '/sample-decks/deck-viewer.html?deck=totp-security',
      fileType: 'slides',
      tags: ['Security', 'TOTP', 'Auth'],
      links: [
        {
          label: 'RFC 6238 TOTP Specification',
          url: 'https://datatracker.ietf.org/doc/html/rfc6238',
          linkType: 'external',
        },
        {
          label: "Today's Session: Edge Architecture",
          url: `#date:${today}`,
          linkType: 'related_topic',
          relatedDate: today,
        },
      ],
    },
    {
      date: plus2,
      title: 'Web Vitals & Conference Projector Ergonomics',
      topicSummary:
        'Designing high-contrast light-mode workspaces for bright meeting rooms and low-DPI projectors.',
      speakerNotes:
        '• Discuss contrast ratios >= 7:1 for speaker notes.\n• Review keyboard shortcuts and quick date navigation.',
      driveUrl: '/sample-decks/deck-viewer.html?deck=projector-ux',
      fileType: 'pptx',
      tags: ['UX', 'Accessibility', 'Design'],
      links: [
        {
          label: 'WCAG Contrast Guidelines',
          url: 'https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html',
          linkType: 'docs',
        },
      ],
    },
    {
      date: plus5,
      title: 'Automated Git CI/CD Deployment Pipeline',
      topicSummary:
        'Zero-downtime preview deployments and D1 schema migrations triggered on every Git push.',
      speakerNotes:
        '• Walk through Wrangler D1 migrations.\n• Verify environment secrets (SESSION_SECRET) in Cloudflare dashboard.',
      driveUrl: '/sample-decks/deck-viewer.html?deck=cicd-pipeline',
      fileType: 'doc',
      tags: ['CI/CD', 'DevOps', 'Git'],
      links: [
        {
          label: 'Wrangler CLI Documentation',
          url: 'https://developers.cloudflare.com/workers/wrangler/',
          linkType: 'docs',
        },
      ],
    },
  ];

  for (const item of samples) {
    const isLocalSample = item.driveUrl.startsWith('/sample-decks/');
    const parsed = isLocalSample ? null : parseDriveUrl(item.driveUrl);
    const embedUrl = isLocalSample ? item.driveUrl : parsed?.embedUrl || item.driveUrl;
    const fileId = parsed?.fileId || '';

    const res = await db
      .prepare(
        `INSERT INTO presentations
         (presentation_date, title, topic_summary, speaker_notes, drive_url, drive_embed_url, drive_file_id, file_type, tags, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'editor')`
      )
      .bind(
        item.date,
        item.title,
        item.topicSummary,
        item.speakerNotes,
        item.driveUrl,
        embedUrl,
        fileId,
        item.fileType,
        JSON.stringify(item.tags)
      )
      .run();

    const pid = res.meta.last_row_id;
    for (let i = 0; i < item.links.length; i++) {
      const link = item.links[i];
      await db
        .prepare(
          `INSERT INTO presentation_links (presentation_id, label, url, link_type, related_date, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .bind(pid, link.label, link.url, link.linkType, link.relatedDate ?? null, i)
        .run();
    }
  }
}

export async function getUserByUsername(
  db: D1Database,
  username: string
): Promise<DbUserRow | null> {
  await ensureDatabaseBootstrapped(db);
  return db
    .prepare(`SELECT * FROM users WHERE lower(username) = lower(?) LIMIT 1`)
    .bind(username.trim())
    .first<DbUserRow>();
}

export async function getUserById(db: D1Database, id: number): Promise<DbUserRow | null> {
  await ensureDatabaseBootstrapped(db);
  return db.prepare(`SELECT * FROM users WHERE id = ? LIMIT 1`).bind(id).first<DbUserRow>();
}

export async function getUserByRole(db: D1Database, role: UserRole): Promise<DbUserRow | null> {
  await ensureDatabaseBootstrapped(db);
  return db
    .prepare(`SELECT * FROM users WHERE role = ? ORDER BY id ASC LIMIT 1`)
    .bind(role)
    .first<DbUserRow>();
}

export async function listAccountSummaries(
  db: D1Database
): Promise<Array<{ id: number; username: string; displayName: string; role: UserRole; totpEnabled: boolean }>> {
  await ensureDatabaseBootstrapped(db);
  const { results } = await db
    .prepare(`SELECT id, username, display_name, role, totp_enabled FROM users ORDER BY id ASC`)
    .all<Pick<DbUserRow, 'id' | 'username' | 'display_name' | 'role' | 'totp_enabled'>>();
  return (results ?? []).map((r) => ({
    id: r.id,
    username: r.username,
    displayName: r.display_name,
    role: r.role,
    totpEnabled: r.totp_enabled === 1,
  }));
}

export async function updateUserTotp(
  db: D1Database,
  userId: number,
  secret: string,
  enabled: boolean
): Promise<void> {
  await ensureDatabaseBootstrapped(db);
  await db
    .prepare(
      `UPDATE users SET totp_secret = ?, totp_enabled = ?, updated_at = datetime('now') WHERE id = ?`
    )
    .bind(secret, enabled ? 1 : 0, userId)
    .run();
}

export async function enableUserTotp(db: D1Database, userId: number): Promise<void> {
  await ensureDatabaseBootstrapped(db);
  await db
    .prepare(`UPDATE users SET totp_enabled = 1, updated_at = datetime('now') WHERE id = ?`)
    .bind(userId)
    .run();
}

export async function updateUserPassword(
  db: D1Database,
  userId: number,
  passwordHash: string
): Promise<void> {
  await ensureDatabaseBootstrapped(db);
  await db
    .prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`)
    .bind(passwordHash, userId)
    .run();
}

function hydratePresentation(
  row: DbPresentationRow,
  links: DbLinkRow[]
): Presentation {
  let parsedTags: string[] = [];
  try {
    const raw = JSON.parse(row.tags);
    if (Array.isArray(raw)) {
      parsedTags = raw.filter((t): t is string => typeof t === 'string');
    }
  } catch {
    parsedTags = [];
  }

  return {
    id: row.id,
    presentationDate: row.presentation_date,
    title: row.title,
    topicSummary: row.topic_summary,
    speakerNotes: row.speaker_notes,
    driveUrl: row.drive_url,
    driveEmbedUrl: row.drive_embed_url,
    driveFileId: row.drive_file_id,
    fileType: row.file_type,
    status: row.status || 'presented',
    durationMinutes: typeof row.duration_minutes === 'number' ? row.duration_minutes : 30,
    tags: parsedTags,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    links: links.map((l) => ({
      id: l.id,
      label: l.label,
      url: l.url,
      linkType: l.link_type,
      relatedDate: l.related_date,
      sortOrder: l.sort_order,
    })),
  };
}

export async function listPresentations(
  db: D1Database,
  filters: { month?: string | null; date?: string | null; query?: string | null }
): Promise<Presentation[]> {
  await ensureDatabaseBootstrapped(db);

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.date) {
    conditions.push(`presentation_date = ?`);
    params.push(filters.date);
  } else if (filters.month) {
    conditions.push(`presentation_date LIKE ?`);
    params.push(`${filters.month}%`);
  }

  if (filters.query && filters.query.trim()) {
    const q = `%${filters.query.trim()}%`;
    conditions.push(
      `(title LIKE ? OR topic_summary LIKE ? OR speaker_notes LIKE ? OR tags LIKE ?)`
    );
    params.push(q, q, q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `SELECT * FROM presentations ${whereClause} ORDER BY presentation_date ASC, id ASC`;

  const { results: pRows } = await db
    .prepare(sql)
    .bind(...params)
    .all<DbPresentationRow>();

  if (!pRows || pRows.length === 0) return [];

  const ids = pRows.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(', ');
  const { results: linkRows } = await db
    .prepare(
      `SELECT * FROM presentation_links WHERE presentation_id IN (${placeholders}) ORDER BY sort_order ASC, id ASC`
    )
    .bind(...ids)
    .all<DbLinkRow>();

  const linksByPid = new Map<number, DbLinkRow[]>();
  for (const link of linkRows ?? []) {
    const list = linksByPid.get(link.presentation_id) ?? [];
    list.push(link);
    linksByPid.set(link.presentation_id, list);
  }

  return pRows.map((row) => hydratePresentation(row, linksByPid.get(row.id) ?? []));
}

export async function getPresentationById(
  db: D1Database,
  id: number
): Promise<Presentation | null> {
  await ensureDatabaseBootstrapped(db);
  const row = await db
    .prepare(`SELECT * FROM presentations WHERE id = ? LIMIT 1`)
    .bind(id)
    .first<DbPresentationRow>();
  if (!row) return null;

  const { results: linkRows } = await db
    .prepare(
      `SELECT * FROM presentation_links WHERE presentation_id = ? ORDER BY sort_order ASC, id ASC`
    )
    .bind(id)
    .all<DbLinkRow>();

  return hydratePresentation(row, linkRows ?? []);
}

function resolveStorageUrls(driveUrl: string, preferredFileType?: FileType): {
  driveUrl: string;
  embedUrl: string;
  fileId: string;
  inferredType: FileType;
} {
  const trimmed = driveUrl.trim();
  if (trimmed.startsWith('/sample-decks/')) {
    return {
      driveUrl: trimmed,
      embedUrl: trimmed,
      fileId: '',
      inferredType: 'slides',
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

export async function createPresentation(
  db: D1Database,
  input: PresentationInput,
  createdBy: string
): Promise<Presentation> {
  await ensureDatabaseBootstrapped(db);
  const resolved = resolveStorageUrls(input.driveUrl, input.fileType);
  const fileType = input.fileType || resolved.inferredType;

  const res = await db
    .prepare(
      `INSERT INTO presentations
       (presentation_date, title, topic_summary, speaker_notes, drive_url, drive_embed_url, drive_file_id, file_type, status, duration_minutes, tags, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      input.presentationDate,
      input.title.trim(),
      input.topicSummary.trim(),
      input.speakerNotes,
      resolved.driveUrl,
      resolved.embedUrl,
      resolved.fileId,
      fileType,
      input.status || 'planned',
      typeof input.durationMinutes === 'number' ? input.durationMinutes : 30,
      JSON.stringify(input.tags ?? []),
      createdBy
    )
    .run();

  const pid = res.meta.last_row_id;
  await replacePresentationLinks(db, pid, input.links ?? []);
  const created = await getPresentationById(db, pid);
  if (!created) throw new Error('Failed to load created presentation.');
  return created;
}

export async function updatePresentation(
  db: D1Database,
  id: number,
  input: PresentationInput
): Promise<Presentation | null> {
  await ensureDatabaseBootstrapped(db);
  const existing = await getPresentationById(db, id);
  if (!existing) return null;

  const resolved = resolveStorageUrls(input.driveUrl, input.fileType);
  const fileType = input.fileType || resolved.inferredType;

  await db
    .prepare(
      `UPDATE presentations
       SET presentation_date = ?,
           title = ?,
           topic_summary = ?,
           speaker_notes = ?,
           drive_url = ?,
           drive_embed_url = ?,
           drive_file_id = ?,
           file_type = ?,
           status = ?,
           duration_minutes = ?,
           tags = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(
      input.presentationDate,
      input.title.trim(),
      input.topicSummary.trim(),
      input.speakerNotes,
      resolved.driveUrl,
      resolved.embedUrl,
      resolved.fileId,
      fileType,
      input.status || existing.status || 'planned',
      typeof input.durationMinutes === 'number'
        ? input.durationMinutes
        : existing.durationMinutes ?? 30,
      JSON.stringify(input.tags ?? []),
      id
    )
    .run();

  await replacePresentationLinks(db, id, input.links ?? []);
  return getPresentationById(db, id);
}

export async function deletePresentation(db: D1Database, id: number): Promise<boolean> {
  await ensureDatabaseBootstrapped(db);
  const res = await db.prepare(`DELETE FROM presentations WHERE id = ?`).bind(id).run();
  return (res.meta.changes ?? 0) > 0;
}

async function replacePresentationLinks(
  db: D1Database,
  presentationId: number,
  links: PresentationLink[]
): Promise<void> {
  await db
    .prepare(`DELETE FROM presentation_links WHERE presentation_id = ?`)
    .bind(presentationId)
    .run();

  for (let i = 0; i < links.length; i++) {
    const l = links[i];
    if (!l.label?.trim() || !l.url?.trim()) continue;
    await db
      .prepare(
        `INSERT INTO presentation_links (presentation_id, label, url, link_type, related_date, sort_order)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(
        presentationId,
        l.label.trim(),
        l.url.trim(),
        l.linkType || 'external',
        l.relatedDate || null,
        i
      )
      .run();
  }
}

export interface DbDriveTokenRow {
  id: number;
  email: string;
  display_name: string;
  access_token: string;
  refresh_token: string;
  expires_at: number;
  folder_id: string;
  updated_at: string;
}

export async function getAppSetting(db: D1Database, key: string): Promise<string | null> {
  await ensureDatabaseBootstrapped(db);
  const row = await db
    .prepare(`SELECT value FROM app_settings WHERE key = ? LIMIT 1`)
    .bind(key)
    .first<{ value: string }>();
  return row?.value ?? null;
}

export async function setAppSetting(db: D1Database, key: string, value: string): Promise<void> {
  await ensureDatabaseBootstrapped(db);
  await db
    .prepare(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    )
    .bind(key, value)
    .run();
}

export async function getDriveConnection(db: D1Database): Promise<DbDriveTokenRow | null> {
  await ensureDatabaseBootstrapped(db);
  return db
    .prepare(`SELECT * FROM google_drive_tokens WHERE id = 1 LIMIT 1`)
    .first<DbDriveTokenRow>();
}

export async function saveDriveConnection(
  db: D1Database,
  data: {
    email: string;
    displayName: string;
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
    folderId: string;
  }
): Promise<void> {
  await ensureDatabaseBootstrapped(db);
  await db
    .prepare(
      `INSERT INTO google_drive_tokens (id, email, display_name, access_token, refresh_token, expires_at, folder_id, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
         email = excluded.email,
         display_name = excluded.display_name,
         access_token = excluded.access_token,
         refresh_token = COALESCE(NULLIF(excluded.refresh_token, ''), google_drive_tokens.refresh_token),
         expires_at = excluded.expires_at,
         folder_id = COALESCE(NULLIF(excluded.folder_id, ''), google_drive_tokens.folder_id),
         updated_at = datetime('now')`
    )
    .bind(
      data.email,
      data.displayName,
      data.accessToken,
      data.refreshToken,
      data.expiresAt,
      data.folderId
    )
    .run();
}

export async function updateDriveAccessToken(
  db: D1Database,
  accessToken: string,
  expiresAt: number
): Promise<void> {
  await ensureDatabaseBootstrapped(db);
  await db
    .prepare(
      `UPDATE google_drive_tokens SET access_token = ?, expires_at = ?, updated_at = datetime('now') WHERE id = 1`
    )
    .bind(accessToken, expiresAt)
    .run();
}

export async function deleteDriveConnection(db: D1Database): Promise<void> {
  await ensureDatabaseBootstrapped(db);
  await db.prepare(`DELETE FROM google_drive_tokens WHERE id = 1`).run();
}

interface DbDailyLogRow {
  log_date: string;
  focus_goal: string;
  reflection: string;
  study_minutes: number;
  tasks: string;
  updated_at: string;
}

function hydrateDailyLog(row: DbDailyLogRow): DailyLog {
  let tasks: DailyTask[] = [];
  try {
    const parsed = JSON.parse(row.tasks);
    if (Array.isArray(parsed)) {
      tasks = parsed.filter(
        (t): t is DailyTask =>
          Boolean(t) && typeof t.id === 'string' && typeof t.text === 'string' && typeof t.done === 'boolean'
      );
    }
  } catch {
    tasks = [];
  }

  return {
    date: row.log_date,
    focusGoal: row.focus_goal,
    reflection: row.reflection,
    studyMinutes: Number(row.study_minutes) || 0,
    tasks,
    updatedAt: row.updated_at,
  };
}

export async function listDailyLogs(db: D1Database): Promise<Record<string, DailyLog>> {
  await ensureDatabaseBootstrapped(db);
  const { results } = await db
    .prepare(`SELECT * FROM daily_logs ORDER BY log_date ASC`)
    .all<DbDailyLogRow>();

  const out: Record<string, DailyLog> = {};
  for (const row of results ?? []) {
    out[row.log_date] = hydrateDailyLog(row);
  }
  return out;
}

export async function upsertDailyLog(db: D1Database, input: DailyLogInput): Promise<DailyLog> {
  await ensureDatabaseBootstrapped(db);
  await db
    .prepare(
      `INSERT INTO daily_logs (log_date, focus_goal, reflection, study_minutes, tasks, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(log_date) DO UPDATE SET
         focus_goal = excluded.focus_goal,
         reflection = excluded.reflection,
         study_minutes = excluded.study_minutes,
         tasks = excluded.tasks,
         updated_at = datetime('now')`
    )
    .bind(
      input.date,
      input.focusGoal.trim(),
      input.reflection,
      Math.max(0, Math.round(input.studyMinutes || 0)),
      JSON.stringify(input.tasks ?? [])
    )
    .run();

  const row = await db
    .prepare(`SELECT * FROM daily_logs WHERE log_date = ? LIMIT 1`)
    .bind(input.date)
    .first<DbDailyLogRow>();

  return row
    ? hydrateDailyLog(row)
    : {
        date: input.date,
        focusGoal: input.focusGoal.trim(),
        reflection: input.reflection,
        studyMinutes: Math.max(0, Math.round(input.studyMinutes || 0)),
        tasks: input.tasks ?? [],
        updatedAt: new Date().toISOString(),
      };
}
