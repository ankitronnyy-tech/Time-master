import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import type { CalendarEvent, TaskItem, TimetableBlock } from '../types/models';
import {
  buildProductivityReport,
  buildTasksCsv,
  formatMinutesAsHours,
  getTodayKey,
} from '../utils/schedule';

interface ReportsViewProps {
  tasks: TaskItem[];
  timetable: TimetableBlock[];
  events: CalendarEvent[];
  dailyGoal: number;
  isDark: boolean;
  onUpdateDailyGoal: (goal: number) => Promise<void>;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  tasks,
  timetable,
  events,
  dailyGoal,
  isDark,
  onUpdateDailyGoal,
}) => {
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(7);
  const todayKey = useMemo(() => getTodayKey(), []);

  const report = useMemo(
    () => buildProductivityReport(tasks, timetable, rangeDays, todayKey),
    [tasks, timetable, rangeDays, todayKey]
  );

  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = isDark ? '#334155' : '#E2E8F0';
  const tooltipText = isDark ? '#F1F5F9' : '#0F172A';

  const handleExportCsv = () => {
    const csv = buildTasksCsv(tasks, events);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `timemaster-schedule-${todayKey}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Derived directly from your tasks and timetable
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Productivity Reports
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1" role="tablist" aria-label="Report range">
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                role="tab"
                aria-selected={rangeDays === days}
                onClick={() => setRangeDays(days)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  rangeDays === days
                    ? 'bg-white dark:bg-[#131B24] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {days} Days
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B24] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Summary metrics strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800">
        <div className="bg-white dark:bg-[#131B24] p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completion rate</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {report.completionRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {report.totalCompletedInRange} of {report.totalPlannedInRange} tasks ({rangeDays}d)
          </p>
        </div>

        <div className="bg-white dark:bg-[#131B24] p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active streak</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {report.streakDays} {report.streakDays === 1 ? 'day' : 'days'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Consecutive days completed
          </p>
        </div>

        <div className="bg-white dark:bg-[#131B24] p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Weekly routine</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatMinutesAsHours(report.weeklyTimetableMinutes)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Across {timetable.length} timetable blocks
          </p>
        </div>

        <div className="bg-white dark:bg-[#131B24] p-4 sm:p-5">
          <label htmlFor="daily-goal-input" className="block text-xs font-medium text-slate-500 dark:text-slate-400">
            Daily task goal
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              id="daily-goal-input"
              type="number"
              min={1}
              max={30}
              value={dailyGoal}
              onChange={(e) => {
                const next = Math.max(1, Math.min(30, Number(e.target.value) || 1));
                void onUpdateDailyGoal(next);
              }}
              className="w-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1117] px-2 py-0.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <span className="text-xs text-slate-500 dark:text-slate-400">tasks / day</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Adjustable target
          </p>
        </div>
      </div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Daily completion bar chart */}
        <section className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B24] p-4 sm:p-5">
          <div className="pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Daily Task Completion
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Completed versus pending tasks over the last {rangeDays} days
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#0F766E]" />
                Completed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-300 dark:bg-slate-700" />
                Pending
              </span>
            </div>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.dailySeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 12 }} axisLine={{ stroke: gridColor }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    color: tooltipText,
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="completed" name="Completed" stackId="a" fill="#0F766E" radius={[0, 0, 0, 0]} />
                <Bar dataKey="pending" name="Pending" stackId="a" fill={isDark ? '#334155' : '#CBD5E1'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Category allocation pie chart */}
        <section className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B24] p-4 sm:p-5">
          <div className="pb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Time by Category
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Combined hours from timetable and {rangeDays}-day tasks
            </p>
          </div>

          {report.categoryAllocation.length === 0 ? (
            <p className="py-20 text-center text-xs text-slate-500 dark:text-slate-400">
              Add tasks or timetable blocks to see your time distribution.
            </p>
          ) : (
            <div className="flex flex-col sm:flex-row xl:flex-col items-center gap-4">
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={report.categoryAllocation}
                      dataKey="minutes"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={82}
                      paddingAngle={2}
                    >
                      {report.categoryAllocation.map((entry) => (
                        <Cell key={entry.category} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: unknown) => [formatMinutesAsHours(Number(val)), 'Scheduled']}
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        color: tooltipText,
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <ul className="w-full divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {report.categoryAllocation.map((item) => (
                  <li key={item.category} className="py-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                      <span
                        className="h-2.5 w-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {item.hours}h
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Priority breakdown table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B24] overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Priority Breakdown
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-5 py-3">Priority</th>
                <th className="px-5 py-3 text-right">Completed</th>
                <th className="px-5 py-3 text-right">Pending</th>
                <th className="px-5 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {report.priorityCounts.map((row) => (
                <tr key={row.priority} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                    {row.label}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {row.completed}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {row.pending}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 font-medium">
                    {row.completed + row.pending}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
