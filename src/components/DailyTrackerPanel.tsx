import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Clock,
  CornerDownRight,
  ListTodo,
  Plus,
  Sparkles,
  Square,
  Target,
  Trash2,
} from 'lucide-react';
import type { DailyLog, DailyLogInput, DailyTask, UserRole } from '../../shared/types';

interface DailyTrackerPanelProps {
  selectedDate: string;
  dailyLog: DailyLog | undefined;
  allDailyLogs: Record<string, DailyLog>;
  role: UserRole;
  onSaveDailyLog: (input: DailyLogInput) => Promise<void>;
}

export function DailyTrackerPanel({
  selectedDate,
  dailyLog,
  allDailyLogs,
  role,
  onSaveDailyLog,
}: DailyTrackerPanelProps) {
  const isEditor = role === 'editor';

  const [focusGoal, setFocusGoal] = useState(dailyLog?.focusGoal ?? '');
  const [reflection, setReflection] = useState(dailyLog?.reflection ?? '');
  const [studyMinutes, setStudyMinutes] = useState(dailyLog?.studyMinutes ?? 0);
  const [tasks, setTasks] = useState<DailyTask[]>(dailyLog?.tasks ?? []);
  const [newTaskText, setNewTaskText] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setFocusGoal(dailyLog?.focusGoal ?? '');
    setReflection(dailyLog?.reflection ?? '');
    setStudyMinutes(dailyLog?.studyMinutes ?? 0);
    setTasks(dailyLog?.tasks ?? []);
    setSaveState('idle');
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
  }, [selectedDate, dailyLog?.updatedAt]);

  const carryOverTasks = useMemo(() => {
    const existingTexts = new Set(tasks.map((t) => t.text.trim().toLowerCase()));
    const openFromPast: DailyTask[] = [];
    for (const [dateKey, log] of Object.entries(allDailyLogs)) {
      if (dateKey >= selectedDate) continue;
      for (const task of log.tasks ?? []) {
        if (!task.done && !existingTexts.has(task.text.trim().toLowerCase())) {
          existingTexts.add(task.text.trim().toLowerCase());
          openFromPast.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            text: task.text,
            done: false,
          });
        }
      }
    }
    return openFromPast;
  }, [allDailyLogs, selectedDate, tasks]);

  const persistNow = async (next: {
    focusGoal: string;
    reflection: string;
    studyMinutes: number;
    tasks: DailyTask[];
  }) => {
    if (!isEditor) return;
    setSaveState('saving');
    try {
      await onSaveDailyLog({
        date: selectedDate,
        focusGoal: next.focusGoal,
        reflection: next.reflection,
        studyMinutes: next.studyMinutes,
        tasks: next.tasks,
      });
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  };

  const scheduleSave = (next: {
    focusGoal: string;
    reflection: string;
    studyMinutes: number;
    tasks: DailyTask[];
  }) => {
    if (!isEditor) return;
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void persistNow(next);
    }, 550);
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditor || !newTaskText.trim()) return;
    const nextTasks: DailyTask[] = [
      ...tasks,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: newTaskText.trim(),
        done: false,
      },
    ];
    setTasks(nextTasks);
    setNewTaskText('');
    void persistNow({ focusGoal, reflection, studyMinutes, tasks: nextTasks });
  };

  const toggleTask = (taskId: string) => {
    if (!isEditor) return;
    const nextTasks = tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t));
    setTasks(nextTasks);
    void persistNow({ focusGoal, reflection, studyMinutes, tasks: nextTasks });
  };

  const deleteTask = (taskId: string) => {
    if (!isEditor) return;
    const nextTasks = tasks.filter((t) => t.id !== taskId);
    setTasks(nextTasks);
    void persistNow({ focusGoal, reflection, studyMinutes, tasks: nextTasks });
  };

  const handleCarryOver = () => {
    if (!isEditor || carryOverTasks.length === 0) return;
    const nextTasks = [...tasks, ...carryOverTasks];
    setTasks(nextTasks);
    void persistNow({ focusGoal, reflection, studyMinutes, tasks: nextTasks });
  };

  const adjustMinutes = (delta: number) => {
    if (!isEditor) return;
    const nextMins = Math.max(0, studyMinutes + delta);
    setStudyMinutes(nextMins);
    void persistNow({ focusGoal, reflection, studyMinutes: nextMins, tasks });
  };

  const completedCount = tasks.filter((t) => t.done).length;

  return (
    <section
      aria-label="Daily Process and Task Tracker"
      className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm"
    >
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <ListTodo className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-display text-base font-extrabold text-slate-950">
              Daily Process &amp; Study Log ({selectedDate})
            </h3>
            <p className="text-xs text-slate-600">
              {tasks.length > 0
                ? `${completedCount} / ${tasks.length} tasks done · ${studyMinutes}m logged`
                : `${studyMinutes}m study/work logged today`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {saveState === 'saving' && (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 border border-amber-200">
              Saving...
            </span>
          )}
          {saveState === 'saved' && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 border border-emerald-200">
              Saved
            </span>
          )}
          {saveState === 'error' && (
            <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-800 border border-rose-200">
              Save failed
            </span>
          )}
        </div>
      </div>

      {/* Top Row: Focus Goal + Study Minutes */}
      <div className="mb-4 grid gap-4 md:grid-cols-12">
        <div className="md:col-span-8">
          <label className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
            <Target className="h-3.5 w-3.5 text-blue-600" />
            Today&apos;s Primary Goal / Focus
          </label>
          <input
            type="text"
            readOnly={!isEditor}
            value={focusGoal}
            onChange={(e) => {
              const val = e.target.value;
              setFocusGoal(val);
              scheduleSave({ focusGoal: val, reflection, studyMinutes, tasks });
            }}
            placeholder={
              isEditor
                ? 'e.g. Finalize Solar Cells slides & review React concurrent notes'
                : 'No focus goal logged for this date'
            }
            className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2 text-sm font-medium text-slate-950 outline-none focus:border-blue-600 focus:bg-white"
          />
        </div>

        <div className="md:col-span-4">
          <label className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
            <Clock className="h-3.5 w-3.5 text-emerald-600" />
            Study / Process Time
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              readOnly={!isEditor}
              value={studyMinutes}
              onChange={(e) => {
                const val = Math.max(0, Number(e.target.value) || 0);
                setStudyMinutes(val);
                scheduleSave({ focusGoal, reflection, studyMinutes: val, tasks });
              }}
              className="w-20 rounded-xl border border-slate-300 bg-slate-50/70 px-2.5 py-2 text-center font-mono text-sm font-bold text-slate-950 outline-none focus:border-blue-600 focus:bg-white"
            />
            <span className="text-xs font-bold text-slate-600">min</span>
            {isEditor && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => adjustMinutes(15)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
                >
                  +15m
                </button>
                <button
                  type="button"
                  onClick={() => adjustMinutes(30)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
                >
                  +30m
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Checklist + Reflection Grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Tasks */}
        <div className="lg:col-span-6">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Daily Action Checklist
            </span>
            {isEditor && carryOverTasks.length > 0 && (
              <button
                type="button"
                onClick={handleCarryOver}
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
              >
                <CornerDownRight className="h-3 w-3" />
                Carry over {carryOverTasks.length} open
              </button>
            )}
          </div>

          {isEditor && (
            <form onSubmit={handleAddTask} className="mb-2.5 flex gap-2">
              <input
                type="text"
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                placeholder="Add a task for today..."
                className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-950 outline-none focus:border-blue-600"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-slate-950 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>
          )}

          {tasks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
              No tasks added for {selectedDate}.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2"
                >
                  <button
                    type="button"
                    disabled={!isEditor}
                    onClick={() => toggleTask(task.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    {task.done ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <span
                      className={`text-xs font-semibold ${
                        task.done ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {task.text}
                    </span>
                  </button>
                  {isEditor && (
                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      aria-label="Delete task"
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Daily Reflection */}
        <div className="lg:col-span-6">
          <label className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            Daily Takeaways &amp; Progress Notes
          </label>
          <textarea
            rows={5}
            readOnly={!isEditor}
            value={reflection}
            onChange={(e) => {
              const val = e.target.value;
              setReflection(val);
              scheduleSave({ focusGoal, reflection: val, studyMinutes, tasks });
            }}
            placeholder={
              isEditor
                ? 'Summarize what you learned, blockers solved, or next review steps...'
                : 'No progress reflection logged for this date.'
            }
            className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-slate-950 outline-none focus:border-blue-600 focus:bg-white"
          />
        </div>
      </div>
    </section>
  );
}
