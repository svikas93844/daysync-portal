import { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  CheckSquare,
  Clock,
  Flame,
  Layers,
  Square,
  Tag,
} from 'lucide-react';
import type {
  DailyLog,
  DailyLogInput,
  Presentation,
  PresentationStatus,
  UserRole,
} from '../../shared/types';

interface ProgressDashboardProps {
  todayStr: string;
  presentations: Presentation[];
  dailyLogs: Record<string, DailyLog>;
  role: UserRole;
  onJumpToDate: (dateStr: string) => void;
  onToggleTaskFromDashboard: (input: DailyLogInput) => Promise<void>;
  onUpdatePresentationStatus: (
    presentation: Presentation,
    status: PresentationStatus
  ) => Promise<void>;
}

function addDaysIso(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function diffDaysIso(earlier: string, later: string): number {
  const [y1, m1, d1] = earlier.split('-').map(Number);
  const [y2, m2, d2] = later.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86_400_000);
}

function formatDuration(totalMinutes: number): string {
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function ProgressDashboard({
  todayStr,
  presentations,
  dailyLogs,
  role,
  onJumpToDate,
  onToggleTaskFromDashboard,
  onUpdatePresentationStatus,
}: ProgressDashboardProps) {
  const isEditor = role === 'editor';

  const metrics = useMemo(() => {
    const activeDates = new Set<string>();
    const dateScore = new Map<
      string,
      { topics: number; tasksDone: number; tasksTotal: number; minutes: number }
    >();

    const touch = (d: string) => {
      if (!dateScore.has(d)) {
        dateScore.set(d, { topics: 0, tasksDone: 0, tasksTotal: 0, minutes: 0 });
      }
      return dateScore.get(d)!;
    };

    let presentedCount = 0;
    let needsRevisionCount = 0;
    let inProgressCount = 0;
    let plannedCount = 0;
    let totalTopicMinutes = 0;

    for (const p of presentations) {
      const st = p.status || 'presented';
      if (st === 'presented') presentedCount++;
      else if (st === 'needs_revision') needsRevisionCount++;
      else if (st === 'in_progress') inProgressCount++;
      else plannedCount++;

      const dur = p.durationMinutes ?? 30;
      totalTopicMinutes += dur;

      const s = touch(p.presentationDate);
      s.topics += 1;
      s.minutes += dur;
      activeDates.add(p.presentationDate);
    }

    let totalTasks = 0;
    let doneTasks = 0;
    let totalDailyMinutes = 0;

    for (const [dateKey, log] of Object.entries(dailyLogs)) {
      const s = touch(dateKey);
      const tCount = log.tasks?.length ?? 0;
      const dCount = log.tasks?.filter((t) => t.done).length ?? 0;
      totalTasks += tCount;
      doneTasks += dCount;
      totalDailyMinutes += log.studyMinutes || 0;
      s.tasksTotal += tCount;
      s.tasksDone += dCount;
      s.minutes += log.studyMinutes || 0;

      if (dCount > 0 || (log.studyMinutes || 0) > 0 || Boolean(log.focusGoal?.trim())) {
        activeDates.add(dateKey);
      }
    }

    // Calculate consecutive streak ending today (or yesterday if nothing logged yet today)
    let streak = 0;
    let cursor = activeDates.has(todayStr) ? todayStr : addDaysIso(todayStr, -1);
    while (activeDates.has(cursor)) {
      streak++;
      cursor = addDaysIso(cursor, -1);
    }

    // 16 weeks (112 days) heatmap ending on Saturday of today's week (or today)
    const weeks: Array<Array<{ date: string; level: number; summary: string }>> = [];
    const totalDays = 16 * 7;
    const startDate = addDaysIso(todayStr, -(totalDays - 1));
    for (let w = 0; w < 16; w++) {
      const col: Array<{ date: string; level: number; summary: string }> = [];
      for (let d = 0; d < 7; d++) {
        const dt = addDaysIso(startDate, w * 7 + d);
        const info = dateScore.get(dt);
        const points = info
          ? info.topics * 2 + info.tasksDone + Math.floor(info.minutes / 30)
          : 0;
        const level =
          points === 0 ? 0 : points <= 1 ? 1 : points <= 3 ? 2 : points <= 5 ? 3 : 4;
        const summary = info
          ? `${dt}: ${info.topics} topic(s), ${info.tasksDone}/${info.tasksTotal} tasks, ${info.minutes}m`
          : `${dt}: No activity logged`;
        col.push({ date: dt, level, summary });
      }
      weeks.push(col);
    }

    // Revision Radar: Needs Revision first, then Presented >= 7 days ago
    const revisionItems = presentations
      .filter((p) => {
        if ((p.status || 'presented') === 'needs_revision') return true;
        if ((p.status || 'presented') === 'presented') {
          return diffDaysIso(p.presentationDate, todayStr) >= 7;
        }
        return false;
      })
      .sort((a, b) => {
        const aRev = a.status === 'needs_revision' ? 0 : 1;
        const bRev = b.status === 'needs_revision' ? 0 : 1;
        if (aRev !== bRev) return aRev - bRev;
        return a.presentationDate.localeCompare(b.presentationDate);
      });

    // Open tasks inbox across all dates
    const openTasks: Array<{ date: string; taskId: string; text: string; log: DailyLog }> = [];
    for (const [dateKey, log] of Object.entries(dailyLogs)) {
      for (const task of log.tasks ?? []) {
        if (!task.done) {
          openTasks.push({ date: dateKey, taskId: task.id, text: task.text, log });
        }
      }
    }
    openTasks.sort((a, b) => b.date.localeCompare(a.date));

    // Tag / Skill breakdown
    const tagMap = new Map<string, { count: number; presented: number; minutes: number }>();
    for (const p of presentations) {
      const tags = p.tags.length > 0 ? p.tags : ['General'];
      for (const t of tags) {
        const cur = tagMap.get(t) ?? { count: 0, presented: 0, minutes: 0 };
        cur.count += 1;
        if ((p.status || 'presented') === 'presented') cur.presented += 1;
        cur.minutes += p.durationMinutes ?? 30;
        tagMap.set(t, cur);
      }
    }
    const tagStats = Array.from(tagMap.entries())
      .map(([tag, val]) => ({ tag, ...val }))
      .sort((a, b) => b.count - a.count || b.minutes - a.minutes);

    return {
      streak,
      presentedCount,
      needsRevisionCount,
      inProgressCount,
      plannedCount,
      totalStudyMinutes: totalDailyMinutes + totalTopicMinutes,
      totalTasks,
      doneTasks,
      weeks,
      revisionItems,
      openTasks,
      tagStats,
    };
  }, [presentations, dailyLogs, todayStr]);

  const completionPct =
    metrics.totalTasks > 0
      ? Math.round((metrics.doneTasks / metrics.totalTasks) * 100)
      : 0;

  const HEAT_CLASSES = [
    'bg-slate-100 border-slate-200',
    'bg-emerald-200 border-emerald-300',
    'bg-emerald-400 border-emerald-500',
    'bg-emerald-600 border-emerald-700',
    'bg-emerald-800 border-emerald-900',
  ];

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
              Active Streak
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
              <Flame className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-slate-950">
            {metrics.streak} {metrics.streak === 1 ? 'day' : 'days'}
          </div>
          <p className="mt-1 text-xs font-medium text-slate-600">
            Consecutive active presentation / study days
          </p>
        </div>

        <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
              Topics Progress
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
              <Layers className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-slate-950">
            {presentations.length}
          </div>
          <p className="mt-1 text-xs font-medium text-slate-600">
            {metrics.presentedCount} presented · {metrics.needsRevisionCount} revision ·{' '}
            {metrics.plannedCount + metrics.inProgressCount} upcoming
          </p>
        </div>

        <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
              Total Process Time
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-slate-950">
            {formatDuration(metrics.totalStudyMinutes)}
          </div>
          <p className="mt-1 text-xs font-medium text-slate-600">
            Combined presentation &amp; daily study logs
          </p>
        </div>

        <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
              Checklist Completion
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <Award className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-extrabold text-slate-950">
              {completionPct}%
            </span>
            <span className="text-xs font-bold text-slate-600">
              ({metrics.doneTasks}/{metrics.totalTasks} tasks)
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Consistency Heatmap + Skill/Tag Breakdown */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* 16-Week Consistency Heatmap */}
        <section className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm xl:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-950">
                16-Week Consistency Heatmap
              </h2>
              <p className="text-xs text-slate-600">
                Click any day square to jump straight to that date in the Calendar.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <span>Less</span>
              {HEAT_CLASSES.map((cls, i) => (
                <span key={i} className={`h-3 w-3 rounded border ${cls}`} />
              ))}
              <span>More</span>
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="inline-grid grid-flow-col gap-1.5">
              {metrics.weeks.map((week, wi) => (
                <div key={wi} className="grid grid-rows-7 gap-1.5">
                  {week.map((day) => (
                    <button
                      key={day.date}
                      type="button"
                      title={day.summary}
                      onClick={() => onJumpToDate(day.date)}
                      className={`h-4 w-4 rounded border transition hover:scale-125 hover:ring-2 hover:ring-blue-500 sm:h-5 sm:w-5 ${
                        HEAT_CLASSES[day.level]
                      } ${day.date === todayStr ? 'ring-2 ring-blue-600' : ''}`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Skill / Tag Breakdown */}
        <section className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm xl:col-span-5">
          <div className="mb-4 flex items-center gap-2">
            <Tag className="h-4 w-4 text-blue-600" />
            <h2 className="font-display text-base font-extrabold text-slate-950">
              Topic &amp; Skill Coverage
            </h2>
          </div>

          {metrics.tagStats.length === 0 ? (
            <p className="text-xs text-slate-500">No tags logged yet.</p>
          ) : (
            <div className="max-h-52 space-y-3 overflow-y-auto pr-1">
              {metrics.tagStats.map((item) => {
                const maxCount = metrics.tagStats[0]?.count || 1;
                const widthPct = Math.max(12, Math.round((item.count / maxCount) * 100));
                return (
                  <div key={item.tag} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900">{item.tag}</span>
                      <span className="font-mono text-[11px] text-slate-600">
                        {item.count} {item.count === 1 ? 'topic' : 'topics'} ·{' '}
                        {formatDuration(item.minutes)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Revision Radar + Open Tasks Inbox */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Revision Radar */}
        <section className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              <h2 className="font-display text-base font-extrabold text-slate-950">
                Revision Radar
              </h2>
            </div>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
              {metrics.revisionItems.length} due
            </span>
          </div>

          {metrics.revisionItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-500">
              All caught up! Topics marked <strong>Needs Revision</strong> or presented 7+ days
              ago appear here for quick review.
            </div>
          ) : (
            <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {metrics.revisionItems.map((item) => {
                const ageDays = diffDaysIso(item.presentationDate, todayStr);
                const isExplicit = item.status === 'needs_revision';
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                            isExplicit
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {isExplicit ? 'Needs Revision' : `${ageDays}d ago`}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {item.presentationDate}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-sm font-bold text-slate-950">
                        {item.title}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isEditor && isExplicit && (
                        <button
                          type="button"
                          onClick={() => void onUpdatePresentationStatus(item, 'presented')}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark Reviewed
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onJumpToDate(item.presentationDate)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Open Tasks Inbox */}
        <section className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-indigo-600" />
              <h2 className="font-display text-base font-extrabold text-slate-950">
                Open Action Items
              </h2>
            </div>
            <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-900">
              {metrics.openTasks.length} pending
            </span>
          </div>

          {metrics.openTasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-500">
              Zero pending tasks across all dates. Add daily tasks on any calendar day!
            </div>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {metrics.openTasks.map((entry) => (
                <div
                  key={`${entry.date}-${entry.taskId}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5"
                >
                  <button
                    type="button"
                    disabled={!isEditor}
                    onClick={() => {
                      const nextTasks = entry.log.tasks.map((t) =>
                        t.id === entry.taskId ? { ...t, done: true } : t
                      );
                      void onToggleTaskFromDashboard({
                        date: entry.date,
                        focusGoal: entry.log.focusGoal,
                        reflection: entry.log.reflection,
                        studyMinutes: entry.log.studyMinutes,
                        tasks: nextTasks,
                      });
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <Square className="h-4 w-4 shrink-0 text-slate-400" />
                    <span className="truncate text-xs font-semibold text-slate-900">
                      {entry.text}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onJumpToDate(entry.date)}
                    className="shrink-0 rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-[10px] font-bold text-slate-700 hover:bg-slate-100"
                  >
                    {entry.date}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
