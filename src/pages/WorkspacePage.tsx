import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar as CalendarTabIcon,
  CalendarCheck2,
  Eye,
  HardDrive,
  LogOut,
  Pencil,
  Plus,
  Search,
  Settings,
  X,
} from 'lucide-react';
import type {
  DailyLog,
  DailyLogInput,
  DriveFileItem,
  Presentation,
  PresentationInput,
  PresentationStatus,
} from '../../shared/types';
import { DailyTrackerPanel } from '../components/DailyTrackerPanel';
import { DriveManagerModal } from '../components/DriveManagerModal';
import { MonthlyCalendar, formatIsoDate } from '../components/MonthlyCalendar';
import { PresentationDetail } from '../components/PresentationDetail';
import { PresentationEditorModal } from '../components/PresentationEditorModal';
import { ProgressDashboard } from '../components/ProgressDashboard';
import { SecuritySettingsModal } from '../components/SecuritySettingsModal';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

function getTodayIso(): string {
  const now = new Date();
  return formatIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

export function WorkspacePage() {
  const { user, logout } = useAuth();
  const todayStr = useMemo(() => getTodayIso(), []);

  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [viewMode, setViewMode] = useState<'calendar' | 'dashboard'>('calendar');
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [dailyLogs, setDailyLogs] = useState<Record<string, DailyLog>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Presentation | null>(null);
  const [editorDate, setEditorDate] = useState<string>(todayStr);
  const [prefillDriveFile, setPrefillDriveFile] = useState<DriveFileItem | null>(null);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [driveOpen, setDriveOpen] = useState(false);
  const [driveConnected, setDriveConnected] = useState(false);
  const [driveBanner, setDriveBanner] = useState('');
  const [storageMode, setStorageMode] = useState<'google_drive' | 'd1_fallback' | null>(null);

  const loadPresentations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [presRes, logsRes] = await Promise.all([
        api.listPresentations(),
        api.listDailyLogs().catch(() => ({ dailyLogs: {} as Record<string, DailyLog> })),
      ]);
      setPresentations(presRes.presentations);
      setDailyLogs(logsRes.dailyLogs);
      setStorageMode(presRes.storage ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load presentations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPresentations();
  }, [loadPresentations]);

  useEffect(() => {
    if (user?.role !== 'editor') return;
    void api
      .getDriveStatus()
      .then((st) => setDriveConnected(st.connected))
      .catch(() => {});

    const params = new URLSearchParams(window.location.search);
    const driveParam = params.get('drive');
    if (driveParam === 'connected') {
      setDriveConnected(true);
      setDriveOpen(true);
      setDriveBanner('Google Drive linked successfully! You can now upload, alter, or delete files.');
      window.history.replaceState({}, '', window.location.pathname);
    } else if (driveParam === 'error') {
      const reason = params.get('reason') || 'oauth_failed';
      setError(`Google Drive connection failed (${reason}). Please retry from Google Drive Manager.`);
      setDriveOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [user?.role]);

  const presentationsByDate = useMemo(() => {
    const map = new Map<string, Presentation[]>();
    for (const p of presentations) {
      const list = map.get(p.presentationDate) ?? [];
      list.push(p);
      map.set(p.presentationDate, list);
    }
    return map;
  }, [presentations]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return presentations.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.topicSummary.toLowerCase().includes(q) ||
        p.speakerNotes.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        p.presentationDate.includes(q)
    );
  }, [presentations, searchQuery]);

  const selectedList = presentationsByDate.get(selectedDate) ?? [];

  const navigateToDate = (dateStr: string) => {
    setSelectedDate(dateStr);
    setViewMode('calendar');
    const [y, m] = dateStr.split('-').map(Number);
    if (y && m) {
      setCurrentMonth(new Date(y, m - 1, 1));
    }
    setSearchQuery('');
  };

  const handleJumpToday = () => {
    navigateToDate(todayStr);
  };

  const handleSave = async (input: PresentationInput, editingId?: number) => {
    if (editingId) {
      const res = await api.updatePresentation(editingId, input);
      setPresentations((prev) =>
        prev
          .map((p) => (p.id === editingId ? res.presentation : p))
          .sort((a, b) =>
            a.presentationDate !== b.presentationDate
              ? a.presentationDate.localeCompare(b.presentationDate)
              : a.id - b.id
          )
      );
    } else {
      const res = await api.createPresentation(input);
      setPresentations((prev) =>
        [...prev, res.presentation].sort((a, b) =>
          a.presentationDate !== b.presentationDate
            ? a.presentationDate.localeCompare(b.presentationDate)
            : a.id - b.id
        )
      );
    }
    navigateToDate(input.presentationDate);
  };

  const handleDelete = async (item: Presentation) => {
    const confirmed = window.confirm(
      `Delete "${item.title}" scheduled on ${item.presentationDate}?`
    );
    if (!confirmed) return;

    const previous = presentations;
    setError('');
    setPresentations((prev) => prev.filter((p) => p.id !== item.id));
    try {
      await api.deletePresentation(item.id);
    } catch (err) {
      setPresentations(previous);
      setError(err instanceof Error ? err.message : 'Failed to delete presentation.');
    }
  };

  const handleStatusChange = async (
    item: Presentation,
    nextStatus: PresentationStatus
  ) => {
    const previous = presentations;
    setPresentations((prev) =>
      prev.map((p) => (p.id === item.id ? { ...p, status: nextStatus } : p))
    );
    try {
      const res = await api.updatePresentation(item.id, {
        presentationDate: item.presentationDate,
        title: item.title,
        topicSummary: item.topicSummary,
        speakerNotes: item.speakerNotes,
        driveUrl: item.driveUrl,
        fileType: item.fileType,
        status: nextStatus,
        durationMinutes: item.durationMinutes ?? 30,
        tags: item.tags,
        links: item.links,
      });
      setPresentations((prev) =>
        prev.map((p) => (p.id === item.id ? res.presentation : p))
      );
    } catch (err) {
      setPresentations(previous);
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleSaveDailyLog = async (input: DailyLogInput) => {
    const optimistic: DailyLog = {
      ...input,
      updatedAt: new Date().toISOString(),
    };
    setDailyLogs((prev) => ({ ...prev, [input.date]: optimistic }));
    const res = await api.saveDailyLog(input);
    setDailyLogs((prev) => ({ ...prev, [input.date]: res.dailyLog }));
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-950">
      {/* High-Contrast Projector-Ready Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-300 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-white shadow-sm">
              <CalendarCheck2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-extrabold tracking-tight text-slate-950">
                  DaySync
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                    user.role === 'editor'
                      ? 'bg-blue-100 text-blue-800 border border-blue-200'
                      : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  }`}
                >
                  {user.role === 'editor' ? (
                    <>
                      <Pencil className="h-3 w-3" />
                      {user.username} · Editor
                    </>
                  ) : (
                    <>
                      <Eye className="h-3 w-3" />
                      {user.username} · Viewer (Read-Only)
                    </>
                  )}
                </span>
              </div>
              <p className="text-xs font-medium text-slate-600">
                Date-Centric Presentation &amp; Knowledge Portal
              </p>
            </div>
          </div>

          {/* Search & View Switcher */}
          <div className="flex flex-1 flex-wrap items-center justify-center gap-3 order-3 lg:order-2">
            {/* Calendar | Dashboard Switcher */}
            <div className="inline-flex rounded-xl border border-slate-300 bg-slate-100 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  viewMode === 'calendar'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                <CalendarTabIcon className="h-3.5 w-3.5" />
                Calendar
              </button>
              <button
                type="button"
                onClick={() => setViewMode('dashboard')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  viewMode === 'dashboard'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                Progress Dashboard
              </button>
            </div>

            <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topics, tags, notes, or YYYY-MM-DD..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-8 text-sm font-medium text-slate-950 placeholder-slate-500 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            {/* Quick Jump Search Results Dropdown */}
            {searchQuery.trim() && (
              <div className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-slate-300 bg-white p-1.5 shadow-xl">
                {searchResults.length === 0 ? (
                  <div className="px-3 py-4 text-center text-xs font-medium text-slate-500">
                    No presentations matched "{searchQuery}".
                  </div>
                ) : (
                  searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateToDate(item.presentationDate)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition hover:bg-blue-50"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-slate-900">
                          {item.title}
                        </div>
                        <div className="truncate text-xs text-slate-600">
                          {item.topicSummary || item.tags.join(', ')}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800">
                        {item.presentationDate}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
            </div>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2 order-2 lg:order-3">
            {user.role === 'editor' && (
              <>
                <button
                  type="button"
                  onClick={() => setDriveOpen(true)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition sm:text-sm ${
                    driveConnected
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <HardDrive className="h-4 w-4" />
                  <span className="hidden sm:inline">
                    {driveConnected ? 'Drive Linked' : 'Google Drive'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingItem(null);
                    setPrefillDriveFile(null);
                    setEditorDate(selectedDate);
                    setEditorOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 sm:text-sm"
                >
                  <Plus className="h-4 w-4" />
                  New Presentation
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setSecurityOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-100 sm:text-sm"
            >
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Passwords &amp; 2FA</span>
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 sm:text-sm"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Grid */}
      <main className="mx-auto max-w-[1480px] px-4 py-6 sm:px-6">
        {driveBanner && (
          <div className="mb-5 flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
            <span>{driveBanner}</span>
            <button
              type="button"
              onClick={() => setDriveBanner('')}
              className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {error && (
          <div className="mb-5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            {error}
          </div>
        )}

        {viewMode === 'dashboard' ? (
          <ProgressDashboard
            todayStr={todayStr}
            presentations={presentations}
            dailyLogs={dailyLogs}
            role={user.role}
            onJumpToDate={navigateToDate}
            onToggleTaskFromDashboard={handleSaveDailyLog}
            onUpdatePresentationStatus={handleStatusChange}
          />
        ) : (
          <div className="grid gap-6 xl:grid-cols-12">
            {/* Left Column: Monthly Calendar + Quick Stats */}
            <div className="space-y-5 xl:col-span-4">
              <MonthlyCalendar
                currentMonth={currentMonth}
                selectedDate={selectedDate}
                todayStr={todayStr}
                presentationsByDate={presentationsByDate}
                dailyLogsByDate={dailyLogs}
                onMonthChange={setCurrentMonth}
                onSelectDate={setSelectedDate}
                onJumpToday={handleJumpToday}
              />

              {/* Upcoming / Populated Dates Quick List */}
              <section className="rounded-2xl border border-slate-300 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-slate-900">
                    Logged Sessions ({presentations.length})
                  </h3>
                  {loading ? (
                    <span className="text-xs font-medium text-slate-500">Syncing...</span>
                  ) : storageMode === 'google_drive' ? (
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      Google Drive JSON
                    </span>
                  ) : storageMode === 'd1_fallback' ? (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      D1 Fallback
                    </span>
                  ) : null}
                </div>

                {presentations.length === 0 && !loading ? (
                  <p className="text-xs text-slate-500">No presentations logged yet.</p>
                ) : (
                  <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                    {presentations.map((p) => {
                      const isCurrent = p.presentationDate === selectedDate;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => navigateToDate(p.presentationDate)}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                            isCurrent
                              ? 'border-blue-600 bg-blue-50 text-blue-950'
                              : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold">{p.title}</div>
                            <div className="font-mono text-[11px] text-slate-600">
                              {p.presentationDate}
                            </div>
                          </div>
                          <span className="shrink-0 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-slate-700">
                            {p.fileType}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>

            {/* Right Column: Selected Date Workspace + Daily Process Tracker */}
            <div className="space-y-6 xl:col-span-8">
              <PresentationDetail
                selectedDate={selectedDate}
                todayStr={todayStr}
                presentations={selectedList}
                role={user.role}
                onAddForDate={(date) => {
                  setEditingItem(null);
                  setEditorDate(date);
                  setEditorOpen(true);
                }}
                onEdit={(item) => {
                  setEditingItem(item);
                  setEditorDate(item.presentationDate);
                  setEditorOpen(true);
                }}
                onDelete={(item) => void handleDelete(item)}
                onStatusChange={(item, status) => void handleStatusChange(item, status)}
                onNavigateDate={navigateToDate}
              />

              <DailyTrackerPanel
                selectedDate={selectedDate}
                dailyLog={dailyLogs[selectedDate]}
                allDailyLogs={dailyLogs}
                role={user.role}
                onSaveDailyLog={handleSaveDailyLog}
              />
            </div>
          </div>
        )}
      </main>

      {/* Editor Modal */}
      {user.role === 'editor' && (
        <>
          <PresentationEditorModal
            open={editorOpen}
            initialDate={editorDate}
            editing={editingItem}
            prefillDriveFile={prefillDriveFile}
            driveConnected={driveConnected}
            onOpenDriveManager={() => setDriveOpen(true)}
            onClose={() => {
              setEditorOpen(false);
              setPrefillDriveFile(null);
            }}
            onSave={handleSave}
          />
          <DriveManagerModal
            open={driveOpen}
            onClose={() => setDriveOpen(false)}
            onDriveConnectionChanged={setDriveConnected}
            onAttachToCalendar={(file) => {
              setDriveOpen(false);
              setEditingItem(null);
              setPrefillDriveFile(file);
              setEditorDate(selectedDate);
              setEditorOpen(true);
            }}
          />
        </>
      )}

      {/* Security Settings Modal */}
      <SecuritySettingsModal
        open={securityOpen}
        onClose={() => setSecurityOpen(false)}
      />
    </div>
  );
}
