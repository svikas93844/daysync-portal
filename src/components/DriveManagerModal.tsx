import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Cloud,
  Copy,
  Edit2,
  ExternalLink,
  FileUp,
  FolderOpen,
  Globe,
  HardDrive,
  Lock,
  RefreshCw,
  Search,
  Trash2,
  Unlink,
  Upload,
  X,
} from 'lucide-react';
import type { DriveFileItem, DriveStatusResponse } from '../../shared/types';
import { api } from '../lib/api';

interface DriveManagerModalProps {
  open: boolean;
  onClose: () => void;
  onAttachToCalendar: (file: DriveFileItem) => void;
  onDriveConnectionChanged?: (connected: boolean) => void;
}

function formatBytes(bytes: number): string {
  if (!bytes) return 'Google Doc';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DriveManagerModal({
  open,
  onClose,
  onAttachToCalendar,
  onDriveConnectionChanged,
}: DriveManagerModalProps) {
  const [status, setStatus] = useState<DriveStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  // OAuth config form
  const [showConfigForm, setShowConfigForm] = useState(false);
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);
  const [copiedRedirect, setCopiedRedirect] = useState(false);

  // Drive files
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [scope, setScope] = useState<'folder' | 'all'>('folder');
  const [search, setSearch] = useState('');

  // Upload
  const [uploading, setUploading] = useState(false);
  const [sharePublicOnUpload, setSharePublicOnUpload] = useState(true);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  // Rename / Replace
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [busyFileId, setBusyFileId] = useState<string | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadFiles = useCallback(async (activeScope: 'folder' | 'all', query: string) => {
    setLoadingFiles(true);
    setError('');
    try {
      const res = await api.listDriveFiles({ scope: activeScope, q: query });
      setFiles(res.files);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to list Google Drive files.');
    } finally {
      setLoadingFiles(false);
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    setLoadingStatus(true);
    setError('');
    try {
      const st = await api.getDriveStatus();
      setStatus(st);
      onDriveConnectionChanged?.(st.connected);
      if (st.connected) {
        await loadFiles(scope, search);
      } else {
        setFiles([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check Google Drive status.');
    } finally {
      setLoadingStatus(false);
    }
  }, [loadFiles, onDriveConnectionChanged, scope, search]);

  useEffect(() => {
    if (open) {
      setNotice('');
      void refreshStatus();
    }
  }, [open, refreshStatus]);

  if (!open) return null;

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavingConfig(true);
    try {
      await api.saveDriveOAuthConfig(clientId, clientSecret);
      setClientId('');
      setClientSecret('');
      setShowConfigForm(false);
      setNotice('Google OAuth credentials saved. Click "Connect Google Drive" below.');
      await refreshStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save credentials.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleConnect = async () => {
    setError('');
    try {
      const res = await api.getDriveAuthUrl();
      window.location.href = res.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not initiate Google sign-in.');
    }
  };

  const handleDisconnect = async () => {
    if (!window.confirm('Disconnect your Google Drive account from DaySync?')) return;
    setError('');
    await api.disconnectDrive();
    setNotice('Google Drive disconnected.');
    await refreshStatus();
  };

  const handleUploadFile = async (file: File) => {
    setError('');
    setNotice('');
    setUploading(true);
    try {
      const res = await api.uploadDriveFile(file, {
        sharePublic: sharePublicOnUpload,
        useFolder: true,
      });
      setNotice(`Uploaded "${res.file.name}" to Google Drive.`);
      await loadFiles(scope, search);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  const handleRenameSubmit = async (fileId: string) => {
    if (!renameValue.trim()) return;
    setBusyFileId(fileId);
    setError('');
    try {
      await api.updateDriveFileMeta(fileId, { name: renameValue.trim() });
      setRenamingId(null);
      setNotice('Renamed file on Google Drive.');
      await loadFiles(scope, search);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rename failed.');
    } finally {
      setBusyFileId(null);
    }
  };

  const handleToggleShare = async (item: DriveFileItem) => {
    setBusyFileId(item.id);
    setError('');
    try {
      await api.updateDriveFileMeta(item.id, { sharePublic: !item.shared });
      setNotice(
        !item.shared
          ? `"${item.name}" is now viewable via link for conference room embedding.`
          : `"${item.name}" link sharing disabled.`
      );
      await loadFiles(scope, search);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update sharing permission.');
    } finally {
      setBusyFileId(null);
    }
  };

  const handleReplaceContent = async (file: File) => {
    if (!replaceTargetId) return;
    setBusyFileId(replaceTargetId);
    setError('');
    try {
      const res = await api.replaceDriveFileContent(replaceTargetId, file);
      setNotice(`Replaced contents of "${res.file.name}" in Google Drive (File ID preserved).`);
      await loadFiles(scope, search);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File replacement failed.');
    } finally {
      setBusyFileId(null);
      setReplaceTargetId(null);
      if (replaceInputRef.current) replaceInputRef.current.value = '';
    }
  };

  const handleDelete = async (item: DriveFileItem) => {
    if (
      !window.confirm(
        `Permanently delete "${item.name}" from your Google Drive? This cannot be undone.`
      )
    ) {
      return;
    }
    setBusyFileId(item.id);
    setError('');
    try {
      await api.deleteDriveFile(item.id);
      setNotice(`Deleted "${item.name}" from Google Drive.`);
      await loadFiles(scope, search);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusyFileId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-950">
                Google Drive Repository Manager
              </h2>
              <p className="text-xs text-slate-600">
                Upload, rename, replace, share, or delete presentation files directly in your Google Drive.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google Drive Manager"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
              {notice}
            </div>
          )}

          {loadingStatus && !status ? (
            <div className="py-10 text-center text-sm font-medium text-slate-500">
              Checking Google Drive connection...
            </div>
          ) : status && (!status.oauthConfigured || showConfigForm) ? (
            /* Step A: OAuth Client ID / Secret Configuration */
            <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-extrabold text-slate-950">
                    Link Your Google Drive OAuth App
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    To let DaySync upload, alter, and delete files in your personal Google Drive,
                    create a free OAuth Client ID in Google Cloud Console (with Google Drive API enabled)
                    and add this Authorized Redirect URI:
                  </p>
                </div>
                {status.oauthConfigured && (
                  <button
                    type="button"
                    onClick={() => setShowConfigForm(false)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700"
                  >
                    Back
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-blue-200 bg-white px-3.5 py-2">
                <code className="truncate font-mono text-xs font-semibold text-blue-900">
                  {status.redirectUri}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(status.redirectUri);
                    setCopiedRedirect(true);
                    window.setTimeout(() => setCopiedRedirect(false), 2000);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 hover:bg-blue-100"
                >
                  {copiedRedirect ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedRedirect ? 'Copied' : 'Copy URI'}
                </button>
              </div>

              <form onSubmit={handleSaveConfig} className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Google OAuth Client ID
                  </label>
                  <input
                    type="text"
                    required
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    placeholder="123456789-abc....apps.googleusercontent.com"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-950 outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Google OAuth Client Secret
                  </label>
                  <input
                    type="password"
                    required
                    value={clientSecret}
                    onChange={(e) => setClientSecret(e.target.value)}
                    placeholder="GOCSPX-..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-950 outline-none focus:border-blue-600"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center justify-between pt-1">
                  <a
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline"
                  >
                    Open Google Cloud Console
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="submit"
                    disabled={savingConfig}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {savingConfig ? 'Saving...' : 'Save OAuth Credentials'}
                  </button>
                </div>
              </form>
            </div>
          ) : status && !status.connected ? (
            /* Step B: Connect Button */
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
                <Cloud className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-display text-lg font-extrabold text-slate-950">
                Connect Your Google Drive Account
              </h3>
              <p className="mt-1 max-w-md text-sm text-slate-600">
                Authorize DaySync to manage your <span className="font-semibold">DaySync Presentations</span> folder so you can upload, replace, rename, and delete files directly here.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleConnect()}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
                >
                  <HardDrive className="h-4 w-4" />
                  Sign In &amp; Link Google Drive
                </button>
                <button
                  type="button"
                  onClick={() => setShowConfigForm(true)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  Update OAuth Keys
                </button>
              </div>
            </div>
          ) : status?.connected ? (
            /* Step C: Connected File Manager */
            <>
              {/* Account Status Banner */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  <div className="text-xs">
                    <div className="font-bold text-emerald-950">
                      Connected as {status.email}
                    </div>
                    <div className="text-emerald-800">
                      Default upload folder: <span className="font-semibold">DaySync Presentations</span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleConnect()}
                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Re-link (Drive + Gmail OTP)
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowConfigForm(true)}
                    className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    OAuth Keys
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDisconnect()}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                  >
                    <Unlink className="h-3.5 w-3.5" />
                    Disconnect
                  </button>
                </div>
              </div>

              {/* Direct Upload Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div>
                  <div className="text-sm font-extrabold text-slate-950">
                    Upload Project / Deck to Google Drive
                  </div>
                  <label className="mt-1 inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={sharePublicOnUpload}
                      onChange={(e) => setSharePublicOnUpload(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    Automatically enable "Anyone with link can view" for conference room embeds
                  </label>
                </div>
                <div>
                  <input
                    ref={uploadInputRef}
                    type="file"
                    accept=".ppt,.pptx,.pdf,.doc,.docx,.xls,.xlsx,.key,.txt,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadFile(f);
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => uploadInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
                  >
                    <Upload className="h-4 w-4" />
                    {uploading ? 'Uploading to Drive...' : 'Upload File to Drive'}
                  </button>
                </div>
              </div>

              {/* Filter & Scope Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl border border-slate-300 bg-slate-100 p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setScope('folder');
                      void loadFiles('folder', search);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                      scope === 'folder'
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    DaySync Folder
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScope('all');
                      void loadFiles('all', search);
                    }}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      scope === 'all'
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All Drive Files
                  </button>
                </div>

                <div className="flex flex-1 items-center justify-end gap-2">
                  <div className="relative w-full max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void loadFiles(scope, search);
                      }}
                      placeholder="Filter Drive files..."
                      className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-950 outline-none focus:border-blue-600"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadFiles(scope, search)}
                    aria-label="Refresh Drive files"
                    className="rounded-xl border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-100"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Hidden file input for Replace Content */}
              <input
                ref={replaceInputRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleReplaceContent(f);
                }}
              />

              {/* Files Table / Cards */}
              {loadingFiles && files.length === 0 ? (
                <div className="py-8 text-center text-xs font-medium text-slate-500">
                  Loading files from Google Drive...
                </div>
              ) : files.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 py-10 text-center text-xs text-slate-500">
                  No files found in this view. Upload a file above or switch to "All Drive Files".
                </div>
              ) : (
                <div className="space-y-2">
                  {files.map((item) => {
                    const isBusy = busyFileId === item.id;
                    const isRenaming = renamingId === item.id;
                    const isCalendarDbFile = item.name === 'daysync-calendar-data.json';
                    return (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-slate-300"
                      >
                        <div className="min-w-0 flex-1">
                          {isRenaming ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={renameValue}
                                onChange={(e) => setRenameValue(e.target.value)}
                                className="w-full max-w-xs rounded-lg border border-blue-500 px-2.5 py-1 text-xs font-semibold text-slate-950 outline-none"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleRenameSubmit(item.id)}
                                className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-bold text-white"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenamingId(null)}
                                className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold text-slate-600"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-bold text-slate-950">
                                {item.name}
                              </span>
                              <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-white">
                                {item.inferredFileType}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  item.shared
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {item.shared ? (
                                  <>
                                    <Globe className="h-2.5 w-2.5" />
                                    Link Shared
                                  </>
                                ) : (
                                  <>
                                    <Lock className="h-2.5 w-2.5" />
                                    Private
                                  </>
                                )}
                              </span>
                            </div>
                          )}
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {formatBytes(item.size)} · ID: <span className="font-mono">{item.id}</span>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isCalendarDbFile ? (
                            <>
                              <span className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-800">
                                Calendar Database (Protected)
                              </span>
                              <a
                                href={item.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Open in Google Drive"
                                className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => onAttachToCalendar(item)}
                                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                              >
                                <CalendarPlus className="h-3.5 w-3.5" />
                                Attach to Date
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setRenamingId(item.id);
                                  setRenameValue(item.name);
                                }}
                                title="Rename file in Google Drive"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                                Rename
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setReplaceTargetId(item.id);
                                  replaceInputRef.current?.click();
                                }}
                                title="Upload a new file version replacing this Drive file"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                              >
                                <FileUp className="h-3.5 w-3.5" />
                                Replace
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleToggleShare(item)}
                                title="Toggle anyone-with-link view access"
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                              >
                                {item.shared ? 'Unshare' : 'Share'}
                              </button>

                              <a
                                href={item.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Open in Google Drive"
                                className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDelete(item)}
                                aria-label="Delete from Google Drive"
                                className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
