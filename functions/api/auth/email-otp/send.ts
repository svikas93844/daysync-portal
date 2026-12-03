import { EMAIL_OTP_COOKIE, makeCookie, parseCookies } from '../../../_lib/cookies';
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
  getPreAuthUser,
  getSessionSecret,
  jsonResponse,
} from '../../../_lib/http';
import type { Env } from '../../../_lib/types';

interface EmailOtpTokenPayload extends Record<string, unknown> {
  userId: number;
  codeHash: string;
  toEmail: string;
  issuedAt: number;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const preUser = await getPreAuthUser(request, env);
  if (!preUser) {
    return errorResponse('Verification session expired. Please sign in again.', 401);
  }

  const secret = getSessionSecret(env);
  const cookies = parseCookies(request);
  const existingToken = cookies[EMAIL_OTP_COOKIE];
  if (existingToken) {
    const parsed = await verifyToken<EmailOtpTokenPayload>(existingToken, secret);
    const nowSec = Math.floor(Date.now() / 1000);
    if (parsed && parsed.userId === preUser.id && nowSec - parsed.issuedAt < 30) {
      const wait = 30 - (nowSec - parsed.issuedAt);
      return errorResponse(`Please wait ${wait}s before requesting another Gmail OTP.`, 429);
    }
  }

  const googleAuth = await getValidDriveAccessToken(env);
  if (!googleAuth) {
    return jsonResponse(
      {
        error:
          'Google account is not linked yet. Sign in with Google Authenticator first, then link your Google account inside Google Drive Manager.',
        needsReauth: true,
      },
      400
    );
  }

  const toEmail = getOtpGmailTarget(env);
  const otp = generateNumericOtp6();
  const codeHash = await sha256Hex(`${preUser.id}:${otp}:${secret}`);
  const issuedAt = Math.floor(Date.now() / 1000);

  const sent = await sendGmailOtpEmail({
    accessToken: googleAuth.accessToken,
    toEmail,
    fromEmail: googleAuth.connection.email || toEmail,
    username: preUser.username,
    role: preUser.role,
    otp,
  });

  if (!sent.ok) {
    return jsonResponse(
      { error: sent.error, needsReauth: sent.needsReauth },
      sent.needsReauth ? 403 : 502
    );
  }

  const otpToken = await signToken<EmailOtpTokenPayload>(
    {
      userId: preUser.id,
      codeHash,
      toEmail,
      issuedAt,
    },
    secret,
    600 // 10 minutes
  );

  const headers = new Headers();
  headers.append('Set-Cookie', makeCookie(EMAIL_OTP_COOKIE, otpToken, 600, request.url));

  return jsonResponse({ ok: true, toEmail, expiresInSeconds: 600 }, 200, headers);
};
