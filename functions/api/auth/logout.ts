import {
  EMAIL_OTP_COOKIE,
  PREAUTH_COOKIE,
  REMOTE_EMAIL_OTP_COOKIE,
  REMOTE_STEPUP_COOKIE,
  SESSION_COOKIE,
  clearCookie,
} from '../../_lib/cookies';
import { jsonResponse } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request }) => {
  const headers = new Headers();
  headers.append('Set-Cookie', clearCookie(PREAUTH_COOKIE, request.url));
  headers.append('Set-Cookie', clearCookie(SESSION_COOKIE, request.url));
  headers.append('Set-Cookie', clearCookie(EMAIL_OTP_COOKIE, request.url));
  headers.append('Set-Cookie', clearCookie(REMOTE_STEPUP_COOKIE, request.url));
  headers.append('Set-Cookie', clearCookie(REMOTE_EMAIL_OTP_COOKIE, request.url));
  return jsonResponse({ ok: true }, 200, headers);
};
