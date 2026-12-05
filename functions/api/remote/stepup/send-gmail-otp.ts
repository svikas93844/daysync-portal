import {
  REMOTE_EMAIL_OTP_COOKIE,
  makeCookie,
  parseCookies,
} from '../../../_lib/cookies';
import {
  generateNumericOtp6,
  sha256Hex,
  signToken,
  verifyToken,
} from '../../../_lib/crypto';
import { sendGmailOtpEmail } from '../../../_lib/gmail';
import { getValidDriveAccessToken } from '../../../_lib/google-drive';
import {
  errorResponse,
  getOtpGmailTarget,
  getSessionSecret,
  jsonResponse,
  requireAuth,
} from '../../../_lib/http';
import type { Env } from '../../../_lib/types';

interface RemoteEmailOtpPayload extends Record<string, unknown> {
  userId: number;
  codeHash: string;
  toEmail: string;
  issuedAt: number;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const secret = getSessionSecret(env);
  const cookies = parseCookies(request);
  const existing = cookies[REMOTE_EMAIL_OTP_COOKIE];
  if (existing) {
    const parsed = await verifyToken<RemoteEmailOtpPayload>(existing, secret);
    const nowSec = Math.floor(Date.now() / 1000);
    if (parsed && parsed.userId === auth.user.id && nowSec - parsed.issuedAt < 30) {
      const wait = 30 - (nowSec - parsed.issuedAt);
      return errorResponse(`Please wait ${wait}s before requesting another Gmail OTP.`, 429);
    }
  }

  const googleAuth = await getValidDriveAccessToken(env);
  if (!googleAuth) {
    return jsonResponse(
      {
        error:
          'Google account is not linked yet. Link your Google account in Google Drive Manager first.',
        needsReauth: true,
      },
      400
    );
  }

  const toEmail = getOtpGmailTarget(env);
  const otp = generateNumericOtp6();
  const codeHash = await sha256Hex(`remote:${auth.user.id}:${otp}:${secret}`);
  const issuedAt = Math.floor(Date.now() / 1000);

  const sent = await sendGmailOtpEmail({
    accessToken: googleAuth.accessToken,
    toEmail,
    fromEmail: googleAuth.connection.email || toEmail,
    username: `${auth.user.username} (Remote Workstation Step-Up)`,
    role: auth.user.role,
    otp,
  });

  if (!sent.ok) {
    return jsonResponse(
      { error: sent.error, needsReauth: sent.needsReauth },
      sent.needsReauth ? 403 : 502
    );
  }

  const otpToken = await signToken<RemoteEmailOtpPayload>(
    {
      userId: auth.user.id,
      codeHash,
      toEmail,
      issuedAt,
    },
    secret,
    120 // 2 minutes
  );

  const headers = new Headers();
  headers.append('Set-Cookie', makeCookie(REMOTE_EMAIL_OTP_COOKIE, otpToken, 120, request.url));
  return jsonResponse({ ok: true, toEmail, expiresInSeconds: 120 }, 200, headers);
};
