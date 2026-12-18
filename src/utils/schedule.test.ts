import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildProductivityReport,
  buildTasksCsv,
  calculateTimeMinutes,
  computeDailyProgress,
  computeSnoozedIso,
  computeStreak,
  escapeCsvCell,
  getDueStatusLabel,
  getMonthCalendarGrid,
  hasTimetableOverlap,
  validateEventInput,
  validateReminderInput,
  validateTaskInput,
  validateTimetableInput,
} from './schedule';
import type { CalendarEvent, TaskItem, TimetableBlock } from '../types/models';

const sampleTasks: TaskItem[] = [
  {
    id: 't1',
    ownerId: 'u1',
    title: 'Ship sprint review deck',
    notes: '',
    dueDate: '2026-12-18',
    dueTime: '11:00',
    priority: 'high',
    category: 'work',
    estimatedMinutes: 60,
    completed: true,
    completedAt: '2026-12-18T09:30:00',
  },
  {
    id: 't2',
    ownerId: 'u1',
    title: 'Draft study notes',
    notes: '',
    dueDate: '2026-12-18',
    dueTime: '15:00',
    priority: 'high',
    category: 'study',
    estimatedMinutes: 45,
    completed: false,
    completedAt: '',
  },
  {
    id: 't3',
    ownerId: 'u1',
    title: 'Evening walk',
    notes: '',
    dueDate: '2026-12-17',
    dueTime: '18:00',
    priority: 'low',
    category: 'health',
    estimatedMinutes: 30,
    completed: true,
    completedAt: '2026-12-17T18:40:00',
  },
  {
    id: 't4',
    ownerId: 'u1',
    title: 'Pay utility bill',
    notes: '',
    dueDate: '2026-12-16',
    dueTime: '',
    priority: 'medium',
    category: 'errands',
    estimatedMinutes: 15,
    completed: false,
    completedAt: '',
  },
];

const sampleBlocks: TimetableBlock[] = [
  {
    id: 'b1',
    ownerId: 'u1',
    title: 'Deep Focus',
    dayOfWeek: 1,
    startTime: '09:00',
    endTime: '11:00',
    category: 'work',
    location: 'Desk',
  },
  {
    id: 'b2',
    ownerId: 'u1',
    title: 'Gym',
    dayOfWeek: 1,
    startTime: '17:30',
    endTime: '18:30',
    category: 'health',
    location: 'Local Gym',
  },
];

test('computeDailyProgress calculates totals, percentages, and high-priority pending count', () => {
  const result = computeDailyProgress(sampleTasks, '2026-12-18');
  assert.equal(result.total, 2);
  assert.equal(result.completed, 1);
  assert.equal(result.pending, 1);
  assert.equal(result.percent, 50);
  assert.equal(result.highPriorityPending, 1);
  assert.equal(result.plannedMinutes, 105);
  assert.equal(result.completedMinutes, 60);
});

test('computeDailyProgress handles empty day cleanly', () => {
  const result = computeDailyProgress([], '2026-12-18');
  assert.equal(result.total, 0);
  assert.equal(result.percent, 0);
});

test('computeStreak counts consecutive completed days ending today', () => {
  assert.equal(computeStreak(sampleTasks, '2026-12-18'), 2);
  assert.equal(computeStreak([], '2026-12-18'), 0);
});

test('hasTimetableOverlap detects overlapping blocks and ignores self', () => {
  const overlap = hasTimetableOverlap(sampleBlocks, { dayOfWeek: 1, startTime: '10:30', endTime: '11:30' });
  assert.equal(overlap?.id, 'b1');

  const noOverlapAdjacent = hasTimetableOverlap(sampleBlocks, { dayOfWeek: 1, startTime: '11:00', endTime: '12:00' });
  assert.equal(noOverlapAdjacent, null);

  const ignoreSelf = hasTimetableOverlap(sampleBlocks, { dayOfWeek: 1, startTime: '09:30', endTime: '10:30' }, 'b1');
  assert.equal(ignoreSelf, null);
});

test('getMonthCalendarGrid always returns 42 cells with correct today marker', () => {
  const cells = getMonthCalendarGrid(2026, 11, '2026-12-18'); // December 2026
  assert.equal(cells.length, 42);
  assert.equal(cells.filter((c) => c.inMonth).length, 31);
  assert.equal(cells.filter((c) => c.isToday).length, 1);
  assert.equal(cells.find((c) => c.isToday)?.dateKey, '2026-12-18');
});

test('getDueStatusLabel flags overdue tasks accurately', () => {
  const overdue = getDueStatusLabel('2026-12-16', '', false, '2026-12-18');
  assert.equal(overdue.overdue, true);
  assert.ok(overdue.label.startsWith('Overdue'));

  const donePast = getDueStatusLabel('2026-12-16', '', true, '2026-12-18');
  assert.equal(donePast.overdue, false);
});

test('buildProductivityReport produces 7-day series and category allocation', () => {
  const report = buildProductivityReport(sampleTasks, sampleBlocks, 7, '2026-12-18');
  assert.equal(report.dailySeries.length, 7);
  assert.equal(report.weeklyTimetableMinutes, 180);
  assert.equal(report.totalCompletedInRange, 2);
  assert.equal(report.totalPlannedInRange, 4);
  assert.equal(report.completionRate, 50);
  assert.ok(report.categoryAllocation.length >= 3);
});

test('computeSnoozedIso advances future timestamps or starts from now', () => {
  const now = new Date(2026, 11, 18, 10, 0, 0);
  const fromPast = computeSnoozedIso('2026-12-18T08:00', 15, now);
  assert.equal(fromPast, '2026-12-18T10:15');

  const fromFuture = computeSnoozedIso('2026-12-18T12:00', 60, now);
  assert.equal(fromFuture, '2026-12-18T13:00');
});

test('validation helpers enforce blueprint bounds', () => {
  assert.ok(validateTaskInput({ title: '  ', notes: '', dueDate: '2026-12-18', dueTime: '', estimatedMinutes: 30 }));
  assert.equal(validateTaskInput({ title: 'Valid', notes: '', dueDate: '2026-12-18', dueTime: '09:30', estimatedMinutes: 30 }), null);
  assert.ok(validateTaskInput({ title: 'x'.repeat(141), notes: '', dueDate: '2026-12-18', dueTime: '', estimatedMinutes: 30 }));

  assert.ok(validateTimetableInput({ title: 'Class', dayOfWeek: 1, startTime: '11:00', endTime: '10:00', location: '' }));
  assert.equal(validateTimetableInput({ title: 'Class', dayOfWeek: 1, startTime: '10:00', endTime: '11:00', location: 'Room 2' }), null);

  assert.ok(validateEventInput({ title: 'Call', date: '2026-12-18', startTime: '14:00', endTime: '13:00', location: '', notes: '', reminderMinutes: 15 }));
  assert.equal(validateEventInput({ title: 'Call', date: '2026-12-18', startTime: '13:00', endTime: '14:00', location: 'Zoom', notes: '', reminderMinutes: 15 }), null);

  assert.ok(validateReminderInput({ title: '', message: 'msg', scheduledAt: '2026-12-18T12:00' }));
  assert.equal(validateReminderInput({ title: 'Hydrate', message: 'Drink water', scheduledAt: '2026-12-18T12:00' }), null);
});

test('CSV escaping neutralizes formula injection and handles commas/quotes', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('Plan, "Q1"'), '"Plan, ""Q1"""');

  const events: CalendarEvent[] = [
    {
      id: 'e1',
      ownerId: 'u1',
      title: 'Team Sync',
      date: '2026-12-18',
      startTime: '10:00',
      endTime: '10:30',
      category: 'work',
      location: 'Room A',
      notes: 'Review roadmap',
      reminderMinutes: 10,
    },
  ];
  const csv = buildTasksCsv(sampleTasks.slice(0, 1), events);
  assert.ok(csv.includes('Ship sprint review deck'));
  assert.ok(csv.includes('Team Sync'));
  assert.equal(calculateTimeMinutes('10:30'), 630);
});
