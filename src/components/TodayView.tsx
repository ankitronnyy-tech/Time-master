import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Pencil,
  Plus,
  Search,
  Trash2,
  CalendarDays,
  Bell,
  AlertCircle,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_MAP,
  PRIORITY_META,
  VALIDATION_LIMITS,
  type CalendarEvent,
  type CategoryType,
  type PriorityLevel,
  type ReminderItem,
  type TaskItem,
  type TimetableBlock,
} from '../types/models';
import {
  computeDailyProgress,
  formatDisplayDate,
  formatLongDate,
  formatMinutesAsHours,
  formatReminderTime,
  formatTime12h,
  getDueStatusLabel,
  getTodayKey,
  parseDateKey,
  validateTaskInput,
} from '../utils/schedule';
import { Modal } from './Modal';

type TaskFilter = 'all' | 'today' | 'high' | 'completed';

const REPEAT_SHORT: Record<ReminderItem['repeat'], string> = {
  once: 'One time',
  daily: 'Daily',
  weekdays: 'Weekdays',
  weekly: 'Weekly',
};

interface TodayViewProps {
  tasks: TaskItem[];
  timetable: TimetableBlock[];
  events: CalendarEvent[];
  reminders: ReminderItem[];
  dailyGoal: number;
  onSaveTask: (input: Omit<TaskItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  onToggleTask: (task: TaskItem) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onNavigate: (view: 'timetable' | 'calendar' | 'reminders' | 'reports') => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  tasks,
  timetable,
  events,
  reminders,
  dailyGoal,
  onSaveTask,
  onToggleTask,
  onDeleteTask,
  onNavigate,
}) => {
  const todayKey = useMemo(() => getTodayKey(), []);
  const todayDayOfWeek = useMemo(() => parseDateKey(todayKey).getDay(), [todayKey]);

  const [filter, setFilter] = useState<TaskFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryType | 'all'>('all');
  const [queryText, setQueryText] = useState('');

  // Task Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState(todayKey);
  const [dueTime, setDueTime] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [category, setCategory] = useState<CategoryType>('work');
  const [estimatedMinutes, setEstimatedMinutes] = useState(30);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openNewTask = () => {
    setEditingTask(null);
    setTitle('');
    setNotes('');
    setDueDate(todayKey);
    setDueTime('');
    setPriority('medium');
    setCategory('work');
    setEstimatedMinutes(30);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditTask = (task: TaskItem) => {
    setEditingTask(task);
    setTitle(task.title);
    setNotes(task.notes);
    setDueDate(task.dueDate);
    setDueTime(task.dueTime);
    setPriority(task.priority);
    setCategory(task.category);
    setEstimatedMinutes(task.estimatedMinutes);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateTaskInput({ title, notes, dueDate, dueTime, estimatedMinutes });
    if (err) {
      setFormError(err);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await onSaveTask(
        {
          title: title.trim(),
          notes: notes.trim(),
          dueDate,
          dueTime,
          priority,
          category,
          estimatedMinutes: Number(estimatedMinutes),
          completed: editingTask ? editingTask.completed : false,
          completedAt: editingTask ? editingTask.completedAt : '',
        },
        editingTask?.id
      );
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const progress = useMemo(() => computeDailyProgress(tasks, todayKey), [tasks, todayKey]);
  const totalCompletedToday = useMemo(
    () =>
      tasks.filter(
        (t) => t.completed && ((t.completedAt && t.completedAt.slice(0, 10) === todayKey) || t.dueDate === todayKey)
      ).length,
    [tasks, todayKey]
  );

  const todayBlocks = useMemo(
    () =>
      timetable
        .filter((b) => b.dayOfWeek === todayDayOfWeek)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [timetable, todayDayOfWeek]
  );

  const todayEvents = useMemo(
    () =>
      events
        .filter((e) => e.date >= todayKey)
        .sort((a, b) => (a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date)))
        .slice(0, 4),
    [events, todayKey]
  );

  const activeReminders = useMemo(
    () =>
      reminders
        .filter((r) => r.status !== 'dismissed')
        .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
        .slice(0, 3),
    [reminders]
  );

  const filteredTasks = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const priorityRank: Record<PriorityLevel, number> = { high: 0, medium: 1, low: 2 };

    return tasks
      .filter((t) => {
        if (filter === 'today' && t.dueDate !== todayKey) return false;
        if (filter === 'high' && (t.priority !== 'high' || t.completed)) return false;
        if (filter === 'completed' && !t.completed) return false;
        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
        if (q && !t.title.toLowerCase().includes(q) && !t.notes.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        return priorityRank[a.priority] - priorityRank[b.priority];
      });
  }, [tasks, filter, categoryFilter, queryText, todayKey]);

  const goalPct = Math.min(100, dailyGoal > 0 ? Math.round((totalCompletedToday / dailyGoal) * 100) : 0);

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {formatLongDate(todayKey)}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Today&apos;s Plan
          </h1>
        </div>
        <button
          type="button"
          onClick={openNewTask}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Task
        </button>
      </div>

      {/* 4-column flat metric strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800">
        <div className="bg-white dark:bg-[#131B24] p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Today&apos;s progress</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {progress.percent}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {progress.completed} of {progress.total} done
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-teal-600 dark:bg-teal-500 transition-transform duration-300 origin-left"
              style={{ transform: `scaleX(${progress.percent / 100})` }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-[#131B24] p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">High priority open</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold font-mono tabular-nums ${
                progress.highPriorityPending > 0
                  ? 'text-red-700 dark:text-red-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {progress.highPriorityPending}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">tasks</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {formatMinutesAsHours(progress.plannedMinutes)} planned today
          </p>
        </div>

        <div className="bg-white dark:bg-[#131B24] p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Daily goal</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {totalCompletedToday}/{dailyGoal}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {goalPct}%
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="mt-2 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
          >
            View reports
          </button>
        </div>

        <div className="bg-white dark:bg-[#131B24] p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active reminders</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {reminders.filter((r) => r.status !== 'dismissed').length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">scheduled</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reminders')}
            className="mt-2 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
          >
            Manage alerts
          </button>
        </div>
      </div>

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Task Planner */}
        <section className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B24]">
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Daily Task Planner
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="Search tasks..."
                  aria-label="Search tasks"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1117] pl-9 pr-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1" role="tablist" aria-label="Task filters">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'today', label: 'Today' },
                    { id: 'high', label: 'High Priority' },
                    { id: 'completed', label: 'Completed' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={filter === tab.id}
                    onClick={() => setFilter(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      filter === tab.id
                        ? 'bg-white dark:bg-[#131B24] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as CategoryType | 'all')}
                aria-label="Filter by category"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="all">All categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredTasks.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No matching tasks found
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Try clearing your search filter or add a new task to stay on schedule.
                </p>
                <button
                  type="button"
                  onClick={openNewTask}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Task
                </button>
              </div>
            ) : (
              filteredTasks.map((task) => {
                const due = getDueStatusLabel(task.dueDate, task.dueTime, task.completed, todayKey);
                const priorityMeta = PRIORITY_META[task.priority];
                const catMeta = CATEGORY_MAP[task.category];
                return (
                  <div
                    key={task.id}
                    className="flex items-start gap-3.5 px-4 sm:px-5 py-3.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => void onToggleTask(task)}
                      aria-label={task.completed ? `Mark '${task.title}' as incomplete` : `Mark '${task.title}' as complete`}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer ${
                        task.completed
                          ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-slate-950'
                          : 'border-slate-300 dark:border-slate-600 hover:border-teal-600 dark:hover:border-teal-400'
                      }`}
                    >
                      {task.completed && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium leading-snug ${
                          task.completed
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.notes && (
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                          {task.notes}
                        </p>
                      )}
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className={priorityMeta.textClass}>{priorityMeta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{catMeta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`tabular-nums ${due.overdue ? 'text-red-700 dark:text-red-400 font-medium' : ''}`}>
                          {due.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums font-mono">{task.estimatedMinutes}m</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditTask(task)}
                        aria-label={`Edit '${task.title}'`}
                        className="rounded-md p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteTask(task.id)}
                        aria-label={`Delete '${task.title}'`}
                        className="rounded-md p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 dark:hover:text-red-400 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Schedule & Reminders summary */}
        <aside className="xl:col-span-4 space-y-6">
          {/* Today's timetable blocks */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B24] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                <Clock className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                Routine Today
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('timetable')}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Full timetable
              </button>
            </div>
            {todayBlocks.length === 0 ? (
              <p className="pt-4 text-xs text-slate-500 dark:text-slate-400">
                No recurring blocks set for today.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {todayBlocks.map((b) => (
                  <li key={b.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {b.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {CATEGORY_MAP[b.category].label}
                        {b.location ? ` · ${b.location}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
                      {b.startTime}–{b.endTime}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Upcoming events */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B24] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                Upcoming Events
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open calendar
              </button>
            </div>
            {todayEvents.length === 0 ? (
              <p className="pt-4 text-xs text-slate-500 dark:text-slate-400">
                No upcoming events scheduled.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {todayEvents.map((ev) => (
                  <li key={ev.id} className="py-2.5">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {ev.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatDisplayDate(ev.date, todayKey)} · {formatTime12h(ev.startTime)}
                      {ev.location ? ` · ${ev.location}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Next reminders */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B24] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                <Bell className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                Next Reminders
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('reminders')}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                See all
              </button>
            </div>
            {activeReminders.length === 0 ? (
              <p className="pt-4 text-xs text-slate-500 dark:text-slate-400">
                All caught up. No pending reminders.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {activeReminders.map((r) => (
                  <li key={r.id} className="py-2.5">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {r.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatReminderTime(r.scheduledAt)} · {REPEAT_SHORT[r.repeat]}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* Create / Edit Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? 'Edit Task' : 'New Task'}
        description="Set a deadline, priority, and estimated focus duration."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label htmlFor="task-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Task title
            </label>
            <input
              id="task-title"
              type="text"
              maxLength={VALIDATION_LIMITS.taskTitleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Review quarterly roadmap"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="task-due-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Due date
              </label>
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label htmlFor="task-due-time" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Due time (optional)
              </label>
              <input
                id="task-due-time"
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="task-priority" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div>
              <label htmlFor="task-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                id="task-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryType)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-minutes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Duration (min)
              </label>
              <input
                id="task-minutes"
                type="number"
                min={VALIDATION_LIMITS.taskMinutesMin}
                max={VALIDATION_LIMITS.taskMinutesMax}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="task-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Notes (optional)
            </label>
            <textarea
              id="task-notes"
              rows={3}
              maxLength={VALIDATION_LIMITS.taskNotesMax}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add steps, links, or details..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
