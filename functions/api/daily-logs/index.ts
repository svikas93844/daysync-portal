import type { DailyLogInput } from '../../../shared/types';
import { listDailyLogs, upsertDailyLog } from '../../_lib/db';
import {
  listDailyLogsFromDrive,
  upsertDailyLogInDrive,
} from '../../_lib/drive-calendar-store';
import { errorResponse, jsonResponse, requireAuth } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  try {
    const driveRes = await listDailyLogsFromDrive(env);
    if (driveRes) {
      return jsonResponse({ dailyLogs: driveRes.dailyLogs, storage: driveRes.storage });
    }
  } catch (err) {
    return errorResponse(
      err instanceof Error ? err.message : 'Failed to load daily logs from Google Drive.',
      502
    );
  }

  const dailyLogs = await listDailyLogs(env.DB);
  return jsonResponse({ dailyLogs, storage: 'd1_fallback' });
};

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env, 'editor');
  if ('response' in auth) return auth.response;

  let body: Partial<DailyLogInput>;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const date = body.date?.trim() ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return errorResponse('Valid date (YYYY-MM-DD) is required.', 400);
  }

  const payload: DailyLogInput = {
    date,
    focusGoal: typeof body.focusGoal === 'string' ? body.focusGoal : '',
    reflection: typeof body.reflection === 'string' ? body.reflection : '',
    studyMinutes: typeof body.studyMinutes === 'number' ? body.studyMinutes : 0,
    tasks: Array.isArray(body.tasks) ? body.tasks : [],
  };

  try {
    const driveRes = await upsertDailyLogInDrive(env, payload);
    if (driveRes) {
      return jsonResponse({ dailyLog: driveRes.dailyLog, storage: driveRes.storage });
    }
  } catch (err) {
    return errorResponse(
      err instanceof Error ? err.message : 'Failed to save daily log to Google Drive.',
      502
    );
  }

  const dailyLog = await upsertDailyLog(env.DB, payload);
  return jsonResponse({ dailyLog, storage: 'd1_fallback' });
};
