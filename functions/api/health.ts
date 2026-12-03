import { jsonResponse } from '../_lib/http';
import { ensureDatabaseBootstrapped } from '../_lib/db';
import type { Env } from '../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  await ensureDatabaseBootstrapped(env.DB);
  return jsonResponse({ ok: true, service: 'DaySync Pages Functions' });
};
