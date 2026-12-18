import {
  CATEGORY_MAP,
  type CalendarEvent,
  type CategoryType,
  type PriorityLevel,
  type ReminderItem,
  type TaskItem,
  type TimetableBlock,
  VALIDATION_LIMITS,
} from '../types/models';

export function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayKey(now: Date = new Date()): string {
  return formatDateKey(now);
}

export function shiftDateKey(dateKey: string, daysDelta: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + daysDelta);
  return formatDateKey(date);
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function formatDisplayDate(dateKey: string, todayKey?: string): string {
  if (todayKey) {
    if (dateKey === todayKey) return 'Today';
    if (dateKey === shiftDateKey(todayKey, 1)) return 'Tomorrow';
    if (dateKey === shiftDateKey(todayKey, -1)) return 'Yesterday';
  }
  const date = parseDateKey(dateKey);
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatLongDate(dateKey: string): string {
  const date = parseDateKey(dateKey);
  return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export function formatTime12h(hhmm: string): string {
  if (!hhmm || !VALIDATION_LIMITS.timePattern.test(hhmm)) return '';
  const [hRaw, mRaw] = hhmm.split(':').map(Number);
  const suffix = hRaw >= 12 ? 'PM' : 'AM';
  const h = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h}:${pad2(mRaw)} ${suffix}`;
}

export function calculateTimeMinutes(hhmm: string): number {
  if (!VALIDATION_LIMITS.timePattern.test(hhmm)) return 0;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function formatMinutesAsHours(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function isOverdue(task: Pick<TaskItem, 'dueDate' | 'completed'>, todayKey: string): boolean {
  return !task.completed && task.dueDate < todayKey;
}

export function getDueStatusLabel(
  dueDate: string,
  dueTime: string,
  completed: boolean,
  todayKey: string
): { label: string; overdue: boolean } {
  const datePart = formatDisplayDate(dueDate, todayKey);
  const timePart = dueTime ? ` ${formatTime12h(dueTime)}` : '';
  if (!completed && dueDate < todayKey) {
    return { label: `Overdue · ${datePart}${timePart}`, overdue: true };
  }
  return { label: `${datePart}${timePart}`, overdue: false };
}

export function hasTimetableOverlap(
  existingBlocks: TimetableBlock[],
  candidate: Pick<TimetableBlock, 'dayOfWeek' | 'startTime' | 'endTime'>,
  excludeId?: string
): TimetableBlock | null {
  const cStart = calculateTimeMinutes(candidate.startTime);
  const cEnd = calculateTimeMinutes(candidate.endTime);
  if (cEnd <= cStart) return null;

  for (const block of existingBlocks) {
    if (excludeId && block.id === excludeId) continue;
    if (block.dayOfWeek !== candidate.dayOfWeek) continue;
    const bStart = calculateTimeMinutes(block.startTime);
    const bEnd = calculateTimeMinutes(block.endTime);
    if (cStart < bEnd && cEnd > bStart) {
      return block;
    }
  }
  return null;
}

export function computeDailyProgress(tasks: TaskItem[], dateKey: string): {
  total: number;
  completed: number;
  pending: number;
  percent: number;
  highPriorityPending: number;
  plannedMinutes: number;
  completedMinutes: number;
} {
  const dayTasks = tasks.filter((t) => t.dueDate === dateKey);
  const total = dayTasks.length;
  const completedTasks = dayTasks.filter((t) => t.completed);
  const completed = completedTasks.length;
  const pending = total - completed;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  const highPriorityPending = tasks.filter((t) => !t.completed && t.priority === 'high').length;
  const plannedMinutes = dayTasks.reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
  const completedMinutes = completedTasks.reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);

  return {
    total,
    completed,
    pending,
    percent,
    highPriorityPending,
    plannedMinutes,
    completedMinutes,
  };
}

export function computeStreak(tasks: TaskItem[], todayKey: string): number {
  const completedDates = new Set<string>();
  for (const task of tasks) {
    if (!task.completed) continue;
    if (task.completedAt && task.completedAt.length >= 10) {
      completedDates.add(task.completedAt.slice(0, 10));
    } else if (task.dueDate) {
      completedDates.add(task.dueDate);
    }
  }

  let streak = 0;
  let cursor = completedDates.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
  while (completedDates.has(cursor) && streak < 365) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

export interface CalendarCell {
  dateKey: string;
  dayNumber: number;
  inMonth: boolean;
  isToday: boolean;
}

export function getMonthCalendarGrid(year: number, monthIndex: number, todayKey: string): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  const startWeekday = firstDay.getDay(); // 0=Sun
  const startDate = new Date(year, monthIndex, 1 - startWeekday, 12, 0, 0, 0);
  const cells: CalendarCell[] = [];

  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i, 12, 0, 0, 0);
    const key = formatDateKey(d);
    cells.push({
      dateKey: key,
      dayNumber: d.getDate(),
      inMonth: d.getMonth() === monthIndex,
      isToday: key === todayKey,
    });
  }
  return cells;
}

export interface DailyReportPoint {
  dateKey: string;
  label: string;
  completed: number;
  pending: number;
  minutes: number;
}

export interface CategoryAllocationPoint {
  category: CategoryType;
  label: string;
  minutes: number;
  hours: number;
  color: string;
}

export interface ProductivityReport {
  dailySeries: DailyReportPoint[];
  categoryAllocation: CategoryAllocationPoint[];
  priorityCounts: { priority: PriorityLevel; label: string; completed: number; pending: number }[];
  totalCompletedInRange: number;
  totalPlannedInRange: number;
  completionRate: number;
  weeklyTimetableMinutes: number;
  streakDays: number;
}

export function buildProductivityReport(
  tasks: TaskItem[],
  timetable: TimetableBlock[],
  rangeDays: number,
  todayKey: string
): ProductivityReport {
  const safeDays = Math.max(1, Math.min(31, rangeDays));
  const dailySeries: DailyReportPoint[] = [];
  const startKey = shiftDateKey(todayKey, -(safeDays - 1));

  for (let i = 0; i < safeDays; i++) {
    const key = shiftDateKey(startKey, i);
    const dayTasks = tasks.filter((t) => t.dueDate === key);
    const completed = dayTasks.filter((t) => t.completed).length;
    const pending = dayTasks.length - completed;
    const minutes = dayTasks.filter((t) => t.completed).reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
    const dateObj = parseDateKey(key);
    const label = safeDays <= 7
      ? dateObj.toLocaleDateString('en-US', { weekday: 'short' })
      : dateObj.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });
    dailySeries.push({ dateKey: key, label, completed, pending, minutes });
  }

  const inRangeTasks = tasks.filter((t) => t.dueDate >= startKey && t.dueDate <= todayKey);
  const totalCompletedInRange = inRangeTasks.filter((t) => t.completed).length;
  const totalPlannedInRange = inRangeTasks.length;
  const completionRate = totalPlannedInRange === 0
    ? 0
    : Math.round((totalCompletedInRange / totalPlannedInRange) * 100);

  const catMinutes: Record<CategoryType, number> = {
    work: 0,
    study: 0,
    personal: 0,
    health: 0,
    errands: 0,
  };

  let weeklyTimetableMinutes = 0;
  for (const block of timetable) {
    const dur = Math.max(0, calculateTimeMinutes(block.endTime) - calculateTimeMinutes(block.startTime));
    catMinutes[block.category] += dur;
    weeklyTimetableMinutes += dur;
  }
  for (const task of inRangeTasks) {
    catMinutes[task.category] += task.estimatedMinutes || 0;
  }

  const categoryAllocation: CategoryAllocationPoint[] = (Object.keys(catMinutes) as CategoryType[])
    .map((cat) => ({
      category: cat,
      label: CATEGORY_MAP[cat].label,
      minutes: catMinutes[cat],
      hours: Number((catMinutes[cat] / 60).toFixed(1)),
      color: CATEGORY_MAP[cat].chartColor,
    }))
    .filter((item) => item.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);

  const priorities: { priority: PriorityLevel; label: string }[] = [
    { priority: 'high', label: 'High' },
    { priority: 'medium', label: 'Medium' },
    { priority: 'low', label: 'Low' },
  ];

  const priorityCounts = priorities.map(({ priority, label }) => {
    const subset = tasks.filter((t) => t.priority === priority);
    return {
      priority,
      label,
      completed: subset.filter((t) => t.completed).length,
      pending: subset.filter((t) => !t.completed).length,
    };
  });

  return {
    dailySeries,
    categoryAllocation,
    priorityCounts,
    totalCompletedInRange,
    totalPlannedInRange,
    completionRate,
    weeklyTimetableMinutes,
    streakDays: computeStreak(tasks, todayKey),
  };
}

export function formatLocalDateTimeInput(date: Date): string {
  return `${formatDateKey(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function computeSnoozedIso(baseIso: string, minutesToAdd: number, now: Date = new Date()): string {
  const parsed = new Date(baseIso);
  const start = Number.isNaN(parsed.getTime()) || parsed.getTime() < now.getTime() ? now : parsed;
  const next = new Date(start.getTime() + minutesToAdd * 60_000);
  return formatLocalDateTimeInput(next);
}

export function formatReminderTime(scheduledAt: string): string {
  const date = new Date(scheduledAt);
  if (Number.isNaN(date.getTime())) return scheduledAt;
  const key = formatDateKey(date);
  const todayKey = getTodayKey();
  const dayLabel = formatDisplayDate(key, todayKey);
  const timeLabel = formatTime12h(`${pad2(date.getHours())}:${pad2(date.getMinutes())}`);
  return `${dayLabel} · ${timeLabel}`;
}

export function isReminderDueNow(reminder: ReminderItem, now: Date = new Date()): boolean {
  if (reminder.status === 'dismissed') return false;
  const target = new Date(reminder.scheduledAt);
  if (Number.isNaN(target.getTime())) return false;
  return target.getTime() <= now.getTime() && now.getTime() - target.getTime() <= 5 * 60_000;
}

export function validateTaskInput(input: {
  title: string;
  notes: string;
  dueDate: string;
  dueTime: string;
  estimatedMinutes: number;
}): string | null {
  const title = input.title.trim();
  if (!title) return 'Task title is required.';
  if (title.length > VALIDATION_LIMITS.taskTitleMax) {
    return `Task title must be ${VALIDATION_LIMITS.taskTitleMax} characters or fewer.`;
  }
  if (input.notes.trim().length > VALIDATION_LIMITS.taskNotesMax) {
    return `Notes must be ${VALIDATION_LIMITS.taskNotesMax} characters or fewer.`;
  }
  if (!VALIDATION_LIMITS.datePattern.test(input.dueDate)) {
    return 'Please choose a valid due date.';
  }
  if (!VALIDATION_LIMITS.optionalTimePattern.test(input.dueTime)) {
    return 'Please choose a valid due time.';
  }
  if (
    !Number.isFinite(input.estimatedMinutes) ||
    input.estimatedMinutes < VALIDATION_LIMITS.taskMinutesMin ||
    input.estimatedMinutes > VALIDATION_LIMITS.taskMinutesMax
  ) {
    return `Duration must be between ${VALIDATION_LIMITS.taskMinutesMin} and ${VALIDATION_LIMITS.taskMinutesMax} minutes.`;
  }
  return null;
}

export function validateTimetableInput(input: {
  title: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  location: string;
}): string | null {
  const title = input.title.trim();
  if (!title) return 'Block title is required.';
  if (title.length > VALIDATION_LIMITS.blockTitleMax) {
    return `Block title must be ${VALIDATION_LIMITS.blockTitleMax} characters or fewer.`;
  }
  if (input.dayOfWeek < 0 || input.dayOfWeek > 6) {
    return 'Choose a valid day of the week.';
  }
  if (!VALIDATION_LIMITS.timePattern.test(input.startTime) || !VALIDATION_LIMITS.timePattern.test(input.endTime)) {
    return 'Start and end times are required.';
  }
  if (calculateTimeMinutes(input.endTime) <= calculateTimeMinutes(input.startTime)) {
    return 'End time must be after start time.';
  }
  if (input.location.trim().length > VALIDATION_LIMITS.blockLocationMax) {
    return `Location must be ${VALIDATION_LIMITS.blockLocationMax} characters or fewer.`;
  }
  return null;
}

export function validateEventInput(input: {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  notes: string;
  reminderMinutes: number;
}): string | null {
  const title = input.title.trim();
  if (!title) return 'Event title is required.';
  if (title.length > VALIDATION_LIMITS.eventTitleMax) {
    return `Event title must be ${VALIDATION_LIMITS.eventTitleMax} characters or fewer.`;
  }
  if (!VALIDATION_LIMITS.datePattern.test(input.date)) {
    return 'Choose a valid event date.';
  }
  if (!VALIDATION_LIMITS.timePattern.test(input.startTime) || !VALIDATION_LIMITS.timePattern.test(input.endTime)) {
    return 'Start and end times are required.';
  }
  if (calculateTimeMinutes(input.endTime) <= calculateTimeMinutes(input.startTime)) {
    return 'End time must be after start time.';
  }
  if (input.location.trim().length > VALIDATION_LIMITS.eventLocationMax) {
    return `Location must be ${VALIDATION_LIMITS.eventLocationMax} characters or fewer.`;
  }
  if (input.notes.trim().length > VALIDATION_LIMITS.eventNotesMax) {
    return `Notes must be ${VALIDATION_LIMITS.eventNotesMax} characters or fewer.`;
  }
  if (
    !Number.isFinite(input.reminderMinutes) ||
    input.reminderMinutes < VALIDATION_LIMITS.eventReminderMin ||
    input.reminderMinutes > VALIDATION_LIMITS.eventReminderMax
  ) {
    return `Reminder lead time must be 0 to ${VALIDATION_LIMITS.eventReminderMax} minutes.`;
  }
  return null;
}

export function validateReminderInput(input: {
  title: string;
  message: string;
  scheduledAt: string;
}): string | null {
  const title = input.title.trim();
  if (!title) return 'Reminder title is required.';
  if (title.length > VALIDATION_LIMITS.reminderTitleMax) {
    return `Title must be ${VALIDATION_LIMITS.reminderTitleMax} characters or fewer.`;
  }
  if (input.message.trim().length > VALIDATION_LIMITS.reminderMessageMax) {
    return `Message must be ${VALIDATION_LIMITS.reminderMessageMax} characters or fewer.`;
  }
  if (!input.scheduledAt || input.scheduledAt.length < 16 || Number.isNaN(new Date(input.scheduledAt).getTime())) {
    return 'Choose a valid date and time for this reminder.';
  }
  return null;
}

export function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildTasksCsv(tasks: TaskItem[], events: CalendarEvent[]): string {
  const rows: string[] = [
    ['Type', 'Title', 'Date', 'Time', 'Priority', 'Category', 'Duration (min)', 'Status', 'Notes']
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const t of tasks) {
    rows.push(
      [
        'Task',
        t.title,
        t.dueDate,
        t.dueTime,
        t.priority,
        t.category,
        t.estimatedMinutes,
        t.completed ? 'Completed' : 'Pending',
        t.notes,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  for (const e of events) {
    rows.push(
      [
        'Event',
        e.title,
        e.date,
        `${e.startTime}-${e.endTime}`,
        'scheduled',
        e.category,
        Math.max(0, calculateTimeMinutes(e.endTime) - calculateTimeMinutes(e.startTime)),
        'Scheduled',
        e.notes,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return rows.join('\n');
}

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '');
  const rand = Math.random().toString(36).slice(2, 10);
  return `${cleanPrefix}_${Date.now()}_${rand}`;
}
