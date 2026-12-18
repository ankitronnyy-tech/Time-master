import React, { useMemo, useState } from 'react';
import { AlertCircle, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_MAP,
  DAY_NAMES,
  DAY_NAMES_FULL,
  VALIDATION_LIMITS,
  type CategoryType,
  type TimetableBlock,
} from '../types/models';
import {
  calculateTimeMinutes,
  formatMinutesAsHours,
  hasTimetableOverlap,
  validateTimetableInput,
} from '../utils/schedule';
import { Modal } from './Modal';

// Display Mon..Sun order
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

interface TimetableViewProps {
  blocks: TimetableBlock[];
  onSaveBlock: (input: Omit<TimetableBlock, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  onDeleteBlock: (blockId: string) => Promise<void>;
}

export const TimetableView: React.FC<TimetableViewProps> = ({
  blocks,
  onSaveBlock,
  onDeleteBlock,
}) => {
  const todayDay = new Date().getDay();
  const [selectedDay, setSelectedDay] = useState<number>(todayDay);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<TimetableBlock | null>(null);

  const [title, setTitle] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState<number>(todayDay);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [category, setCategory] = useState<CategoryType>('work');
  const [location, setLocation] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const totalWeeklyMinutes = useMemo(
    () =>
      blocks.reduce(
        (sum, b) => sum + Math.max(0, calculateTimeMinutes(b.endTime) - calculateTimeMinutes(b.startTime)),
        0
      ),
    [blocks]
  );

  const openNewBlock = (day: number = selectedDay) => {
    setEditingBlock(null);
    setTitle('');
    setDayOfWeek(day);
    setStartTime('09:00');
    setEndTime('10:00');
    setCategory('work');
    setLocation('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditBlock = (block: TimetableBlock) => {
    setEditingBlock(block);
    setTitle(block.title);
    setDayOfWeek(block.dayOfWeek);
    setStartTime(block.startTime);
    setEndTime(block.endTime);
    setCategory(block.category);
    setLocation(block.location);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateTimetableInput({ title, dayOfWeek, startTime, endTime, location });
    if (err) {
      setFormError(err);
      return;
    }
    const overlap = hasTimetableOverlap(blocks, { dayOfWeek, startTime, endTime }, editingBlock?.id);
    if (overlap) {
      setFormError(`Overlaps with "${overlap.title}" (${overlap.startTime}–${overlap.endTime}).`);
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      await onSaveBlock(
        {
          title: title.trim(),
          dayOfWeek,
          startTime,
          endTime,
          category,
          location: location.trim(),
        },
        editingBlock?.id
      );
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const blocksForDay = (day: number) =>
    blocks
      .filter((b) => b.dayOfWeek === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {blocks.length} recurring blocks · {formatMinutesAsHours(totalWeeklyMinutes)} scheduled weekly
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Personal Timetable
          </h1>
        </div>
        <button
          type="button"
          onClick={() => openNewBlock()}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Block
        </button>
      </div>

      {/* Mobile / Tablet day selector tabs */}
      <div className="xl:hidden space-y-4">
        <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1" role="tablist" aria-label="Days of week">
          {WEEK_ORDER.map((day) => (
            <button
              key={day}
              type="button"
              role="tab"
              aria-selected={selectedDay === day}
              onClick={() => setSelectedDay(day)}
              className={`flex-1 min-w-[44px] rounded-md px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                selectedDay === day
                  ? 'bg-white dark:bg-[#131B24] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {DAY_NAMES[day]}
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B24] p-4 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {DAY_NAMES_FULL[selectedDay]}
            </h2>
            <button
              type="button"
              onClick={() => openNewBlock(selectedDay)}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              + Add to {DAY_NAMES[selectedDay]}
            </button>
          </div>
          {blocksForDay(selectedDay).length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No routine blocks scheduled for {DAY_NAMES_FULL[selectedDay]}.
            </p>
          ) : (
            <div className="space-y-3">
              {blocksForDay(selectedDay).map((block) => (
                <article
                  key={block.id}
                  className={`rounded-lg border p-3.5 ${CATEGORY_MAP[block.category].blockClass}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs tabular-nums opacity-80">
                        {block.startTime} – {block.endTime} · {CATEGORY_MAP[block.category].label}
                      </p>
                      <h3 className="mt-1 text-sm font-semibold">{block.title}</h3>
                      {block.location && (
                        <p className="mt-1 inline-flex items-center gap-1 text-xs opacity-80">
                          <MapPin className="h-3 w-3" />
                          {block.location}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditBlock(block)}
                        aria-label={`Edit '${block.title}'`}
                        className="rounded p-1.5 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteBlock(block.id)}
                        aria-label={`Delete '${block.title}'`}
                        className="rounded p-1.5 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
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
      </div>

      {/* Desktop 7-column weekly board */}
      <div className="hidden xl:grid grid-cols-7 gap-3">
        {WEEK_ORDER.map((day) => {
          const dayBlocks = blocksForDay(day);
          const isToday = day === todayDay;
          return (
            <section
              key={day}
              className={`rounded-xl border flex flex-col min-h-[420px] ${
                isToday
                  ? 'border-teal-600/60 dark:border-teal-500/60 bg-white dark:bg-[#131B24]'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B24]'
              }`}
            >
              <div className="flex items-center justify-between px-3.5 py-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className={`text-sm font-semibold ${isToday ? 'text-teal-700 dark:text-teal-400' : 'text-slate-900 dark:text-slate-100'}`}>
                    {DAY_NAMES_FULL[day]}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {dayBlocks.length} {dayBlocks.length === 1 ? 'block' : 'blocks'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openNewBlock(day)}
                  aria-label={`Add block on ${DAY_NAMES_FULL[day]}`}
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <div className="p-2.5 space-y-2.5 flex-1">
                {dayBlocks.length === 0 ? (
                  <p className="pt-8 text-center text-xs text-slate-400 dark:text-slate-500">
                    Open day
                  </p>
                ) : (
                  dayBlocks.map((block) => (
                    <article
                      key={block.id}
                      className={`group rounded-lg border p-2.5 transition-colors ${CATEGORY_MAP[block.category].blockClass}`}
                    >
                      <p className="font-mono text-[11px] tabular-nums opacity-80">
                        {block.startTime}–{block.endTime}
                      </p>
                      <h3 className="mt-0.5 text-xs font-semibold leading-snug">
                        {block.title}
                      </h3>
                      <p className="mt-1 text-[11px] opacity-80 truncate">
                        {CATEGORY_MAP[block.category].label}
                        {block.location ? ` · ${block.location}` : ''}
                      </p>
                      <div className="mt-2 flex items-center justify-end gap-1 opacity-75 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => openEditBlock(block)}
                          aria-label={`Edit '${block.title}'`}
                          className="rounded p-1 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteBlock(block.id)}
                          aria-label={`Delete '${block.title}'`}
                          className="rounded p-1 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Add / Edit Block Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBlock ? 'Edit Timetable Block' : 'Add Timetable Block'}
        description="Schedule a recurring weekly routine, class, or focus block."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label htmlFor="block-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Block title
            </label>
            <input
              id="block-title"
              type="text"
              maxLength={VALIDATION_LIMITS.blockTitleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Deep Focus Work"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="block-day" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Day of week
              </label>
              <select
                id="block-day"
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {WEEK_ORDER.map((d) => (
                  <option key={d} value={d}>
                    {DAY_NAMES_FULL[d]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="block-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                id="block-category"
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
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="block-start" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Start time
              </label>
              <input
                id="block-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label htmlFor="block-end" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                End time
              </label>
              <input
                id="block-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1117] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="block-location" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Location (optional)
            </label>
            <input
              id="block-location"
              type="text"
              maxLength={VALIDATION_LIMITS.blockLocationMax}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Library, Office, Home Desk"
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
              {saving ? 'Saving...' : editingBlock ? 'Save Block' : 'Add Block'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
