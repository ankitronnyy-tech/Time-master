import type { CalendarEvent, ReminderItem, TaskItem, TimetableBlock, UserSettings } from '../types/models';
import { formatLocalDateTimeInput, getTodayKey, shiftDateKey } from '../utils/schedule';

export function buildSeedData(ownerId: string, now: Date = new Date()): {
  tasks: TaskItem[];
  timetable: TimetableBlock[];
  events: CalendarEvent[];
  reminders: ReminderItem[];
  settings: UserSettings;
} {
  const today = getTodayKey(now);
  const tomorrow = shiftDateKey(today, 1);
  const yesterday = shiftDateKey(today, -1);
  const twoDaysAgo = shiftDateKey(today, -2);
  const threeDaysAgo = shiftDateKey(today, -3);
  const fourDaysAgo = shiftDateKey(today, -4);
  const inTwoDays = shiftDateKey(today, 2);

  const soon = new Date(now.getTime() + 25 * 60_000);
  const later = new Date(now.getTime() + 3 * 60 * 60_000);
  const tomorrowMorning = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 8, 30, 0);

  const tasks: TaskItem[] = [
    {
      id: 'seed_task_1',
      ownerId,
      title: 'Outline weekly goals',
      notes: 'List three key outcomes for the week ahead.',
      dueDate: today,
      dueTime: '10:30',
      priority: 'high',
      category: 'work',
      estimatedMinutes: 45,
      completed: true,
      completedAt: `${today}T09:50:00`,
    },
    {
      id: 'seed_task_2',
      ownerId,
      title: 'Review layout updates',
      notes: 'Verify contrast and spacing on small screens.',
      dueDate: today,
      dueTime: '14:00',
      priority: 'high',
      category: 'work',
      estimatedMinutes: 60,
      completed: false,
      completedAt: '',
    },
    {
      id: 'seed_task_3',
      ownerId,
      title: 'Practice problem set 4',
      notes: 'Focus on tree traversal exercises.',
      dueDate: today,
      dueTime: '17:00',
      priority: 'medium',
      category: 'study',
      estimatedMinutes: 50,
      completed: false,
      completedAt: '',
    },
    {
      id: 'seed_task_4',
      ownerId,
      title: 'Afternoon walk',
      notes: 'Walk outside for half an hour.',
      dueDate: today,
      dueTime: '18:30',
      priority: 'low',
      category: 'health',
      estimatedMinutes: 30,
      completed: true,
      completedAt: `${today}T07:45:00`,
    },
    {
      id: 'seed_task_5',
      ownerId,
      title: 'Buy weekly groceries',
      notes: 'Vegetables, fruit, oats, and coffee.',
      dueDate: tomorrow,
      dueTime: '11:30',
      priority: 'medium',
      category: 'errands',
      estimatedMinutes: 40,
      completed: false,
      completedAt: '',
    },
    {
      id: 'seed_task_6',
      ownerId,
      title: 'Update project checklist',
      notes: 'Double check offline behavior before sharing.',
      dueDate: inTwoDays,
      dueTime: '09:30',
      priority: 'high',
      category: 'work',
      estimatedMinutes: 35,
      completed: false,
      completedAt: '',
    },
    {
      id: 'seed_task_7',
      ownerId,
      title: 'Organize class folders',
      notes: 'Archive completed handouts.',
      dueDate: yesterday,
      dueTime: '16:00',
      priority: 'low',
      category: 'study',
      estimatedMinutes: 25,
      completed: true,
      completedAt: `${yesterday}T16:20:00`,
    },
    {
      id: 'seed_task_8',
      ownerId,
      title: 'Morning workout',
      notes: 'Mobility warmup and core routine.',
      dueDate: yesterday,
      dueTime: '07:00',
      priority: 'medium',
      category: 'health',
      estimatedMinutes: 45,
      completed: true,
      completedAt: `${yesterday}T07:55:00`,
    },
    {
      id: 'seed_task_9',
      ownerId,
      title: 'File receipts',
      notes: 'Sort transit and supply expenses.',
      dueDate: twoDaysAgo,
      dueTime: '15:00',
      priority: 'high',
      category: 'work',
      estimatedMinutes: 30,
      completed: true,
      completedAt: `${twoDaysAgo}T14:40:00`,
    },
    {
      id: 'seed_task_10',
      ownerId,
      title: 'Evening reading',
      notes: 'Read one chapter before sleep.',
      dueDate: threeDaysAgo,
      dueTime: '20:30',
      priority: 'low',
      category: 'personal',
      estimatedMinutes: 35,
      completed: true,
      completedAt: `${threeDaysAgo}T21:10:00`,
    },
    {
      id: 'seed_task_11',
      ownerId,
      title: 'Book routine appointment',
      notes: 'Confirm morning slot.',
      dueDate: fourDaysAgo,
      dueTime: '12:00',
      priority: 'medium',
      category: 'errands',
      estimatedMinutes: 15,
      completed: true,
      completedAt: `${fourDaysAgo}T12:10:00`,
    },
  ];

  const timetable: TimetableBlock[] = [
    { id: 'seed_block_1', ownerId, title: 'Focus Work', dayOfWeek: 1, startTime: '09:00', endTime: '11:30', category: 'work', location: 'Home Desk' },
    { id: 'seed_block_2', ownerId, title: 'Study Block', dayOfWeek: 1, startTime: '14:00', endTime: '15:30', category: 'study', location: 'Room B' },
    { id: 'seed_block_3', ownerId, title: 'Morning Run', dayOfWeek: 2, startTime: '07:00', endTime: '08:00', category: 'health', location: 'Park Track' },
    { id: 'seed_block_4', ownerId, title: 'Design Review', dayOfWeek: 2, startTime: '10:00', endTime: '12:00', category: 'work', location: 'Office' },
    { id: 'seed_block_5', ownerId, title: 'Team Planning', dayOfWeek: 3, startTime: '09:30', endTime: '10:30', category: 'work', location: 'Room 2' },
    { id: 'seed_block_6', ownerId, title: 'Reading Hour', dayOfWeek: 3, startTime: '16:00', endTime: '17:30', category: 'study', location: 'Library' },
    { id: 'seed_block_7', ownerId, title: 'Gym Session', dayOfWeek: 4, startTime: '07:15', endTime: '08:15', category: 'health', location: 'Gym' },
    { id: 'seed_block_8', ownerId, title: 'Weekly Wrap-up', dayOfWeek: 5, startTime: '15:00', endTime: '16:00', category: 'personal', location: 'Home Desk' },
    { id: 'seed_block_9', ownerId, title: 'Deep Build', dayOfWeek: 5, startTime: '09:00', endTime: '12:00', category: 'work', location: 'Office' },
    { id: 'seed_block_10', ownerId, title: 'Errands & Prep', dayOfWeek: 6, startTime: '10:00', endTime: '12:00', category: 'errands', location: 'Kitchen' },
  ];

  const events: CalendarEvent[] = [
    { id: 'seed_event_1', ownerId, title: 'Quarterly Planning', date: today, startTime: '11:00', endTime: '12:00', category: 'work', location: 'Video Call', notes: 'Discuss upcoming milestones.', reminderMinutes: 15 },
    { id: 'seed_event_2', ownerId, title: 'Study Group', date: tomorrow, startTime: '16:00', endTime: '17:30', category: 'study', location: 'Library Floor 3', notes: 'Work through review questions.', reminderMinutes: 30 },
    { id: 'seed_event_3', ownerId, title: 'Family Dinner', date: inTwoDays, startTime: '19:00', endTime: '21:00', category: 'personal', location: 'Downtown', notes: 'Table booked for 7 PM.', reminderMinutes: 60 },
    { id: 'seed_event_4', ownerId, title: 'Routine Checkup', date: shiftDateKey(today, 5), startTime: '09:00', endTime: '09:45', category: 'health', location: 'Clinic', notes: 'Arrive ten minutes early.', reminderMinutes: 60 },
  ];

  const reminders: ReminderItem[] = [
    { id: 'seed_rem_1', ownerId, title: 'Water Break', message: 'Stand up, stretch, and drink a glass of water.', scheduledAt: formatLocalDateTimeInput(soon), repeat: 'daily', category: 'health', status: 'active', soundEnabled: true },
    { id: 'seed_rem_2', ownerId, title: 'Daily Wrap-up', message: 'Review open tasks and pick priorities for tomorrow.', scheduledAt: formatLocalDateTimeInput(later), repeat: 'weekdays', category: 'work', status: 'active', soundEnabled: true },
    { id: 'seed_rem_3', ownerId, title: 'Morning Plan', message: 'Check your timetable before starting messages.', scheduledAt: formatLocalDateTimeInput(tomorrowMorning), repeat: 'daily', category: 'personal', status: 'active', soundEnabled: false },
  ];

  const settings: UserSettings = {
    ownerId,
    theme: 'light',
    dailyTaskGoal: 5,
    soundAlerts: true,
    defaultReminderMinutes: 15,
  };

  return { tasks, timetable, events, reminders, settings };
}
