import { useEffect, useRef, useState } from 'react';
import {
  CalendarPlus,
  Clock,
  Edit3,
  ExternalLink,
  FileCode2,
  Link2,
  Maximize2,
  Minimize2,
  Presentation as PresentationIcon,
  StickyNote,
  Tag,
  Trash2,
} from 'lucide-react';
import type { Presentation, PresentationStatus, UserRole } from '../../shared/types';

interface PresentationDetailProps {
  selectedDate: string;
  todayStr: string;
  presentations: Presentation[];
  role: UserRole;
  onAddForDate: (date: string) => void;
  onEdit: (presentation: Presentation) => void;
  onDelete: (presentation: Presentation) => void;
  onStatusChange?: (presentation: Presentation, status: PresentationStatus) => void;
  onNavigateDate: (dateStr: string) => void;
}

const STATUS_META: Record<
  PresentationStatus,
  { label: string; badgeClass: string }
> = {
  planned: {
    label: 'Planned',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
  },
  in_progress: {
    label: 'In Progress',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  presented: {
    label: 'Presented',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  needs_revision: {
    label: 'Needs Revision',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
  },
};

const NOTE_SIZE_CLASSES = {
  sm: 'text-sm leading-relaxed',
  md: 'text-base leading-relaxed',
  lg: 'text-lg leading-relaxed',
} as const;

export function PresentationDetail({
  selectedDate,
  todayStr,
  presentations,
  role,
  onAddForDate,
  onEdit,
  onDelete,
  onStatusChange,
  onNavigateDate,
}: PresentationDetailProps) {
  const [activeId, setActiveId] = useState<number | null>(null);
  const [noteSize, setNoteSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const viewerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (presentations.length === 0) {
      setActiveId(null);
      return;
    }
    if (!presentations.some((p) => p.id === activeId)) {
      setActiveId(presentations[0].id);
    }
  }, [presentations, activeId]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!viewerRef.current) return;
    if (!document.fullscreenElement) {
      await viewerRef.current.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const active = presentations.find((p) => p.id === activeId) ?? presentations[0] ?? null;

  const formattedDate = (() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    if (!y || !m || !d) return selectedDate;
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  })();

  return (
    <div className="space-y-5">
      {/* Selected Date Header Card */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-300 bg-white px-5 py-4 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xl font-extrabold text-slate-950">
              {formattedDate}
            </h2>
            {selectedDate === todayStr && (
              <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                Today
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm font-medium text-slate-600">
            {presentations.length === 0
              ? 'No presentations scheduled for this date'
              : `${presentations.length} ${presentations.length === 1 ? 'presentation topic' : 'presentation topics'} logged`}
          </p>
        </div>

        {role === 'editor' && (
          <button
            type="button"
            onClick={() => onAddForDate(selectedDate)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
          >
            <CalendarPlus className="h-4 w-4" />
            Add Topic for Date
          </button>
        )}
      </div>

      {/* Empty Date State */}
      {!active ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <PresentationIcon className="h-7 w-7" />
          </div>
          <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
            No presentation logged for {selectedDate}
          </h3>
          <p className="mt-1 max-w-md text-sm text-slate-600">
            Select a populated date on the calendar (marked with green badges), or{' '}
            {role === 'editor'
              ? 'log a new Google Drive slide deck and speaker notes for this day.'
              : 'switch to an Editor account to schedule materials for this date.'}
          </p>
          {role === 'editor' && (
            <button
              type="button"
              onClick={() => onAddForDate(selectedDate)}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700"
            >
              <CalendarPlus className="h-4 w-4" />
              Schedule Presentation Here
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Multi-Topic Switcher Tabs */}
          {presentations.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {presentations.map((item, idx) => {
                const selected = item.id === active.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveId(item.id)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-bold transition ${
                      selected
                        ? 'border-slate-950 bg-slate-950 text-white shadow-sm'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    <span className="rounded bg-white/15 px-1.5 py-0.5 text-[11px]">
                      #{idx + 1}
                    </span>
                    <span className="max-w-[260px] truncate">{item.title}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Active Topic Metadata & Embedded Slide Viewer */}
          <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
            <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-white">
                      {active.fileType}
                    </span>
                    {role === 'editor' && onStatusChange ? (
                      <select
                        value={active.status || 'presented'}
                        onChange={(e) =>
                          onStatusChange(active, e.target.value as PresentationStatus)
                        }
                        aria-label="Topic process status"
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-bold outline-none ${
                          STATUS_META[active.status || 'presented'].badgeClass
                        }`}
                      >
                        <option value="planned">Planned</option>
                        <option value="in_progress">In Progress</option>
                        <option value="presented">Presented</option>
                        <option value="needs_revision">Needs Revision</option>
                      </select>
                    ) : (
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                          STATUS_META[active.status || 'presented'].badgeClass
                        }`}
                      >
                        {STATUS_META[active.status || 'presented'].label}
                      </span>
                    )}
                    {typeof active.durationMinutes === 'number' && active.durationMinutes > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700">
                        <Clock className="h-3 w-3 text-slate-500" />
                        {active.durationMinutes}m
                      </span>
                    )}
                    {active.driveFileId && (
                      <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
                        Google Drive ID: {active.driveFileId.slice(0, 12)}…
                      </span>
                    )}
                    {active.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700"
                      >
                        <Tag className="h-3 w-3 text-blue-600" />
                        {tag}
                      </span>
                    ))}
                  </div>
                  <h3 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-slate-950">
                    {active.title}
                  </h3>
                  {active.topicSummary && (
                    <p className="mt-1 text-sm leading-relaxed text-slate-700">
                      {active.topicSummary}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void toggleFullscreen()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-100"
                  >
                    {isFullscreen ? (
                      <>
                        <Minimize2 className="h-3.5 w-3.5" />
                        Exit Fullscreen
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3.5 w-3.5" />
                        Projector Fullscreen
                      </>
                    )}
                  </button>

                  {!active.driveUrl.startsWith('/sample-decks/') && (
                    <a
                      href={active.driveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-100"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open Source
                    </a>
                  )}

                  {role === 'editor' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onEdit(active)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(active)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Embedded Slide Viewer */}
            <div ref={viewerRef} className="relative bg-slate-950">
              <div className="aspect-video w-full">
                <iframe
                  key={active.driveEmbedUrl}
                  src={active.driveEmbedUrl}
                  title={active.title}
                  allow="autoplay; fullscreen"
                  allowFullScreen
                  referrerPolicy="no-referrer-when-downgrade"
                  className="h-full w-full border-0"
                />
              </div>
            </div>
          </div>

          {/* Speaker Notes + Related Topic & Resource Links */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Speaker Notes */}
            <section className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm lg:col-span-7">
              <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div className="flex items-center gap-2">
                  <StickyNote className="h-5 w-5 text-amber-600" />
                  <h4 className="font-display text-base font-extrabold text-slate-950">
                    Quick Speaker Notes
                  </h4>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-bold">
                  {(['sm', 'md', 'lg'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setNoteSize(sz)}
                      className={`rounded-md px-2 py-0.5 uppercase transition ${
                        noteSize === sz
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              {active.speakerNotes ? (
                <div
                  className={`whitespace-pre-wrap font-medium text-slate-800 ${NOTE_SIZE_CLASSES[noteSize]}`}
                >
                  {active.speakerNotes}
                </div>
              ) : (
                <p className="text-sm italic text-slate-500">
                  No speaker notes added for this presentation.
                </p>
              )}
            </section>

            {/* Related Topics & Reference Links */}
            <section className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm lg:col-span-5">
              <div className="mb-3 flex items-center gap-2 border-b border-slate-200 pb-2.5">
                <Link2 className="h-5 w-5 text-blue-600" />
                <h4 className="font-display text-base font-extrabold text-slate-950">
                  Related Topics &amp; Resources
                </h4>
              </div>

              {active.links.length === 0 ? (
                <p className="text-sm italic text-slate-500">
                  No reference links attached.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {active.links.map((link, idx) => {
                    const isDateJump = Boolean(link.relatedDate);
                    if (isDateJump && link.relatedDate) {
                      return (
                        <li key={link.id ?? idx}>
                          <button
                            type="button"
                            onClick={() => onNavigateDate(link.relatedDate!)}
                            className="flex w-full items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-left transition hover:border-blue-400 hover:bg-blue-100/70"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-sm font-bold text-blue-900">
                                {link.label}
                              </div>
                              <div className="font-mono text-[11px] font-medium text-blue-700">
                                Jump to calendar date: {link.relatedDate}
                              </div>
                            </div>
                            <span className="shrink-0 rounded-md bg-blue-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                              Topic
                            </span>
                          </button>
                        </li>
                      );
                    }

                    return (
                      <li key={link.id ?? idx}>
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 transition hover:border-slate-400 hover:bg-slate-100"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-slate-900">
                              {link.label}
                            </div>
                            <div className="truncate text-xs text-slate-600">{link.url}</div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-slate-700 border border-slate-200">
                              <FileCode2 className="h-3 w-3" />
                              {link.linkType}
                            </span>
                            <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                          </div>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
