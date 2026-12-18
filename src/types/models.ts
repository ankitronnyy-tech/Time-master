export type PriorityLevel = 'low' | 'medium' | 'high';
export type CategoryType = 'work' | 'study' | 'personal' | 'health' | 'errands';
export type RepeatRule = 'once' | 'daily' | 'weekdays' | 'weekly';
export type ReminderStatus = 'active' | 'snoozed' | 'dismissed';
export type ThemeMode = 'light' | 'dark';
export type AppView = 'today' | 'timetable' | 'calendar' | 'reminders' | 'reports';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const VALIDATION_LIMITS = {
  idMaxLength: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  timePattern: /^\d{2}:\d{2}$/,
  optionalTimePattern: /^(\d{2}:\d{2})?$/,
  taskTitleMax: 140,
  taskNotesMax: 1000,
  taskMinutesMin: 5,
  taskMinutesMax: 720,
  blockTitleMax: 100,
  blockLocationMax: 120,
  eventTitleMax: 140,
  eventLocationMax: 160,
  eventNotesMax: 1000,
  eventReminderMin: 0,
  eventReminderMax: 120,
  reminderTitleMax: 140,
  reminderMessageMax: 400,
  dailyGoalMin: 1,
  dailyGoalMax: 30,
  defaultReminderMin: 0,
  defaultReminderMax: 120,
} as const;

export const CATEGORIES: { id: CategoryType; label: string; dotClass: string; blockClass: string; chartColor: string }[] = [
  {
    id: 'work',
    label: 'Work',
    dotClass: 'text-teal-700 dark:text-teal-300',
    blockClass: 'bg-teal-50 border-teal-200 text-teal-900 dark:bg-teal-950/60 dark:border-teal-800 dark:text-teal-100',
    chartColor: '#0F766E',
  },
  {
    id: 'study',
    label: 'Study',
    dotClass: 'text-sky-700 dark:text-sky-300',
    blockClass: 'bg-sky-50 border-sky-200 text-sky-900 dark:bg-sky-950/60 dark:border-sky-800 dark:text-sky-100',
    chartColor: '#0284C7',
  },
  {
    id: 'personal',
    label: 'Personal',
    dotClass: 'text-slate-700 dark:text-slate-300',
    blockClass: 'bg-slate-100 border-slate-300 text-slate-900 dark:bg-slate-800/80 dark:border-slate-700 dark:text-slate-100',
    chartColor: '#475569',
  },
  {
    id: 'health',
    label: 'Health',
    dotClass: 'text-emerald-700 dark:text-emerald-300',
    blockClass: 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-100',
    chartColor: '#16A34A',
  },
  {
    id: 'errands',
    label: 'Errands',
    dotClass: 'text-amber-700 dark:text-amber-300',
    blockClass: 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-100',
    chartColor: '#D97706',
  },
];

export const CATEGORY_MAP: Record<CategoryType, (typeof CATEGORIES)[number]> = CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CategoryType, (typeof CATEGORIES)[number]>
);

export const PRIORITY_META: Record<PriorityLevel, { label: string; textClass: string }> = {
  high: { label: 'High', textClass: 'text-red-700 dark:text-red-400 font-semibold' },
  medium: { label: 'Medium', textClass: 'text-amber-700 dark:text-amber-400 font-medium' },
  low: { label: 'Low', textClass: 'text-slate-600 dark:text-slate-400 font-medium' },
};

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const DAY_NAMES_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  notes: string;
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:mm or ''
  priority: PriorityLevel;
  category: CategoryType;
  estimatedMinutes: number;
  completed: boolean;
  completedAt: string; // ISO string or ''
  createdAt?: string;
  updatedAt?: string;
}

export interface TimetableBlock {
  id: string;
  ownerId: string;
  title: string;
  dayOfWeek: number; // 0..6
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  category: CategoryType;
  location: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CalendarEvent {
  id: string;
  ownerId: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  category: CategoryType;
  location: string;
  notes: string;
  reminderMinutes: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ReminderItem {
  id: string;
  ownerId: string;
  title: string;
  message: string;
  scheduledAt: string; // ISO or YYYY-MM-DDTHH:mm
  repeat: RepeatRule;
  category: CategoryType;
  status: ReminderStatus;
  soundEnabled: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserSettings {
  ownerId: string;
  theme: ThemeMode;
  dailyTaskGoal: number;
  soundAlerts: boolean;
  defaultReminderMinutes: number;
  updatedAt?: string;
}

export interface ActiveAlert {
  id: string;
  reminderId?: string;
  title: string;
  message: string;
  timestamp: string;
}
