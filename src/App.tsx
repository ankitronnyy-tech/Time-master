import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  CalendarDays,
  CheckSquare,
  Clock,
  Download,
  LogIn,
  LogOut,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { CalendarView } from './components/CalendarView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InstallAppModal } from './components/InstallAppModal';
import { OfflineBanner } from './components/OfflineBanner';
import { RemindersView } from './components/RemindersView';
import { ReportsView } from './components/ReportsView';
import { TimetableView } from './components/TimetableView';
import { TodayView } from './components/TodayView';
import { useTimeMasterStore } from './hooks/useTimeMasterStore';
import { playReminderChime, sendBrowserNotification } from './services/sound';
import type { ActiveAlert, AppView } from './types/models';
import { isReminderDueNow } from './utils/schedule';

const NAV_ITEMS: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'today', label: 'Today', icon: CheckSquare },
  { id: 'timetable', label: 'Timetable', icon: Clock },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'reminders', label: 'Reminders', icon: Bell },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

function TimeMasterShell() {
  const store = useTimeMasterStore();
  const [view, setView] = useState<AppView>('today');
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [activeAlert, setActiveAlert] = useState<ActiveAlert | null>(null);
  const firedIdsRef = useRef<Set<string>>(new Set());

  const triggerAlert = useCallback(
    (title: string, message: string, playSound: boolean, reminderId?: string) => {
      setActiveAlert({
        id: `${Date.now()}`,
        reminderId,
        title,
        message,
        timestamp: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      });
      if (playSound && store.settings.soundAlerts) {
        playReminderChime();
      }
      void sendBrowserNotification(title, message);
    },
    [store.settings.soundAlerts]
  );

  // Check due reminders every 15 seconds while the app is open
  useEffect(() => {
    const checkDue = () => {
      const now = new Date();
      for (const rem of store.reminders) {
        const fireKey = `${rem.id}_${rem.scheduledAt}`;
        if (firedIdsRef.current.has(fireKey)) continue;
        if (isReminderDueNow(rem, now)) {
          firedIdsRef.current.add(fireKey);
          triggerAlert(rem.title, rem.message || 'Scheduled reminder is due now.', rem.soundEnabled, rem.id);
        }
      }
    };
    checkDue();
    const timer = window.setInterval(checkDue, 15_000);
    return () => window.clearInterval(timer);
  }, [store.reminders, triggerAlert]);

  const activeRemindersCount = store.reminders.filter((r) => r.status !== 'dismissed').length;
  const isEmptyCloudAccount =
    Boolean(store.user) &&
    !store.loadingCloud &&
    store.tasks.length === 0 &&
    store.timetable.length === 0 &&
    store.events.length === 0 &&
    store.reminders.length === 0;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1117] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar (248px) */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F161E] sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white shrink-0">
            <Clock className="h-5 w-5" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            TimeMaster
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`w-full flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`}
              >
                <span className="inline-flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'reminders' && activeRemindersCount > 0 && (
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {activeRemindersCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-3 py-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button
            type="button"
            onClick={() => setInstallModalOpen(true)}
            className="w-full flex items-center gap-3 rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="h-4 w-4 shrink-0" />
            Install App
          </button>

          <button
            type="button"
            onClick={() => void store.toggleTheme()}
            aria-label={store.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-full flex items-center gap-3 rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
          >
            {store.theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4 shrink-0" />
                Light Mode
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 shrink-0" />
                Dark Mode
              </>
            )}
          </button>

          {store.user ? (
            <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-800 px-2 space-y-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {store.user.displayName || 'Signed in'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Cloud sync active
                </p>
              </div>
              <button
                type="button"
                disabled={store.authBusy}
                onClick={() => void store.signOutUser()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={store.authBusy}
              onClick={() => void store.signInWithGoogle()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign in to sync
            </button>
          )}
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Header (strictly compact to respect 15% sticky cap with bottom nav) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0F161E]/95 backdrop-blur-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-teal-700 text-white shrink-0">
              <Clock className="h-4 w-4" />
            </div>
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              TimeMaster
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setInstallModalOpen(true)}
              aria-label="Install app"
              className="rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void store.toggleTheme()}
              aria-label={store.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {store.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {store.user ? (
              <button
                type="button"
                onClick={() => void store.signOutUser()}
                aria-label="Sign out"
                className="rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void store.signInWithGoogle()}
                aria-label="Sign in to sync"
                className="rounded-lg p-2 text-teal-700 dark:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <LogIn className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>

        {/* Live in-app reminder alert banner */}
        {activeAlert && (
          <div
            role="alert"
            className="mx-4 lg:mx-8 mt-4 rounded-xl border border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/70 px-4 py-3 flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-3 min-w-0">
              <Bell className="h-5 w-5 text-teal-700 dark:text-teal-300 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-teal-950 dark:text-teal-100">
                  {activeAlert.title} · <span className="font-mono font-normal text-xs">{activeAlert.timestamp}</span>
                </p>
                <p className="text-xs text-teal-900/80 dark:text-teal-200/80">
                  {activeAlert.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveAlert(null)}
              aria-label="Dismiss alert"
              className="rounded-md p-1 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900 transition-colors shrink-0 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {store.syncError && (
          <div
            role="alert"
            className="mx-4 lg:mx-8 mt-4 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300"
          >
            {store.syncError}
          </div>
        )}

        {isEmptyCloudAccount && (
          <div className="mx-4 lg:mx-8 mt-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B24] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-slate-700 dark:text-slate-300">
              Your cloud workspace is ready. Start adding items or load a small sample schedule.
            </p>
            <button
              type="button"
              onClick={() => void store.importSampleData()}
              className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Load Sample Schedule
            </button>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {store.loadingCloud ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-8 w-48 rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-24 rounded-xl bg-slate-200 dark:bg-slate-800" />
                ))}
              </div>
              <div className="h-72 rounded-xl bg-slate-200 dark:bg-slate-800" />
            </div>
          ) : (
            <>
              {view === 'today' && (
                <TodayView
                  tasks={store.tasks}
                  timetable={store.timetable}
                  events={store.events}
                  reminders={store.reminders}
                  dailyGoal={store.settings.dailyTaskGoal}
                  onSaveTask={store.saveTask}
                  onToggleTask={store.toggleTaskCompleted}
                  onDeleteTask={store.deleteTask}
                  onNavigate={(next) => setView(next)}
                />
              )}

              {view === 'timetable' && (
                <TimetableView
                  blocks={store.timetable}
                  onSaveBlock={store.saveTimetableBlock}
                  onDeleteBlock={store.deleteTimetableBlock}
                />
              )}

              {view === 'calendar' && (
                <CalendarView
                  events={store.events}
                  tasks={store.tasks}
                  defaultReminderMinutes={store.settings.defaultReminderMinutes}
                  onSaveEvent={store.saveEvent}
                  onDeleteEvent={store.deleteEvent}
                />
              )}

              {view === 'reminders' && (
                <RemindersView
                  reminders={store.reminders}
                  soundAlerts={store.settings.soundAlerts}
                  onToggleSound={() =>
                    store.updateSettings({ soundAlerts: !store.settings.soundAlerts })
                  }
                  onSaveReminder={store.saveReminder}
                  onUpdateStatus={store.updateReminderStatus}
                  onDeleteReminder={store.deleteReminder}
                  onTriggerTestAlert={(title, msg) => triggerAlert(title, msg, true)}
                />
              )}

              {view === 'reports' && (
                <ReportsView
                  tasks={store.tasks}
                  timetable={store.timetable}
                  events={store.events}
                  dailyGoal={store.settings.dailyTaskGoal}
                  isDark={store.theme === 'dark'}
                  onUpdateDailyGoal={(goal) => store.updateSettings({ dailyTaskGoal: goal })}
                />
              )}
            </>
          )}
        </main>

        {/* Mobile Bottom Navigation (56px height, keeping header + bottom <= 112px < 15% of 844px) */}
        <nav
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0F161E]/95 backdrop-blur-sm grid grid-cols-5"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate max-w-full px-1">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <InstallAppModal open={installModalOpen} onClose={() => setInstallModalOpen(false)} />
        <OfflineBanner />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TimeMasterShell />
    </ErrorBoundary>
  );
}
