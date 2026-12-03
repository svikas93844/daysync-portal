import type {
  AuthStatusResponse,
  DailyLog,
  DailyLogInput,
  DriveFileItem,
  DriveStatusResponse,
  Presentation,
  PresentationInput,
} from '../../shared/types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const isFormData = init?.body instanceof FormData;
  const headers = new Headers(init?.headers ?? {});
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getAuthStatus: () => requestJson<AuthStatusResponse>('/api/auth/status'),

  login: (username: string, password: string) =>
    requestJson<AuthStatusResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  verifyTotp: (code: string) =>
    requestJson<AuthStatusResponse>('/api/auth/verify-totp', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

  logout: () =>
    requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  setupTotpReenroll: () =>
    requestJson<{
      secret: string;
      otpauthUri: string;
      issuer: string;
      accountName: string;
      pendingToken: string;
    }>('/api/auth/totp/setup', {
      method: 'POST',
    }),

  confirmTotpReenroll: (pendingToken: string, code: string) =>
    requestJson<{ ok: boolean; totpEnabled: boolean }>('/api/auth/totp/confirm', {
      method: 'POST',
      body: JSON.stringify({ pendingToken, code }),
    }),

  changePassword: (payload: {
    targetRole?: 'editor' | 'viewer';
    currentPassword?: string;
    resetToken?: string;
    newPassword: string;
  }) =>
    requestJson<{ ok: boolean; username: string; role: 'editor' | 'viewer' }>('/api/auth/password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyPasswordResetTotp: (targetRole: 'editor' | 'viewer', code: string) =>
    requestJson<{
      ok: boolean;
      targetRole: 'editor' | 'viewer';
      verifiedWith: string;
      resetToken: string;
    }>('/api/auth/password/verify-totp', {
      method: 'POST',
      body: JSON.stringify({ targetRole, code }),
    }),

  getAccounts: () =>
    requestJson<{
      accounts: Array<{
        id: number;
        username: string;
        displayName: string;
        role: 'editor' | 'viewer';
        totpEnabled: boolean;
      }>;
    }>('/api/auth/accounts'),

  listPresentations: (params?: { month?: string; date?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.month) qs.set('month', params.month);
    if (params?.date) qs.set('date', params.date);
    if (params?.q) qs.set('q', params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson<{
      presentations: Presentation[];
      storage?: 'google_drive' | 'd1_fallback';
    }>(`/api/presentations${suffix}`);
  },

  createPresentation: (input: PresentationInput) =>
    requestJson<{ presentation: Presentation }>('/api/presentations', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updatePresentation: (id: number, input: PresentationInput) =>
    requestJson<{ presentation: Presentation }>(`/api/presentations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  deletePresentation: (id: number) =>
    requestJson<{ ok: boolean }>(`/api/presentations/${id}`, {
      method: 'DELETE',
    }),

  listDailyLogs: () =>
    requestJson<{
      dailyLogs: Record<string, DailyLog>;
      storage?: 'google_drive' | 'd1_fallback';
    }>('/api/daily-logs'),

  saveDailyLog: (input: DailyLogInput) =>
    requestJson<{
      dailyLog: DailyLog;
      storage?: 'google_drive' | 'd1_fallback';
    }>('/api/daily-logs', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  // Google Drive integration (Editor only)
  getDriveStatus: () => requestJson<DriveStatusResponse>('/api/drive/status'),

  saveDriveOAuthConfig: (clientId: string, clientSecret: string) =>
    requestJson<{ ok: boolean }>('/api/drive/config', {
      method: 'POST',
      body: JSON.stringify({ clientId, clientSecret }),
    }),

  getDriveAuthUrl: () => requestJson<{ url: string }>('/api/drive/auth-url'),

  disconnectDrive: () =>
    requestJson<{ ok: boolean }>('/api/drive/disconnect', {
      method: 'POST',
    }),

  listDriveFiles: (params?: { scope?: 'folder' | 'all'; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.scope) qs.set('scope', params.scope);
    if (params?.q) qs.set('q', params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson<{ files: DriveFileItem[]; folderId?: string }>(`/api/drive/files${suffix}`);
  },

  uploadDriveFile: (
    file: File,
    options?: { name?: string; sharePublic?: boolean; useFolder?: boolean }
  ) => {
    const form = new FormData();
    form.append('file', file);
    if (options?.name) form.append('name', options.name);
    form.append('sharePublic', String(options?.sharePublic ?? true));
    form.append('useFolder', String(options?.useFolder ?? true));
    return requestJson<{ file: DriveFileItem }>('/api/drive/upload', {
      method: 'POST',
      body: form,
    });
  },

  updateDriveFileMeta: (fileId: string, patch: { name?: string; sharePublic?: boolean }) =>
    requestJson<{ file: DriveFileItem }>(`/api/drive/files/${encodeURIComponent(fileId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  replaceDriveFileContent: (fileId: string, file: File, name?: string) => {
    const form = new FormData();
    form.append('file', file);
    if (name) form.append('name', name);
    return requestJson<{ file: DriveFileItem }>(`/api/drive/files/${encodeURIComponent(fileId)}`, {
      method: 'PATCH',
      body: form,
    });
  },

  deleteDriveFile: (fileId: string) =>
    requestJson<{ ok: boolean; deletedId: string }>(
      `/api/drive/files/${encodeURIComponent(fileId)}`,
      {
        method: 'DELETE',
      }
    ),
};
