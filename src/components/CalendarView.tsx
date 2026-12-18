import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_MAP,
  DAY_NAMES,
  VALIDATION_LIMITS,
  type CalendarEvent,
  type CategoryType,
  type TaskItem,
} from '../types/models';
import {
  formatLongDate,
  formatTime12h,
  getMonthCalendarGrid,
  getTodayKey,
  validateEventInput,
} from '../utils/schedule';
import { Modal } from './Modal';

interface CalendarViewProps {
  events: CalendarEvent[];
  tasks: TaskItem[];
  defaultReminderMinutes: number;
  onSaveEvent: (input: Omit<CalendarEvent, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  events,
  tasks,
  defaultReminderMinutes,
  onSaveEvent,
  onDeleteEvent,
}) => {
  const todayKey = useMemo(() => getTodayKey(), []);
  const now = new Date();
  const [cursorYear, setCursorYear] = useState(now.getFullYear());
  const [cursorMonth, setCursorMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayKey);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayKey);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [category, setCategory] = useState<CategoryType>('work');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState(defaultReminderMinutes);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const cells = useMemo(
    () => getMonthCalendarGrid(cursorYear, cursorMonth, todayKey),
    [cursorYear, cursorMonth, todayKey]
  );

  const monthTitle = useMemo(
    () => new Date(cursorYear, cursorMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    [cursorYear, cursorMonth]
  );

  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    for (const ev of events) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [events]);

  const tasksByDate = useMemo(() => {
    const map: Record<string, TaskItem[]> = {};
    for (const t of tasks) {
      if (!map[t.dueDate]) map[t.dueDate] = [];
      map[t.dueDate].push(t);
    }
    return map;
  }, [tasks]);

  const selectedDayEvents = useMemo(
    () => (eventsByDate[selectedDate] ?? []).slice().sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [eventsByDate, selectedDate]
  );

  const selectedDayTasks = useMemo(
    () => tasksByDate[selectedDate] ?? [],
    [tasksByDate, selectedDate]
  );

  const goPrevMonth = () => {
    if (cursorMonth === 0) {
      setCursorYear((y) => y - 1);
      setCursorMonth(11);
    } else {
      setCursorMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (cursorMonth === 11) {
      setCursorYear((y) => y + 1);
      setCursorMonth(0);
    } else {
      setCursorMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const t = new Date();
    setCursorYear(t.getFullYear());
    setCursorMonth(t.getMonth());
    setSelectedDate(todayKey);
  };

  const openNewEvent = (targetDate: string = selectedDate) => {
    setEditingEvent(null);
    setTitle('');
    setDate(targetDate);
    setStartTime('10:00');
    setEndTime('11:00');
    setCategory('work');
    setLocation('');
    setNotes('');
    setReminderMinutes(defaultReminderMinutes);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditEvent = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setTitle(ev.title);
    setDate(ev.date);
    setStartTime(ev.startTime);
    setEndTime(ev.endTime);
    setCategory(ev.category);
    setLocation(ev.location);
    setNotes(ev.notes);
    setReminderMinutes(ev.reminderMinutes);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateEventInput({
      title,
      date,
      startTime,
      endTime,
      location,
      notes,
      reminderMinutes,
    });
    if (err) {
      setFormError(err);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await onSaveEvent(
        {
          title: title.trim(),
          date,
          startTime,
          endTime,
          category,
          location: location.trim(),
          notes: notes.trim(),
          reminderMinutes: Number(reminderMinutes),
        },
        editingEvent?.id
      );
      setSelectedDate(date);
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {events.length} scheduled events
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Calendar &amp; Events
          </h1>
        </div>
        <button
          type="button"
          onClick={() => openNewEvent()}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Event
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Month Grid */}
        <section className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B24] overflow-hidden">
          <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {monthTitle}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goToday}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Previous month"
                className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Next month"
                className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1117]/60">
            {DAY_NAMES.map((day) => (
              <div
                key={day}
                className="py-2 text-center text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200/80 dark:divide-slate-800/80">
            {cells.map((cell) => {
              const evCount = eventsByDate[cell.dateKey]?.length ?? 0;
              const taskCount = tasksByDate[cell.dateKey]?.length ?? 0;
              const isSelected = cell.dateKey === selectedDate;
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateKey)}
                  aria-label={`${formatLongDate(cell.dateKey)}, ${evCount} events, ${taskCount} tasks`}
                  className={`min-h-[68px] sm:min-h-[86px] p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-teal-50/90 dark:bg-teal-950/50 ring-1 ring-inset ring-teal-600 dark:ring-teal-400'
                      : cell.inMonth
                        ? 'bg-white dark:bg-[#131B24] hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        : 'bg-slate-50/60 dark:bg-[#0B1117]/40 text-slate-400 dark:text-slate-600'
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-mono tabular-nums ${
                      cell.isToday
                        ? 'bg-teal-700 text-white font-semibold'
                        : cell.inMonth
                          ? 'text-slate-900 dark:text-slate-100 font-medium'
                          : 'text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>

                  {(evCount > 0 || taskCount > 0) && (
                    <div className="mt-1 space-y-0.5 text-[10px] sm:text-[11px] leading-tight">
                      {evCount > 0 && (
                        <p className="font-medium text-teal-800 dark:text-teal-300 truncate tabular-nums">
                          {evCount} {evCount === 1 ? 'event' : 'events'}
                        </p>
                      )}
                      {taskCount > 0 && (
                        <p className="text-slate-500 dark:text-slate-400 truncate tabular-nums">
                          {taskCount} {taskCount === 1 ? 'task' : 'tasks'}
                        </p>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Day Agenda Panel */}
        <aside className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B24] p-4 sm:p-5 space-y-5">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {formatLongDate(selectedDate)}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {selectedDayEvents.length} events · {selectedDayTasks.length} tasks due
              </p>
            </div>
            <button
              type="button"
              onClick={() => openNewEvent(selectedDate)}
              aria-label={`Add event on ${selectedDate}`}
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
              Events
            </h3>
            {selectedDayEvents.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                No events on this day.
              </p>
            ) : (
              <div className="space-y-3">
                {selectedDayEvents.map((ev) => (
                  <article
                    key={ev.id}
                    className={`rounded-lg border p-3 ${CATEGORY_MAP[ev.category].blockClass}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-xs tabular-nums opacity-80">
                          {formatTime12h(ev.startTime)} – {formatTime12h(ev.endTime)}
                        </p>
                        <h4 className="mt-0.5 text-sm font-semibold">{ev.title}</h4>
                        {ev.location && (
                          <p className="mt-1 inline-flex items-center gap-1 text-xs opacity-80">
                            <MapPin className="h-3 w-3" />
                            {ev.location}
                          </p>
                        )}
                        {ev.notes && (
                          <p className="mt-1 text-xs opacity-85">{ev.notes}</p>
                        )}
                        {ev.reminderMinutes > 0 && (
                          <p className="mt-1 text-[11px] opacity-75">
                            Reminder {ev.reminderMinutes}m before
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditEvent(ev)}
                          aria-label={`Edit '${ev.title}'`}
                          className="rounded p-1 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteEvent(ev.id)}
                          aria-label={`Delete '${ev.title}'`}
                          className="rounded p-1 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
              Task Deadlines
            </h3>
            {selectedDayTasks.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                No tasks due on this day.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {selectedDayTasks.map((t) => (
                  <li key={t.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <span className={t.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200 font-medium'}>
                      {t.title}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                      {t.completed ? 'Done' : t.dueTime ? formatTime12h(t.dueTime) : t.priority}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* Create / Edit Event Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEvent ? 'Edit Event' : 'New Calendar Event'}
        description="Schedule meetings, appointments, study sessions, or personal events."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label htmlFor="event-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Event title
            </label>
            <input
              id="event-title"
              type="text"
              maxLength={VALIDATION_LIMITS.eventTitleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Project Kickoff Meeting"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="event-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Date
              </label>
              <input
                id="event-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label htmlFor="event-start" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Start
              </label>
              <input
                id="event-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label htmlFor="event-end" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                End
              </label>
              <input
                id="event-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="event-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                id="event-category"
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
              <label htmlFor="event-reminder" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Reminder lead time
              </label>
              <select
                id="event-reminder"
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value={0}>None</option>
                <option value={5}>5 minutes before</option>
                <option value={10}>10 minutes before</option>
                <option value={15}>15 minutes before</option>
                <option value={30}>30 minutes before</option>
                <option value={60}>1 hour before</option>
                <option value={120}>2 hours before</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="event-location" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Location (optional)
            </label>
            <input
              id="event-location"
              type="text"
              maxLength={VALIDATION_LIMITS.eventLocationMax}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Conference Room 2 or Video Call"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label htmlFor="event-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Notes (optional)
            </label>
            <textarea
              id="event-notes"
              rows={2}
              maxLength={VALIDATION_LIMITS.eventNotesMax}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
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
              {saving ? 'Saving...' : editingEvent ? 'Save Event' : 'Create Event'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
