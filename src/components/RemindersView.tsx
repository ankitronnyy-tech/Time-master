import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellRing,
  Check,
  Clock,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_MAP,
  VALIDATION_LIMITS,
  type CategoryType,
  type ReminderItem,
  type RepeatRule,
} from '../types/models';
import {
  computeSnoozedIso,
  formatLocalDateTimeInput,
  formatReminderTime,
  validateReminderInput,
} from '../utils/schedule';
import { Modal } from './Modal';

interface RemindersViewProps {
  reminders: ReminderItem[];
  soundAlerts: boolean;
  onToggleSound: () => Promise<void>;
  onSaveReminder: (input: Omit<ReminderItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  onUpdateStatus: (reminder: ReminderItem, status: ReminderItem['status'], scheduledAt?: string) => Promise<void>;
  onDeleteReminder: (reminderId: string) => Promise<void>;
  onTriggerTestAlert: (title: string, message: string) => void;
}

const REPEAT_LABELS: Record<RepeatRule, string> = {
  once: 'One time',
  daily: 'Every day',
  weekdays: 'Weekdays',
  weekly: 'Every week',
};

export const RemindersView: React.FC<RemindersViewProps> = ({
  reminders,
  soundAlerts,
  onToggleSound,
  onSaveReminder,
  onUpdateStatus,
  onDeleteReminder,
  onTriggerTestAlert,
}) => {
  const [filter, setFilter] = useState<'active' | 'dismissed' | 'all'>('active');
  const [permission, setPermission] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ReminderItem | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [scheduledAt, setScheduledAt] = useState(() =>
    formatLocalDateTimeInput(new Date(Date.now() + 30 * 60_000))
  );
  const [repeat, setRepeat] = useState<RepeatRule>('once');
  const [category, setCategory] = useState<CategoryType>('personal');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const requestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
    } catch {
      setPermission('denied');
    }
  };

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setMessage('');
    setScheduledAt(formatLocalDateTimeInput(new Date(Date.now() + 30 * 60_000)));
    setRepeat('once');
    setCategory('personal');
    setSoundEnabled(soundAlerts);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (rem: ReminderItem) => {
    setEditing(rem);
    setTitle(rem.title);
    setMessage(rem.message);
    setScheduledAt(rem.scheduledAt.slice(0, 16));
    setRepeat(rem.repeat);
    setCategory(rem.category);
    setSoundEnabled(rem.soundEnabled);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateReminderInput({ title, message, scheduledAt });
    if (err) {
      setFormError(err);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await onSaveReminder(
        {
          title: title.trim(),
          message: message.trim(),
          scheduledAt,
          repeat,
          category,
          status: editing ? editing.status : 'active',
          soundEnabled,
        },
        editing?.id
      );
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(
    () =>
      reminders
        .filter((r) => {
          if (filter === 'active') return r.status !== 'dismissed';
          if (filter === 'dismissed') return r.status === 'dismissed';
          return true;
        })
        .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
    [reminders, filter]
  );

  const activeCount = reminders.filter((r) => r.status !== 'dismissed').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {activeCount} active reminders
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Smart Reminders
          </h1>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Reminder
        </button>
      </div>

      {/* Notification preferences bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B24] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Alert delivery settings
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Browser notifications:{' '}
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {permission === 'granted'
                ? 'Enabled'
                : permission === 'denied'
                  ? 'Blocked in browser'
                  : permission === 'unsupported'
                    ? 'In-app alerts only'
                    : 'Not enabled yet'}
            </span>
            {' · '}
            In-app banners stay active while TimeMaster is open.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {permission === 'default' && (
            <button
              type="button"
              onClick={() => void requestNotificationPermission()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className="h-3.5 w-3.5" />
              Enable Alerts
            </button>
          )}
          <button
            type="button"
            onClick={() => void onToggleSound()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {soundAlerts ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            Sound: {soundAlerts ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={() =>
              onTriggerTestAlert(
                'TimeMaster Reminder',
                'Alerts are working. You will receive timely notifications for scheduled items.'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BellRing className="h-3.5 w-3.5" />
            Send Test Alert
          </button>
        </div>
      </div>

      {/* Filter tabs + Reminder list */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B24]">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1" role="tablist" aria-label="Reminder filters">
            {(
              [
                { id: 'active', label: 'Active' },
                { id: 'dismissed', label: 'Dismissed' },
                { id: 'all', label: 'All' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={filter === t.id}
                onClick={() => setFilter(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  filter === t.id
                    ? 'bg-white dark:bg-[#131B24] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {filtered.length} shown
          </span>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {filtered.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No reminders in this view
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Create a reminder for routines, deadlines, or quick breaks.
              </p>
            </div>
          ) : (
            filtered.map((rem) => {
              const cat = CATEGORY_MAP[rem.category];
              return (
                <div
                  key={rem.id}
                  className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <h3
                        className={`text-sm font-semibold ${
                          rem.status === 'dismissed'
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {rem.title}
                      </h3>
                    </div>
                    {rem.message && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
                        {rem.message}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        <Clock className="h-3 w-3" />
                        {formatReminderTime(rem.scheduledAt)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{REPEAT_LABELS[rem.repeat]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{cat.label}</span>
                      <span aria-hidden="true">·</span>
                      <span className={rem.status === 'snoozed' ? 'text-amber-700 dark:text-amber-400 font-medium' : ''}>
                        {rem.status === 'snoozed' ? 'Snoozed' : rem.status === 'dismissed' ? 'Dismissed' : 'Active'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {rem.status !== 'dismissed' ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateStatus(rem, 'snoozed', computeSnoozedIso(rem.scheduledAt, 15))
                          }
                          className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          +15m
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateStatus(rem, 'snoozed', computeSnoozedIso(rem.scheduledAt, 60))
                          }
                          className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          +1h
                        </button>
                        <button
                          type="button"
                          onClick={() => void onUpdateStatus(rem, 'dismissed')}
                          aria-label={`Dismiss '${rem.title}'`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Done
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateStatus(
                            rem,
                            'active',
                            formatLocalDateTimeInput(new Date(Date.now() + 30 * 60_000))
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reactivate
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openEdit(rem)}
                      aria-label={`Edit '${rem.title}'`}
                      className="rounded-md p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteReminder(rem.id)}
                      aria-label={`Delete '${rem.title}'`}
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

      {/* Create / Edit Reminder Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Reminder' : 'New Reminder'}
        description="Set a time and repeat schedule for smart alerts."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label htmlFor="rem-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Reminder title
            </label>
            <input
              id="rem-title"
              type="text"
              maxLength={VALIDATION_LIMITS.reminderTitleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Take a stretch break"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label htmlFor="rem-message" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Message (optional)
            </label>
            <textarea
              id="rem-message"
              rows={2}
              maxLength={VALIDATION_LIMITS.reminderMessageMax}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Short note shown in the alert..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rem-datetime" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Date &amp; time
              </label>
              <input
                id="rem-datetime"
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label htmlFor="rem-repeat" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Repeat
              </label>
              <select
                id="rem-repeat"
                value={repeat}
                onChange={(e) => setRepeat(e.target.value as RepeatRule)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="once">One time</option>
                <option value="daily">Every day</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekly">Every week</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label htmlFor="rem-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                id="rem-category"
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

            <label className="mt-5 inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              Play chime sound
            </label>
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
              {saving ? 'Saving...' : editing ? 'Save Reminder' : 'Create Reminder'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
