import { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, CheckCircle2, ChevronLeft, ChevronRight, FileText, Layers } from 'lucide-react';
import type { DailyLog, Presentation } from '../../shared/types';

interface MonthlyCalendarProps {
  currentMonth: Date;
  selectedDate: string;
  todayStr: string;
  presentationsByDate: Map<string, Presentation[]>;
  dailyLogsByDate?: Record<string, DailyLog>;
  onMonthChange: (nextMonth: Date) => void;
  onSelectDate: (dateStr: string) => void;
  onJumpToday: () => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

export function MonthlyCalendar({
  currentMonth,
  selectedDate,
  todayStr,
  presentationsByDate,
  dailyLogsByDate,
  onMonthChange,
  onSelectDate,
  onJumpToday,
}: MonthlyCalendarProps) {
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const year = currentMonth.getFullYear();
  const monthIndex = currentMonth.getMonth();

  const monthLabel = currentMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const cells = useMemo(() => {
    const firstDay = new Date(year, monthIndex, 1).getDay();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const grid: Array<{ day: number | null; dateStr: string | null; colIndex: number }> = [];

    for (let i = 0; i < firstDay; i++) {
      grid.push({ day: null, dateStr: null, colIndex: i % 7 });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const colIndex = (firstDay + d - 1) % 7;
      grid.push({ day: d, dateStr: formatIsoDate(year, monthIndex, d), colIndex });
    }
    while (grid.length % 7 !== 0) {
      grid.push({ day: null, dateStr: null, colIndex: grid.length % 7 });
    }
    return grid;
  }, [year, monthIndex]);

  const prevMonth = () => onMonthChange(new Date(year, monthIndex - 1, 1));
  const nextMonth = () => onMonthChange(new Date(year, monthIndex + 1, 1));

  return (
    <section
      aria-label="Presentation Monthly Calendar"
      className="rounded-2xl border border-slate-300 bg-white p-4 shadow-sm sm:p-5"
    >
      {/* Calendar Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <CalendarIcon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-extrabold tracking-tight text-slate-950">
              {monthLabel}
            </h2>
            <p className="text-xs font-medium text-slate-600">
              Hover populated dates to preview topics
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Previous month"
            className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 transition hover:bg-slate-100 hover:text-slate-950"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onJumpToday}
            className="rounded-lg border border-blue-600 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
          >
            Today
          </button>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Next month"
            className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 transition hover:bg-slate-100 hover:text-slate-950"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="mb-1.5 grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="py-1 text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((cell, idx) => {
          if (!cell.day || !cell.dateStr) {
            return (
              <div
                key={`empty-${idx}`}
                className="h-14 rounded-xl bg-slate-50/70 sm:h-16"
                aria-hidden="true"
              />
            );
          }

          const dateStr = cell.dateStr;
          const topics = presentationsByDate.get(dateStr) ?? [];
          const dayLog = dailyLogsByDate?.[dateStr];
          const taskCount = dayLog?.tasks?.length ?? 0;
          const doneCount = dayLog?.tasks?.filter((t) => t.done).length ?? 0;
          const hasTopics = topics.length > 0;
          const hasLogActivity = taskCount > 0 || (dayLog?.studyMinutes ?? 0) > 0;
          const hasHoverInfo = hasTopics || hasLogActivity;
          const isToday = dateStr === todayStr;
          const isSelected = dateStr === selectedDate;
          const isHovered = hoveredDate === dateStr;

          // Keep floating tooltip inside grid bounds for edge columns
          const tooltipAlignClass =
            cell.colIndex <= 1
              ? 'left-0'
              : cell.colIndex >= 5
                ? 'right-0'
                : 'left-1/2 -translate-x-1/2';

          return (
            <div
              key={dateStr}
              className="relative"
              onMouseEnter={() => hasHoverInfo && setHoveredDate(dateStr)}
              onMouseLeave={() => setHoveredDate((prev) => (prev === dateStr ? null : prev))}
            >
              <button
                type="button"
                onClick={() => onSelectDate(dateStr)}
                onFocus={() => hasHoverInfo && setHoveredDate(dateStr)}
                onBlur={() => setHoveredDate((prev) => (prev === dateStr ? null : prev))}
                aria-label={`${dateStr}${hasTopics ? `, ${topics.length} presentation(s)` : ''}`}
                className={`group relative flex h-14 w-full flex-col items-start justify-between rounded-xl border p-1.5 text-left transition sm:h-16 sm:p-2 ${
                  isSelected
                    ? 'border-blue-700 bg-blue-600 text-white shadow-md ring-2 ring-blue-600/30'
                    : isToday
                      ? 'border-blue-600 bg-blue-50 text-slate-950 ring-2 ring-blue-500/30 hover:bg-blue-100'
                      : hasTopics
                        ? 'border-slate-300 bg-white text-slate-950 hover:border-blue-500 hover:bg-blue-50/50'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`text-xs font-bold sm:text-sm ${
                      isSelected
                        ? 'text-white'
                        : isToday
                          ? 'text-blue-700'
                          : 'text-slate-900'
                    }`}
                  >
                    {cell.day}
                  </span>

                  {isToday && (
                    <span
                      className={`rounded px-1 py-0.5 text-[9px] font-extrabold uppercase tracking-wide ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-blue-600 text-white'
                      }`}
                    >
                      Today
                    </span>
                  )}
                </div>

                {(hasTopics || hasLogActivity) && (
                  <div className="flex w-full items-center justify-between gap-1">
                    {hasTopics ? (
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : topics.some((t) => t.status === 'needs_revision')
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {topics.length > 1 ? (
                          <Layers className="h-2.5 w-2.5" />
                        ) : (
                          <FileText className="h-2.5 w-2.5" />
                        )}
                        {topics.length}
                      </span>
                    ) : (
                      <span />
                    )}

                    {taskCount > 0 && (
                      <span
                        className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-mono text-[9px] font-bold ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : doneCount === taskCount
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        {doneCount}/{taskCount}
                      </span>
                    )}
                  </div>
                )}
              </button>

              {/* Floating Preview Tooltip on Hover */}
              {hasHoverInfo && isHovered && (
                <div
                  role="tooltip"
                  className={`pointer-events-none absolute bottom-full z-40 mb-2 w-64 rounded-xl border border-slate-800 bg-slate-950 p-3 text-white shadow-2xl ${tooltipAlignClass}`}
                >
                  <div className="mb-1.5 flex items-center justify-between border-b border-slate-800 pb-1 text-[11px] font-bold text-blue-300">
                    <span>{dateStr}</span>
                    <span>
                      {topics.length} {topics.length === 1 ? 'Topic' : 'Topics'}
                    </span>
                  </div>
                  {topics.length > 0 && (
                    <ul className="space-y-1.5">
                      {topics.map((t) => (
                        <li key={t.id} className="text-xs leading-snug">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-white">{t.title}</span>
                            <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] uppercase text-amber-300">
                              {t.fileType}
                            </span>
                          </div>
                          {t.topicSummary && (
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">
                              {t.topicSummary}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                  {hasLogActivity && (
                    <div className="mt-2 border-t border-slate-800 pt-1.5 text-[11px] text-emerald-300">
                      {taskCount > 0 && <span>Tasks: {doneCount}/{taskCount} done</span>}
                      {taskCount > 0 && (dayLog?.studyMinutes ?? 0) > 0 && <span> · </span>}
                      {(dayLog?.studyMinutes ?? 0) > 0 && (
                        <span>{dayLog?.studyMinutes}m study logged</span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-200 pt-3 text-xs font-medium text-slate-600">
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border-2 border-blue-600 bg-blue-50" />
          <span>Today</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-emerald-100 ring-1 ring-emerald-400" />
          <span>Scheduled Topics</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-blue-600" />
          <span>Selected Date</span>
        </div>
      </div>
    </section>
  );
}
