export function encodeRfc2822Base64Url(rawMessage: string): string {
  const bytes = new TextEncoder().encode(rawMessage);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sendGmailPlainTextEmail(params: {
  accessToken: string;
  toEmail: string;
  fromEmail: string;
  subject: string;
  bodyText: string;
  actionLabel: string;
}): Promise<{ ok: true } | { ok: false; needsReauth: boolean; error: string }> {
  const rawMessage = [
    `From: DaySync Portal <${params.fromEmail}>`,
    `To: ${params.toEmail}`,
    `Subject: ${params.subject}`,
    `MIME-Version: 1.0`,
    `Content-Type: text/plain; charset="UTF-8"`,
    ``,
    params.bodyText,
  ].join('\r\n');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      raw: encodeRfc2822Base64Url(rawMessage),
    }),
  });

  if (res.ok) {
    return { ok: true };
  }

  const errText = await res.text();
  const isScopeOrDisabled =
    res.status === 403 ||
    errText.includes('insufficientPermissions') ||
    errText.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT') ||
    errText.includes('accessNotConfigured');

  if (isScopeOrDisabled) {
    return {
      ok: false,
      needsReauth: true,
      error:
        'Gmail Send permission is not enabled yet. Sign in with Google Authenticator once, enable Gmail API in Google Cloud Console, and click Re-link Google Account inside Google Drive Manager.',
    };
  }

  return {
    ok: false,
    needsReauth: false,
    error: `Failed to send ${params.actionLabel} (${res.status}): ${errText.slice(0, 180)}`,
  };
}

export async function sendGmailOtpEmail(params: {
  accessToken: string;
  toEmail: string;
  fromEmail: string;
  username: string;
  role: string;
  otp: string;
}): Promise<{ ok: true } | { ok: false; needsReauth: boolean; error: string }> {
  const bodyText = [
    `Hello,`,
    ``,
    `Your DaySync 6-digit login verification code for ${params.username} (${params.role}) is:`,
    ``,
    `    ${params.otp}`,
    ``,
    `This code expires in 2 minutes. If you did not attempt to sign in, ignore this email and change your DaySync password.`,
  ].join('\r\n');

  return sendGmailPlainTextEmail({
    accessToken: params.accessToken,
    toEmail: params.toEmail,
    fromEmail: params.fromEmail,
    subject: `DaySync Login OTP: ${params.otp}`,
    bodyText,
    actionLabel: 'Gmail OTP',
  });
}

export async function sendGmailPasswordRecoveryEmail(params: {
  accessToken: string;
  toEmail: string;
  fromEmail: string;
  username: string;
  role: string;
  recoveryPassword: string;
  expiresInMinutes: number;
}): Promise<{ ok: true } | { ok: false; needsReauth: boolean; error: string }> {
  const bodyText = [
    `Hello,`,
    ``,
    `Someone clicked "Forgot password" on DaySync for account ${params.username} (${params.role}).`,
    ``,
    `Use this temporary 1-time recovery password to sign in on the Login page:`,
    ``,
    `    ${params.recoveryPassword}`,
    ``,
    `Valid for ${params.expiresInMinutes} minutes. Once logged in, you can set a new permanent password in Passwords & 2FA.`,
    `Your existing password stays unchanged if you did not request this.`,
  ].join('\r\n');

  return sendGmailPlainTextEmail({
    accessToken: params.accessToken,
    toEmail: params.toEmail,
    fromEmail: params.fromEmail,
    subject: `DaySync Password Recovery for ${params.username}`,
    bodyText,
    actionLabel: 'recovery password email',
  });
}
