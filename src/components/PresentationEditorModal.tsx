import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, FolderOpen, HardDrive, Plus, Trash2, Upload, X } from 'lucide-react';
import { parseDriveUrl } from '../../shared/drive';
import type {
  DriveFileItem,
  FileType,
  LinkType,
  Presentation,
  PresentationInput,
  PresentationLink,
  PresentationStatus,
} from '../../shared/types';
import { api } from '../lib/api';

interface PresentationEditorModalProps {
  open: boolean;
  initialDate: string;
  editing: Presentation | null;
  prefillDriveFile?: DriveFileItem | null;
  driveConnected?: boolean;
  onOpenDriveManager?: () => void;
  onClose: () => void;
  onSave: (input: PresentationInput, editingId?: number) => Promise<void>;
}

export function PresentationEditorModal({
  open,
  initialDate,
  editing,
  prefillDriveFile,
  driveConnected,
  onOpenDriveManager,
  onClose,
  onSave,
}: PresentationEditorModalProps) {
  const [presentationDate, setPresentationDate] = useState(initialDate);
  const [title, setTitle] = useState('');
  const [topicSummary, setTopicSummary] = useState('');
  const [speakerNotes, setSpeakerNotes] = useState('');
  const [driveUrl, setDriveUrl] = useState('');
  const [fileType, setFileType] = useState<FileType>('slides');
  const [status, setStatus] = useState<PresentationStatus>('planned');
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [tagsRaw, setTagsRaw] = useState('');
  const [links, setLinks] = useState<PresentationLink[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [uploadingToDrive, setUploadingToDrive] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [loadingDriveFiles, setLoadingDriveFiles] = useState(false);
  const driveUploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    setPickerOpen(false);
    if (editing) {
      setPresentationDate(editing.presentationDate);
      setTitle(editing.title);
      setTopicSummary(editing.topicSummary);
      setSpeakerNotes(editing.speakerNotes);
      setDriveUrl(editing.driveUrl);
      setFileType(editing.fileType);
      setStatus(editing.status || 'presented');
      setDurationMinutes(editing.durationMinutes ?? 30);
      setTagsRaw(editing.tags.join(', '));
      setLinks(editing.links.map((l) => ({ ...l })));
    } else if (prefillDriveFile) {
      setPresentationDate(initialDate);
      setTitle(prefillDriveFile.name.replace(/\.[^.]+$/, ''));
      setTopicSummary('');
      setSpeakerNotes('');
      setDriveUrl(prefillDriveFile.webViewLink);
      setFileType(prefillDriveFile.inferredFileType);
      setStatus('planned');
      setDurationMinutes(30);
      setTagsRaw('');
      setLinks([]);
    } else {
      setPresentationDate(initialDate);
      setTitle('');
      setTopicSummary('');
      setSpeakerNotes('');
      setDriveUrl('');
      setFileType('slides');
      setStatus('planned');
      setDurationMinutes(30);
      setTagsRaw('');
      setLinks([]);
    }
  }, [open, editing, initialDate, prefillDriveFile]);

  const drivePreview = useMemo(() => {
    const trimmed = driveUrl.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('/sample-decks/')) {
      return {
        isValid: true,
        isGoogleDrive: false,
        embedUrl: trimmed,
        fileId: '',
        inferredFileType: 'slides' as FileType,
        error: undefined as string | undefined,
      };
    }
    return parseDriveUrl(trimmed, fileType);
  }, [driveUrl, fileType]);

  if (!open) return null;

  const addLinkRow = () => {
    setLinks((prev) => [
      ...prev,
      { label: '', url: '', linkType: 'external', relatedDate: '' },
    ]);
  };

  const updateLinkRow = (idx: number, patch: Partial<PresentationLink>) => {
    setLinks((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if (patch.linkType === 'related_topic' && next.relatedDate && !next.url) {
          next.url = `#date:${next.relatedDate}`;
        }
        if (patch.relatedDate) {
          next.url = `#date:${patch.relatedDate}`;
        }
        return next;
      })
    );
  };

  const removeLinkRow = (idx: number) => {
    setLinks((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const tags = tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const cleanedLinks = links
        .filter((l) => l.label.trim() && (l.url.trim() || l.relatedDate))
        .map((l) => ({
          label: l.label.trim(),
          url: l.relatedDate ? `#date:${l.relatedDate}` : l.url.trim(),
          linkType: l.linkType,
          relatedDate: l.linkType === 'related_topic' && l.relatedDate ? l.relatedDate : null,
        }));

      await onSave(
        {
          presentationDate,
          title,
          topicSummary,
          speakerNotes,
          driveUrl,
          fileType,
          status,
          durationMinutes,
          tags,
          links: cleanedLinks,
        },
        editing?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save presentation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-300 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-slate-950">
              {editing ? 'Edit Presentation Entry' : 'Log New Presentation'}
            </h2>
            <p className="text-xs text-slate-600">
              Paste any shareable Google Drive / Slides / PDF URL to embed automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-700">
                Presentation Date
              </label>
              <input
                type="date"
                required
                value={presentationDate}
                onChange={(e) => setPresentationDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-950 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-700">
                File Format
              </label>
              <select
                value={fileType}
                onChange={(e) => setFileType(e.target.value as FileType)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-950 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="slides">Google Slides</option>
                <option value="pptx">PowerPoint (.pptx)</option>
                <option value="pdf">PDF Document</option>
                <option value="doc">Google Docs</option>
                <option value="sheet">Google Sheets</option>
                <option value="other">Other Resource</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-700">
                Process Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PresentationStatus)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-950 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="planned">Planned</option>
                <option value="in_progress">In Progress</option>
                <option value="presented">Presented</option>
                <option value="needs_revision">Needs Revision</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-700">
                Duration (mins)
              </label>
              <input
                type="number"
                min={0}
                step={5}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-950 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-700">
              Topic Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Distributed Caching & Edge Routing Review"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-950 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-700">
                Google Drive Share Link (or Upload / Pick from Drive)
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {driveConnected ? (
                  <>
                    <input
                      ref={driveUploadRef}
                      type="file"
                      accept=".ppt,.pptx,.pdf,.doc,.docx,.xls,.xlsx,.key,.txt,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setError('');
                        setUploadingToDrive(true);
                        try {
                          const res = await api.uploadDriveFile(f, {
                            sharePublic: true,
                            useFolder: true,
                          });
                          setDriveUrl(res.file.webViewLink);
                          setFileType(res.file.inferredFileType);
                          if (!title.trim()) {
                            setTitle(res.file.name.replace(/\.[^.]+$/, ''));
                          }
                        } catch (err) {
                          setError(
                            err instanceof Error ? err.message : 'Google Drive upload failed.'
                          );
                        } finally {
                          setUploadingToDrive(false);
                          if (driveUploadRef.current) driveUploadRef.current.value = '';
                        }
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingToDrive}
                      onClick={() => driveUploadRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-60"
                    >
                      <Upload className="h-3 w-3" />
                      {uploadingToDrive ? 'Uploading...' : 'Upload to Drive'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (pickerOpen) {
                          setPickerOpen(false);
                          return;
                        }
                        setPickerOpen(true);
                        setLoadingDriveFiles(true);
                        try {
                          const res = await api.listDriveFiles({ scope: 'all' });
                          setDriveFiles(
                            res.files.filter((f) => f.name !== 'daysync-calendar-data.json')
                          );
                        } catch (err) {
                          setError(
                            err instanceof Error ? err.message : 'Failed to load Drive files.'
                          );
                        } finally {
                          setLoadingDriveFiles(false);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                    >
                      <FolderOpen className="h-3 w-3" />
                      {pickerOpen ? 'Hide Drive Picker' : 'Pick from Drive'}
                    </button>
                  </>
                ) : (
                  onOpenDriveManager && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenDriveManager();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                    >
                      <HardDrive className="h-3 w-3" />
                      Link Google Drive to Upload Directly
                    </button>
                  )
                )}
              </div>
            </div>

            {pickerOpen && (
              <div className="mb-2.5 max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
                {loadingDriveFiles ? (
                  <div className="py-3 text-center text-xs text-slate-500">
                    Loading Google Drive files...
                  </div>
                ) : driveFiles.length === 0 ? (
                  <div className="py-3 text-center text-xs text-slate-500">
                    No files found in Google Drive.
                  </div>
                ) : (
                  <div className="space-y-1">
                    {driveFiles.map((df) => (
                      <button
                        key={df.id}
                        type="button"
                        onClick={() => {
                          setDriveUrl(df.webViewLink);
                          setFileType(df.inferredFileType);
                          if (!title.trim()) {
                            setTitle(df.name.replace(/\.[^.]+$/, ''));
                          }
                          setPickerOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-left text-xs transition hover:bg-blue-50"
                      >
                        <span className="truncate font-semibold text-slate-900">{df.name}</span>
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-700">
                          {df.inferredFileType}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <input
              type="text"
              required
              value={driveUrl}
              onChange={(e) => {
                const next = e.target.value;
                setDriveUrl(next);
                const parsed = parseDriveUrl(next);
                if (parsed.isValid && parsed.isGoogleDrive) {
                  setFileType(parsed.inferredFileType);
                }
              }}
              placeholder="https://drive.google.com/file/d/.../view or https://docs.google.com/presentation/d/.../edit"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-xs text-slate-950 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />

            {drivePreview && (
              <div
                className={`mt-2 rounded-xl border px-3 py-2 text-xs ${
                  drivePreview.isValid
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                {drivePreview.isValid ? (
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div className="min-w-0">
                      <div className="font-bold">
                        {drivePreview.isGoogleDrive
                          ? `Google Drive ID extracted: ${drivePreview.fileId}`
                          : 'Embeddable presentation URL ready'}
                      </div>
                      <div className="truncate font-mono text-[11px] text-emerald-700">
                        Embed URL: {drivePreview.embedUrl}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>{drivePreview.error}</div>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-700">
              Topic Summary
            </label>
            <input
              type="text"
              value={topicSummary}
              onChange={(e) => setTopicSummary(e.target.value)}
              placeholder="Brief 1-sentence summary shown in calendar tooltips and header"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-950 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-700">
              Quick Speaker Notes
            </label>
            <textarea
              rows={4}
              value={speakerNotes}
              onChange={(e) => setSpeakerNotes(e.target.value)}
              placeholder="Key talking points, demo cues, or Q&A reminders..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-950 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-700">
              Tags (comma separated)
            </label>
            <input
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="Architecture, Cloudflare, Security"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-950 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          {/* Related Links Builder */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Related Topics &amp; Reference Links
              </span>
              <button
                type="button"
                onClick={addLinkRow}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-800 transition hover:bg-slate-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Link
              </button>
            </div>

            {links.length === 0 ? (
              <p className="text-xs text-slate-500">
                Attach links to documentation, repos, or jump to another presentation date.
              </p>
            ) : (
              <div className="space-y-2.5">
                {links.map((link, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-xl border border-slate-200 bg-white p-2.5 sm:grid-cols-12"
                  >
                    <input
                      type="text"
                      placeholder="Link label"
                      value={link.label}
                      onChange={(e) => updateLinkRow(idx, { label: e.target.value })}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-950 sm:col-span-4"
                    />
                    <select
                      value={link.linkType}
                      onChange={(e) =>
                        updateLinkRow(idx, { linkType: e.target.value as LinkType })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-950 sm:col-span-3"
                    >
                      <option value="external">External</option>
                      <option value="docs">Docs</option>
                      <option value="repo">Repository</option>
                      <option value="related_topic">Calendar Date</option>
                    </select>
                    {link.linkType === 'related_topic' ? (
                      <input
                        type="date"
                        value={link.relatedDate ?? ''}
                        onChange={(e) =>
                          updateLinkRow(idx, { relatedDate: e.target.value })
                        }
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-950 sm:col-span-4"
                      />
                    ) : (
                      <input
                        type="url"
                        placeholder="https://..."
                        value={link.url}
                        onChange={(e) => updateLinkRow(idx, { url: e.target.value })}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-950 sm:col-span-4"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => removeLinkRow(idx)}
                      aria-label="Remove link"
                      className="flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 sm:col-span-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Publish to Calendar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
