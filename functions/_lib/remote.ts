import type {
  AuthUser,
  RemoteAuditLog,
  RemoteIceCandidateItem,
  RemotePermissions,
  RemoteRelayEventItem,
  RemoteRelayResponse,
  RemoteSession,
  RemoteSessionStatus,
  UserRole,
} from '../../shared/types';
import { REMOTE_STEPUP_COOKIE, parseCookies } from './cookies';
import { verifyToken } from './crypto';
import { errorResponse, getSessionSecret, requireAuth } from './http';
import type { Env } from './types';

export const DEFAULT_REMOTE_PERMISSIONS: RemotePermissions = {
  keyboardInput: true,
  mouseControl: true,
  clipboardSync: true,
  fileTransfer: true,
  screenOnly: false,
};

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

let remoteTablesReady: Promise<void> | null = null;

export async function ensureRemoteTables(db: D1Database): Promise<void> {
  if (!remoteTablesReady) {
    remoteTablesReady = (async () => {
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS remote_sessions (
            id TEXT PRIMARY KEY,
            session_code TEXT NOT NULL UNIQUE,
            host_username TEXT NOT NULL,
            host_role TEXT NOT NULL CHECK (host_role IN ('editor', 'viewer')),
            controller_username TEXT,
            controller_role TEXT,
            status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'terminated')),
            permissions_json TEXT NOT NULL,
            offer_sdp TEXT,
            answer_sdp TEXT,
            host_ice_json TEXT NOT NULL DEFAULT '[]',
            controller_ice_json TEXT NOT NULL DEFAULT '[]',
            expires_at INTEGER NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          )`
        )
        .run();

      await db
        .prepare(
          `CREATE INDEX IF NOT EXISTS idx_remote_sessions_status ON remote_sessions(status, expires_at)`
        )
        .run();

      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS remote_audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT,
            actor_username TEXT NOT NULL,
            actor_role TEXT NOT NULL,
            event_type TEXT NOT NULL,
            details TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
          )`
        )
        .run();

      await db
        .prepare(
          `CREATE INDEX IF NOT EXISTS idx_remote_audit_created ON remote_audit_logs(id DESC)`
        )
        .run();

      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS remote_relay_frames (
            session_id TEXT PRIMARY KEY,
            frame_seq INTEGER NOT NULL DEFAULT 0,
            frame_data TEXT,
            companion_linked INTEGER NOT NULL DEFAULT 0,
            relay_requested INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          )`
        )
        .run();

      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS remote_relay_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT NOT NULL,
            sender_side TEXT NOT NULL CHECK (sender_side IN ('host', 'controller')),
            payload_json TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
          )`
        )
        .run();

      await db
        .prepare(
          `CREATE INDEX IF NOT EXISTS idx_remote_relay_events_session ON remote_relay_events(session_id, id)`
        )
        .run();
    })().catch((err) => {
      remoteTablesReady = null;
      throw err;
    });
  }
  return remoteTablesReady;
}

export interface StepUpTokenPayload extends Record<string, unknown> {
  userId: number;
  purpose: 'remote_stepup';
  nonce: string;
}

export async function getStepUpInfo(
  request: Request,
  env: Env,
  userId: number
): Promise<{ verified: boolean; expiresAt?: number }> {
  const cookies = parseCookies(request);
  const token = cookies[REMOTE_STEPUP_COOKIE];
  if (!token) return { verified: false };

  const parsed = await verifyToken<StepUpTokenPayload>(token, getSessionSecret(env));
  if (!parsed || parsed.purpose !== 'remote_stepup' || parsed.userId !== userId) {
    return { verified: false };
  }
  return { verified: true, expiresAt: parsed.exp };
}

export async function requireRemoteStepUp(
  request: Request,
  env: Env,
  requiredRole?: UserRole
): Promise<{ user: AuthUser; stepUpExp: number } | { response: Response }> {
  const auth = await requireAuth(request, env, requiredRole);
  if ('response' in auth) return auth;

  const stepUp = await getStepUpInfo(request, env, auth.user.id);
  if (!stepUp.verified || !stepUp.expiresAt) {
    return {
      response: errorResponse(
        'Mandatory step-up 2FA verification is required to access Remote Workstation Control.',
        403
      ),
    };
  }
  return { user: auth.user, stepUpExp: stepUp.expiresAt };
}

export function generateSessionCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

interface DbRemoteSessionRow {
  id: string;
  session_code: string;
  host_username: string;
  host_role: UserRole;
  controller_username: string | null;
  controller_role: UserRole | null;
  status: RemoteSessionStatus;
  permissions_json: string;
  offer_sdp: string | null;
  answer_sdp: string | null;
  host_ice_json: string;
  controller_ice_json: string;
  expires_at: number;
  created_at: string;
  updated_at: string;
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function hydrateSession(row: DbRemoteSessionRow): RemoteSession {
  const perms = safeParseJson<Partial<RemotePermissions>>(row.permissions_json, {});
  return {
    id: row.id,
    sessionCode: row.session_code,
    hostUsername: row.host_username,
    hostRole: row.host_role,
    controllerUsername: row.controller_username,
    controllerRole: row.controller_role,
    status: row.status,
    permissions: {
      keyboardInput: perms.keyboardInput ?? true,
      mouseControl: perms.mouseControl ?? true,
      clipboardSync: perms.clipboardSync ?? true,
      fileTransfer: perms.fileTransfer ?? true,
      screenOnly: perms.screenOnly ?? false,
    },
    offerSdp: row.offer_sdp,
    answerSdp: row.answer_sdp,
    hostIce: safeParseJson<RemoteIceCandidateItem[]>(row.host_ice_json, []),
    controllerIce: safeParseJson<RemoteIceCandidateItem[]>(row.controller_ice_json, []),
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function appendRemoteAuditLog(
  db: D1Database,
  entry: {
    sessionId?: string | null;
    actorUsername: string;
    actorRole: UserRole;
    eventType: string;
    details: string;
  }
): Promise<void> {
  await ensureRemoteTables(db);
  await db
    .prepare(
      `INSERT INTO remote_audit_logs (session_id, actor_username, actor_role, event_type, details)
       VALUES (?, ?, ?, ?, ?)`
    )
    .bind(
      entry.sessionId ?? null,
      entry.actorUsername,
      entry.actorRole,
      entry.eventType,
      entry.details
    )
    .run();
}

export async function listRemoteAuditLogs(
  db: D1Database,
  limit = 35
): Promise<RemoteAuditLog[]> {
  await ensureRemoteTables(db);
  const { results } = await db
    .prepare(
      `SELECT id, session_id, actor_username, actor_role, event_type, details, created_at
       FROM remote_audit_logs
       ORDER BY id DESC
       LIMIT ?`
    )
    .bind(limit)
    .all<{
      id: number;
      session_id: string | null;
      actor_username: string;
      actor_role: UserRole;
      event_type: string;
      details: string;
      created_at: string;
    }>();

  return (results ?? []).map((r) => ({
    id: r.id,
    sessionId: r.session_id,
    actorUsername: r.actor_username,
    actorRole: r.actor_role,
    eventType: r.event_type,
    details: r.details,
    createdAt: r.created_at,
  }));
}

async function expireOldSessions(db: D1Database): Promise<void> {
  const nowSec = Math.floor(Date.now() / 1000);
  await db
    .prepare(
      `UPDATE remote_sessions
       SET status = 'terminated', offer_sdp = NULL, answer_sdp = NULL,
           host_ice_json = '[]', controller_ice_json = '[]', updated_at = datetime('now')
       WHERE status != 'terminated' AND expires_at < ?`
    )
    .bind(nowSec)
    .run();
}

export function mergeRemotePermissions(
  base: RemotePermissions,
  patch?: Partial<RemotePermissions> | null
): RemotePermissions {
  if (!patch) return { ...base };
  return {
    keyboardInput:
      typeof patch.keyboardInput === 'boolean' ? patch.keyboardInput : base.keyboardInput,
    mouseControl:
      typeof patch.mouseControl === 'boolean' ? patch.mouseControl : base.mouseControl,
    clipboardSync:
      typeof patch.clipboardSync === 'boolean' ? patch.clipboardSync : base.clipboardSync,
    fileTransfer:
      typeof patch.fileTransfer === 'boolean' ? patch.fileTransfer : base.fileTransfer,
    screenOnly: typeof patch.screenOnly === 'boolean' ? patch.screenOnly : base.screenOnly,
  };
}

export async function createRemoteSession(
  db: D1Database,
  hostUser: AuthUser,
  offerSdp?: string | null,
  initialPermissions?: Partial<RemotePermissions> | null
): Promise<RemoteSession> {
  await ensureRemoteTables(db);
  await expireOldSessions(db);

  const id = crypto.randomUUID();
  const sessionCode = generateSessionCode();
  const expiresAt = Math.floor(Date.now() / 1000) + 1800; // 30 minutes max
  const mergedPermissions = mergeRemotePermissions(DEFAULT_REMOTE_PERMISSIONS, initialPermissions);

  await db
    .prepare(
      `INSERT INTO remote_sessions
       (id, session_code, host_username, host_role, status, permissions_json, offer_sdp, expires_at)
       VALUES (?, ?, ?, ?, 'waiting', ?, ?, ?)`
    )
    .bind(
      id,
      sessionCode,
      hostUser.username,
      hostUser.role,
      JSON.stringify(mergedPermissions),
      offerSdp ?? null,
      expiresAt
    )
    .run();

  await appendRemoteAuditLog(db, {
    sessionId: id,
    actorUsername: hostUser.username,
    actorRole: hostUser.role,
    eventType: 'session_created',
    details: `Shared host workstation (${sessionCode}) with screenOnly=${mergedPermissions.screenOnly}, mouse=${mergedPermissions.mouseControl}, keyboard=${mergedPermissions.keyboardInput}, clipboard=${mergedPermissions.clipboardSync}, fileTransfer=${mergedPermissions.fileTransfer}`,
  });

  const created = await getRemoteSessionByIdOrCode(db, id);
  if (!created) throw new Error('Failed to load created remote session.');
  return created;
}

export async function listActiveRemoteSessions(db: D1Database): Promise<RemoteSession[]> {
  await ensureRemoteTables(db);
  await expireOldSessions(db);

  const { results } = await db
    .prepare(
      `SELECT * FROM remote_sessions
       WHERE status != 'terminated'
       ORDER BY created_at DESC`
    )
    .all<DbRemoteSessionRow>();

  return (results ?? []).map(hydrateSession);
}

export async function getRemoteSessionByIdOrCode(
  db: D1Database,
  idOrCode: string
): Promise<RemoteSession | null> {
  await ensureRemoteTables(db);
  await expireOldSessions(db);

  const clean = idOrCode.trim();
  const row = await db
    .prepare(
      `SELECT * FROM remote_sessions
       WHERE id = ? OR upper(session_code) = upper(?)
       LIMIT 1`
    )
    .bind(clean, clean)
    .first<DbRemoteSessionRow>();

  return row ? hydrateSession(row) : null;
}

export async function updateRemoteSignal(
  db: D1Database,
  sessionId: string,
  user: AuthUser,
  patch: {
    peerSide: 'host' | 'controller';
    offerSdp?: string;
    answerSdp?: string;
    iceCandidates?: RemoteIceCandidateItem[];
  }
): Promise<RemoteSession | null> {
  const existing = await getRemoteSessionByIdOrCode(db, sessionId);
  if (!existing || existing.status === 'terminated') return null;

  let nextOffer = existing.offerSdp;
  let nextAnswer = existing.answerSdp;
  let nextStatus: RemoteSessionStatus = existing.status;
  let nextControllerUser = existing.controllerUsername;
  let nextControllerRole = existing.controllerRole;
  let nextHostIce = existing.hostIce;
  let nextControllerIce = existing.controllerIce;

  const incomingIce = Array.isArray(patch.iceCandidates) ? patch.iceCandidates : [];

  if (patch.peerSide === 'host') {
    if (patch.offerSdp) nextOffer = patch.offerSdp;
    if (incomingIce.length > 0) {
      nextHostIce = [...existing.hostIce, ...incomingIce].slice(0, 80);
    }
  } else {
    if (patch.answerSdp) {
      nextAnswer = patch.answerSdp;
      nextStatus = 'active';
      nextControllerUser = user.username;
      nextControllerRole = user.role;
      nextControllerIce = [];
      if (!existing.answerSdp) {
        await appendRemoteAuditLog(db, {
          sessionId: existing.id,
          actorUsername: user.username,
          actorRole: user.role,
          eventType: 'peer_joined',
          details: `${user.username} (${user.role}) connected to host ${existing.hostUsername} (${existing.sessionCode})`,
        });
      }
    }
    if (incomingIce.length > 0) {
      nextControllerIce = [...nextControllerIce, ...incomingIce].slice(0, 80);
    }
  }

  await db
    .prepare(
      `UPDATE remote_sessions
       SET status = ?,
           controller_username = ?,
           controller_role = ?,
           offer_sdp = ?,
           answer_sdp = ?,
           host_ice_json = ?,
           controller_ice_json = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(
      nextStatus,
      nextControllerUser,
      nextControllerRole,
      nextOffer,
      nextAnswer,
      JSON.stringify(nextHostIce),
      JSON.stringify(nextControllerIce),
      existing.id
    )
    .run();

  return getRemoteSessionByIdOrCode(db, existing.id);
}

export async function updateRemotePermissions(
  db: D1Database,
  sessionId: string,
  actor: AuthUser,
  nextPerms: Partial<RemotePermissions>
): Promise<RemoteSession | null> {
  const existing = await getRemoteSessionByIdOrCode(db, sessionId);
  if (!existing || existing.status === 'terminated') return null;

  const merged = mergeRemotePermissions(existing.permissions, nextPerms);

  await db
    .prepare(
      `UPDATE remote_sessions
       SET permissions_json = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(JSON.stringify(merged), existing.id)
    .run();

  await appendRemoteAuditLog(db, {
    sessionId: existing.id,
    actorUsername: actor.username,
    actorRole: actor.role,
    eventType: 'permissions_updated',
    details: `screenOnly=${merged.screenOnly}, mouse=${merged.mouseControl}, keyboard=${merged.keyboardInput}, clipboard=${merged.clipboardSync}, fileTransfer=${merged.fileTransfer}`,
  });

  return getRemoteSessionByIdOrCode(db, existing.id);
}

export async function terminateRemoteSession(
  db: D1Database,
  sessionId: string,
  actor: AuthUser,
  reason = 'Manual termination'
): Promise<RemoteSession | null> {
  const existing = await getRemoteSessionByIdOrCode(db, sessionId);
  if (!existing) return null;

  await db
    .prepare(
      `UPDATE remote_sessions
       SET status = 'terminated',
           offer_sdp = NULL,
           answer_sdp = NULL,
           host_ice_json = '[]',
           controller_ice_json = '[]',
           updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(existing.id)
    .run();

  await db.prepare(`DELETE FROM remote_relay_frames WHERE session_id = ?`).bind(existing.id).run();
  await db.prepare(`DELETE FROM remote_relay_events WHERE session_id = ?`).bind(existing.id).run();

  if (existing.status !== 'terminated') {
    await appendRemoteAuditLog(db, {
      sessionId: existing.id,
      actorUsername: actor.username,
      actorRole: actor.role,
      eventType: 'session_terminated',
      details: `${reason} (${existing.sessionCode})`,
    });
  }

  return getRemoteSessionByIdOrCode(db, existing.id);
}

export async function exchangeRemoteRelay(
  db: D1Database,
  sessionId: string,
  user: AuthUser,
  input: {
    peerSide: 'host' | 'controller';
    frameData?: string | null;
    companionLinked?: boolean;
    requestRelay?: boolean;
    afterFrameSeq?: number;
    afterEventId?: number;
    outgoingEvents?: Array<Record<string, unknown>>;
  }
): Promise<RemoteRelayResponse | null> {
  const existing = await getRemoteSessionByIdOrCode(db, sessionId);
  if (!existing || existing.status === 'terminated') return null;

  const isHost = input.peerSide === 'host';
  const senderSide: 'host' | 'controller' = isHost ? 'host' : 'controller';
  const targetSide: 'host' | 'controller' = isHost ? 'controller' : 'host';

  // Ensure relay state row exists
  await db
    .prepare(
      `INSERT OR IGNORE INTO remote_relay_frames (session_id, frame_seq, frame_data, companion_linked, relay_requested)
       VALUES (?, 0, NULL, 0, 0)`
    )
    .bind(existing.id)
    .run();

  if (isHost) {
    const cleanFrame =
      typeof input.frameData === 'string' && input.frameData.length <= 400_000
        ? input.frameData
        : null;
    const compVal = input.companionLinked ? 1 : 0;
    if (cleanFrame) {
      await db
        .prepare(
          `UPDATE remote_relay_frames
           SET frame_seq = frame_seq + 1,
               frame_data = ?,
               companion_linked = ?,
               updated_at = datetime('now')
           WHERE session_id = ?`
        )
        .bind(cleanFrame, compVal, existing.id)
        .run();
    } else if (typeof input.companionLinked === 'boolean') {
      await db
        .prepare(
          `UPDATE remote_relay_frames
           SET companion_linked = ?,
               updated_at = datetime('now')
           WHERE session_id = ?`
        )
        .bind(compVal, existing.id)
        .run();
    }
  } else {
    // Controller checking in sets active + relayRequested when falling back from P2P
    if (existing.status === 'waiting' || existing.controllerUsername !== user.username) {
      await db
        .prepare(
          `UPDATE remote_sessions
           SET status = 'active', controller_username = ?, controller_role = ?, updated_at = datetime('now')
           WHERE id = ?`
        )
        .bind(user.username, user.role, existing.id)
        .run();
    }
    if (input.requestRelay) {
      await db
        .prepare(
          `UPDATE remote_relay_frames
           SET relay_requested = 1, updated_at = datetime('now')
           WHERE session_id = ?`
        )
        .bind(existing.id)
        .run();
    }
  }

  // Insert outgoing control/status events
  const outgoing = Array.isArray(input.outgoingEvents) ? input.outgoingEvents.slice(0, 25) : [];
  for (const ev of outgoing) {
    if (ev && typeof ev === 'object') {
      const jsonStr = JSON.stringify(ev);
      if (jsonStr.length <= 250_000) {
        await db
          .prepare(
            `INSERT INTO remote_relay_events (session_id, sender_side, payload_json)
             VALUES (?, ?, ?)`
          )
          .bind(existing.id, senderSide, jsonStr)
          .run();
      }
    }
  }

  // Keep relay events bounded to latest 100 rows per session
  await db
    .prepare(
      `DELETE FROM remote_relay_events
       WHERE session_id = ?
         AND id NOT IN (
           SELECT id FROM remote_relay_events WHERE session_id = ? ORDER BY id DESC LIMIT 100
         )`
    )
    .bind(existing.id, existing.id)
    .run();

  const frameRow = await db
    .prepare(
      `SELECT frame_seq, frame_data, companion_linked, relay_requested
       FROM remote_relay_frames
       WHERE session_id = ?`
    )
    .bind(existing.id)
    .first<{
      frame_seq: number;
      frame_data: string | null;
      companion_linked: number;
      relay_requested: number;
    }>();

  const afterEvId = Number.isFinite(input.afterEventId) ? Number(input.afterEventId) : 0;
  const { results: evRows } = await db
    .prepare(
      `SELECT id, sender_side, payload_json
       FROM remote_relay_events
       WHERE session_id = ? AND sender_side = ? AND id > ?
       ORDER BY id ASC
       LIMIT 40`
    )
    .bind(existing.id, targetSide, afterEvId)
    .all<{ id: number; sender_side: 'host' | 'controller'; payload_json: string }>();

  const events: RemoteRelayEventItem[] = (evRows ?? []).map((r) => ({
    id: r.id,
    senderSide: r.sender_side,
    payload: safeParseJson<Record<string, unknown>>(r.payload_json, {}),
  }));

  const afterSeq = Number.isFinite(input.afterFrameSeq) ? Number(input.afterFrameSeq) : 0;
  const curSeq = frameRow?.frame_seq ?? 0;
  const latestSession = (await getRemoteSessionByIdOrCode(db, existing.id)) ?? existing;

  return {
    session: latestSession,
    frameSeq: curSeq,
    frameData: !isHost && curSeq > afterSeq ? frameRow?.frame_data ?? null : null,
    companionLinked: Boolean(frameRow?.companion_linked),
    relayRequested: Boolean(frameRow?.relay_requested),
    lastEventId: events.length > 0 ? events[events.length - 1].id : afterEvId,
    events,
  };
}
