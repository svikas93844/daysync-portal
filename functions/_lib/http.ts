import type { AuthUser, UserRole } from '../../shared/types';
import { PREAUTH_COOKIE, SESSION_COOKIE, parseCookies } from './cookies';
import { verifyToken } from './crypto';
import { getUserById } from './db';
import type { Env } from './types';

export function getSessionSecret(env: Env): string {
  return env.SESSION_SECRET || 'dev-local-change-this-secret-in-cloudflare-dashboard-2026';
}

export function getAppName(env: Env): string {
  return env.APP_NAME || 'DaySync';
}

export function getOtpGmailTarget(env: Env): string {
  return (env.OTP_GMAIL_TO || 'svikas93844@gmail.com').trim();
}

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders?: HeadersInit
): Response {
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(data), { status, headers });
}

export function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ error: message }, status);
}

export interface SessionPayload extends Record<string, unknown> {
  userId: number;
  role: UserRole;
  stage: 'preauth' | 'session';
}

export async function getPreAuthUser(request: Request, env: Env) {
  const cookies = parseCookies(request);
  const token = cookies[PREAUTH_COOKIE];
  if (!token) return null;
  const payload = await verifyToken<SessionPayload>(token, getSessionSecret(env));
  if (!payload || payload.stage !== 'preauth') return null;
  return getUserById(env.DB, payload.userId);
}

export async function getSessionUser(request: Request, env: Env): Promise<AuthUser | null> {
  const cookies = parseCookies(request);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const payload = await verifyToken<SessionPayload>(token, getSessionSecret(env));
  if (!payload || payload.stage !== 'session') return null;

  const row = await getUserById(env.DB, payload.userId);
  if (!row) return null;

  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    totpEnabled: row.totp_enabled === 1,
  };
}

export async function requireAuth(
  request: Request,
  env: Env,
  requiredRole?: UserRole
): Promise<{ user: AuthUser } | { response: Response }> {
  const user = await getSessionUser(request, env);
  if (!user) {
    return { response: errorResponse('Authentication required.', 401) };
  }
  if (requiredRole && user.role !== requiredRole) {
    return {
      response: errorResponse(
        `Access denied. '${requiredRole}' role is required for this action.`,
        403
      ),
    };
  }
  return { user };
}
