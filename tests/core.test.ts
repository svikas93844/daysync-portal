import { describe, expect, it } from 'vitest';
import { parseDriveUrl } from '../shared/drive';
import {
  buildDriveEmbedFromMime,
  inferFileTypeFromMime,
  mapDriveApiFile,
} from '../functions/_lib/google-drive';
import { filterAndSortPresentations } from '../functions/_lib/drive-calendar-store';
import { encodeRfc2822Base64Url } from '../functions/_lib/gmail';
import {
  DEFAULT_REMOTE_PERMISSIONS,
  generateSessionCode,
  getStepUpInfo,
  mergeRemotePermissions,
} from '../functions/_lib/remote';
import { REMOTE_STEPUP_COOKIE } from '../functions/_lib/cookies';
import {
  buildOtpAuthUri,
  decodeBase32,
  generateBase32Secret,
  generateNumericOtp6,
  generateRecoveryPassword,
  generateTotpCode,
  hashPassword,
  sha256Hex,
  signToken,
  verifyPassword,
  verifyToken,
  verifyTotpCode,
} from '../functions/_lib/crypto';

describe('Google Drive URL parser', () => {
  it('converts standard Drive file view URL to preview URL', () => {
    const res = parseDriveUrl(
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/view?usp=sharing'
    );
    expect(res.isValid).toBe(true);
    expect(res.isGoogleDrive).toBe(true);
    expect(res.fileId).toBe('1AbCdEfGhIjKlMnOpQrStUvWxYz123456');
    expect(res.embedUrl).toBe(
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/preview'
    );
  });

  it('converts Drive open?id= URL to preview URL', () => {
    const res = parseDriveUrl(
      'https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUvWxYz123456'
    );
    expect(res.isValid).toBe(true);
    expect(res.fileId).toBe('1AbCdEfGhIjKlMnOpQrStUvWxYz123456');
    expect(res.embedUrl).toBe(
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/preview'
    );
  });

  it('converts Google Slides edit URL to preview URL and infers slides type', () => {
    const res = parseDriveUrl(
      'https://docs.google.com/presentation/d/1XyZ9876543210AbCdEfGhIjK/edit#slide=id.p'
    );
    expect(res.isValid).toBe(true);
    expect(res.inferredFileType).toBe('slides');
    expect(res.embedUrl).toBe(
      'https://docs.google.com/presentation/d/1XyZ9876543210AbCdEfGhIjK/preview'
    );
  });

  it('uses drive.google.com/file/d/<ID>/preview for uploaded PPTX drivesdk links or pptx fileType', () => {
    const sdkUrl = parseDriveUrl(
      'https://docs.google.com/presentation/d/1Q0dwhankjQ28H_O3H7Pb2BxChoaM5ZR6/edit?usp=drivesdk'
    );
    expect(sdkUrl.isValid).toBe(true);
    expect(sdkUrl.inferredFileType).toBe('pptx');
    expect(sdkUrl.embedUrl).toBe(
      'https://drive.google.com/file/d/1Q0dwhankjQ28H_O3H7Pb2BxChoaM5ZR6/preview'
    );

    const explicitPptx = parseDriveUrl(
      'https://docs.google.com/presentation/d/1Q0dwhankjQ28H_O3H7Pb2BxChoaM5ZR6/edit?usp=sharing',
      'pptx'
    );
    expect(explicitPptx.embedUrl).toBe(
      'https://drive.google.com/file/d/1Q0dwhankjQ28H_O3H7Pb2BxChoaM5ZR6/preview'
    );
  });

  it('rejects empty or non-http URLs', () => {
    expect(parseDriveUrl('').isValid).toBe(false);
    expect(parseDriveUrl('javascript:alert(1)').isValid).toBe(false);
  });
});

describe('Auth & TOTP cryptography', () => {
  it('hashes and verifies passwords with PBKDF2-SHA256', async () => {
    const hash = await hashPassword('Editor@2026!');
    expect(await verifyPassword('Editor@2026!', hash)).toBe(true);
    expect(await verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('generates valid Base32 secrets and verifies TOTP codes (RFC 6238)', async () => {
    const secret = generateBase32Secret(20);
    expect(secret).toMatch(/^[A-Z2-7]+$/);
    expect(decodeBase32(secret).length).toBe(20);

    const now = 1700000000_000;
    const code = await generateTotpCode(secret, now);
    expect(code).toMatch(/^\d{6}$/);
    expect(await verifyTotpCode(secret, code, 1, now)).toBe(true);
    expect(await verifyTotpCode(secret, code, 1, now + 29_000)).toBe(true);
    expect(await verifyTotpCode(secret, '000000', 0, now)).toBe(
      code === '000000'
    );

    const uri = buildOtpAuthUri('DaySync', 'editor', secret);
    expect(uri).toContain('otpauth://totp/DaySync:editor');
    expect(uri).toContain(`secret=${secret}`);
  });

  it('signs and verifies HMAC-SHA256 session tokens', async () => {
    const secret = 'test-signing-secret';
    const token = await signToken({ userId: 1, role: 'editor', stage: 'session' }, secret, 60);
    const verified = await verifyToken<{ userId: number; role: string }>(token, secret);
    expect(verified?.userId).toBe(1);
    expect(verified?.role).toBe('editor');
    expect(await verifyToken(token, 'wrong-secret')).toBeNull();
  });
});

describe('Google Drive API mapping helpers', () => {
  it('infers format and embed URLs from Google MIME types', () => {
    expect(
      inferFileTypeFromMime('application/vnd.google-apps.presentation', 'Q4 Review')
    ).toBe('slides');
    expect(inferFileTypeFromMime('application/pdf', 'notes.pdf')).toBe('pdf');
    expect(
      inferFileTypeFromMime(
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'deck.pptx'
      )
    ).toBe('pptx');

    const slidesUrls = buildDriveEmbedFromMime(
      '1AbCdEfGhIjKlMnOp',
      'application/vnd.google-apps.presentation'
    );
    expect(slidesUrls.embedUrl).toBe(
      'https://docs.google.com/presentation/d/1AbCdEfGhIjKlMnOp/preview'
    );

    const mapped = mapDriveApiFile({
      id: '1AbCdEfGhIjKlMnOp',
      name: 'Architecture.pptx',
      mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      size: '204800',
      shared: true,
    });
    expect(mapped.inferredFileType).toBe('pptx');
    expect(mapped.shared).toBe(true);
    expect(mapped.embedUrl).toBe('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/preview');
  });

  it('filters and sorts Google Drive calendar store presentations by date, month, and query', () => {
    const items = [
      {
        id: 2,
        presentationDate: '2026-12-08',
        title: 'Solar Cells',
        topicSummary: 'Photovoltaics',
        speakerNotes: 'Notes',
        driveUrl: 'https://drive.google.com/file/d/123456789012345/view',
        driveEmbedUrl: 'https://drive.google.com/file/d/123456789012345/preview',
        driveFileId: '123456789012345',
        fileType: 'pptx' as const,
        tags: ['Energy'],
        createdBy: 'JERRY',
        createdAt: '2026-12-03',
        updatedAt: '2026-12-03',
        links: [],
      },
      {
        id: 1,
        presentationDate: '2026-12-03',
        title: 'Cloudflare Architecture',
        topicSummary: 'Edge compute',
        speakerNotes: '',
        driveUrl: 'https://drive.google.com/file/d/999999999999999/view',
        driveEmbedUrl: 'https://drive.google.com/file/d/999999999999999/preview',
        driveFileId: '999999999999999',
        fileType: 'slides' as const,
        tags: ['Cloud'],
        createdBy: 'JERRY',
        createdAt: '2026-12-03',
        updatedAt: '2026-12-03',
        links: [],
      },
    ];

    const sorted = filterAndSortPresentations(items, {});
    expect(sorted.map((x) => x.id)).toEqual([1, 2]);
    expect(filterAndSortPresentations(items, { query: 'solar' }).length).toBe(1);
    expect(filterAndSortPresentations(items, { date: '2026-12-03' })[0].title).toBe(
      'Cloudflare Architecture'
    );
  });

  it('generates 6-digit Gmail OTPs, hashes them, and base64url-encodes RFC 2822 emails', async () => {
    const otp = generateNumericOtp6();
    expect(otp).toMatch(/^\d{6}$/);
    const h1 = await sha256Hex(`1:${otp}:secret`);
    const h2 = await sha256Hex(`1:${otp}:secret`);
    expect(h1).toBe(h2);
    expect(h1.length).toBe(64);

    const encoded = encodeRfc2822Base64Url('Subject: Test\r\n\r\nCode: 123456');
    expect(encoded).not.toContain('+');
    expect(encoded).not.toContain('/');
    expect(encoded).not.toContain('=');
  });
});

describe('Remote workstation step-up & governance helpers', () => {
  it('generates 6-char session codes without ambiguous characters', () => {
    const code = generateSessionCode();
    expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  });

  it('provides full-control default permissions and requires valid user-bound step-up token', async () => {
    expect(DEFAULT_REMOTE_PERMISSIONS).toEqual({
      keyboardInput: true,
      mouseControl: true,
      clipboardSync: true,
      fileTransfer: true,
      screenOnly: false,
    });

    const env = { SESSION_SECRET: 'remote-stepup-secret' } as Parameters<typeof getStepUpInfo>[1];
    const unverifiedReq = new Request('https://daysync.pages.dev/api/remote/sessions');
    expect(await getStepUpInfo(unverifiedReq, env, 1)).toEqual({ verified: false });

    const token = await signToken(
      { userId: 1, purpose: 'remote_stepup', nonce: 'abc123' },
      env.SESSION_SECRET!,
      900
    );
    const verifiedReq = new Request('https://daysync.pages.dev/api/remote/sessions', {
      headers: { Cookie: `${REMOTE_STEPUP_COOKIE}=${token}` },
    });
    const ok = await getStepUpInfo(verifiedReq, env, 1);
    expect(ok.verified).toBe(true);
    expect(typeof ok.expiresAt).toBe('number');
    expect(await getStepUpInfo(verifiedReq, env, 2)).toEqual({ verified: false });
  });

  it('merges preset and partial permission updates onto defaults cleanly', () => {
    expect(mergeRemotePermissions(DEFAULT_REMOTE_PERMISSIONS, null)).toEqual(
      DEFAULT_REMOTE_PERMISSIONS
    );
    expect(
      mergeRemotePermissions(DEFAULT_REMOTE_PERMISSIONS, {
        mouseControl: false,
        keyboardInput: false,
        screenOnly: true,
      })
    ).toEqual({
      keyboardInput: false,
      mouseControl: false,
      clipboardSync: true,
      fileTransfer: true,
      screenOnly: true,
    });
  });

  it('generates temporary recovery passwords that hash and verify cleanly', async () => {
    const temp = generateRecoveryPassword();
    expect(temp).toMatch(/^DS-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{2}$/);
    const hash = await hashPassword(temp);
    expect(await verifyPassword(temp, hash)).toBe(true);
    expect(await verifyPassword(`${temp}x`, hash)).toBe(false);
  });
});

