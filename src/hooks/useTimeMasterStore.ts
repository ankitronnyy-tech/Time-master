import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { buildSeedData } from '../data/seedData';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase/config';
import type {
  CalendarEvent,
  ReminderItem,
  TaskItem,
  ThemeMode,
  TimetableBlock,
  UserSettings,
} from '../types/models';
import { generateSafeId } from '../utils/schedule';

const STORAGE_KEY_GUEST = 'timemaster_guest_data_v1';
const STORAGE_KEY_THEME = 'timemaster_theme';

interface GuestSnapshot {
  tasks: TaskItem[];
  timetable: TimetableBlock[];
  events: CalendarEvent[];
  reminders: ReminderItem[];
  settings: UserSettings;
}

function loadGuestData(): GuestSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_GUEST);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GuestSnapshot>;
      if (
        Array.isArray(parsed.tasks) &&
        Array.isArray(parsed.timetable) &&
        Array.isArray(parsed.events) &&
        Array.isArray(parsed.reminders)
      ) {
        return {
          tasks: parsed.tasks,
          timetable: parsed.timetable,
          events: parsed.events,
          reminders: parsed.reminders,
          settings: parsed.settings ?? {
            ownerId: 'guest',
            theme: getInitialTheme(),
            dailyTaskGoal: 5,
            soundAlerts: true,
            defaultReminderMinutes: 15,
          },
        };
      }
    }
  } catch {
    // Fallback to fresh seed data
  }
  const seeded = buildSeedData('guest');
  seeded.settings.theme = getInitialTheme();
  return seeded;
}

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = localStorage.getItem(STORAGE_KEY_THEME);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function useTimeMasterStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [loadingCloud, setLoadingCloud] = useState(false);

  const [tasks, setTasks] = useState<TaskItem[]>(() => loadGuestData().tasks);
  const [timetable, setTimetable] = useState<TimetableBlock[]>(() => loadGuestData().timetable);
  const [events, setEvents] = useState<CalendarEvent[]>(() => loadGuestData().events);
  const [reminders, setReminders] = useState<ReminderItem[]>(() => loadGuestData().reminders);
  const [settings, setSettings] = useState<UserSettings>(() => loadGuestData().settings);
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());

  // Apply dark class to <html> immediately when theme changes
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEY_THEME, theme);
    } catch {
      // Ignore storage errors
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0B1117' : '#0F766E');
    }
  }, [theme]);

  // Persist guest data in localStorage when signed out
  useEffect(() => {
    if (!authReady || user) return;
    try {
      const payload: GuestSnapshot = { tasks, timetable, events, reminders, settings: { ...settings, theme } };
      localStorage.setItem(STORAGE_KEY_GUEST, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [authReady, user, tasks, timetable, events, reminders, settings, theme]);

  // Watch auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setSyncError(null);
      if (!nextUser) {
        const guest = loadGuestData();
        setTasks(guest.tasks);
        setTimetable(guest.timetable);
        setEvents(guest.events);
        setReminders(guest.reminders);
        setSettings(guest.settings);
      }
    });
    return unsub;
  }, []);

  // Subscribe to Firestore when signed in
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    setLoadingCloud(true);
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 4) setLoadingCloud(false);
    };

    const tasksPath = `users/${uid}/tasks`;
    const timetablePath = `users/${uid}/timetable`;
    const eventsPath = `users/${uid}/events`;
    const remindersPath = `users/${uid}/reminders`;

    const unsubTasks = onSnapshot(
      query(collection(db, tasksPath), where('ownerId', '==', uid), limit(150)),
      (snap) => {
        const rows: TaskItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            title: String(data.title ?? ''),
            notes: String(data.notes ?? ''),
            dueDate: String(data.dueDate ?? ''),
            dueTime: String(data.dueTime ?? ''),
            priority: (data.priority as TaskItem['priority']) || 'medium',
            category: (data.category as TaskItem['category']) || 'work',
            estimatedMinutes: Number(data.estimatedMinutes ?? 30),
            completed: Boolean(data.completed),
            completedAt: String(data.completedAt ?? ''),
          };
        });
        setTasks(rows);
        markLoaded();
      },
      (err) => {
        setLoadingCloud(false);
        setSyncError('Unable to sync tasks.');
        handleFirestoreError(err, OperationType.LIST, tasksPath);
      }
    );

    const unsubTimetable = onSnapshot(
      query(collection(db, timetablePath), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const rows: TimetableBlock[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            title: String(data.title ?? ''),
            dayOfWeek: Number(data.dayOfWeek ?? 1),
            startTime: String(data.startTime ?? '09:00'),
            endTime: String(data.endTime ?? '10:00'),
            category: (data.category as TimetableBlock['category']) || 'work',
            location: String(data.location ?? ''),
          };
        });
        setTimetable(rows);
        markLoaded();
      },
      (err) => {
        setLoadingCloud(false);
        setSyncError('Unable to sync timetable.');
        handleFirestoreError(err, OperationType.LIST, timetablePath);
      }
    );

    const unsubEvents = onSnapshot(
      query(collection(db, eventsPath), where('ownerId', '==', uid), limit(150)),
      (snap) => {
        const rows: CalendarEvent[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            title: String(data.title ?? ''),
            date: String(data.date ?? ''),
            startTime: String(data.startTime ?? '09:00'),
            endTime: String(data.endTime ?? '10:00'),
            category: (data.category as CalendarEvent['category']) || 'work',
            location: String(data.location ?? ''),
            notes: String(data.notes ?? ''),
            reminderMinutes: Number(data.reminderMinutes ?? 15),
          };
        });
        setEvents(rows);
        markLoaded();
      },
      (err) => {
        setLoadingCloud(false);
        setSyncError('Unable to sync calendar events.');
        handleFirestoreError(err, OperationType.LIST, eventsPath);
      }
    );

    const unsubReminders = onSnapshot(
      query(collection(db, remindersPath), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const rows: ReminderItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            title: String(data.title ?? ''),
            message: String(data.message ?? ''),
            scheduledAt: String(data.scheduledAt ?? ''),
            repeat: (data.repeat as ReminderItem['repeat']) || 'once',
            category: (data.category as ReminderItem['category']) || 'personal',
            status: (data.status as ReminderItem['status']) || 'active',
            soundEnabled: Boolean(data.soundEnabled),
          };
        });
        setReminders(rows);
        markLoaded();
      },
      (err) => {
        setLoadingCloud(false);
        setSyncError('Unable to sync reminders.');
        handleFirestoreError(err, OperationType.LIST, remindersPath);
      }
    );

    // One-time settings read
    const settingsPath = `users/${uid}/settings/preferences`;
    getDoc(doc(db, `users/${uid}/settings`, 'preferences'))
      .then((snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const loadedTheme = data.theme === 'dark' ? 'dark' : 'light';
          setSettings({
            ownerId: uid,
            theme: loadedTheme,
            dailyTaskGoal: Number(data.dailyTaskGoal ?? 5),
            soundAlerts: Boolean(data.soundAlerts ?? true),
            defaultReminderMinutes: Number(data.defaultReminderMinutes ?? 15),
          });
          setTheme(loadedTheme);
        }
      })
      .catch((err) => {
        console.warn('Settings fetch skipped:', settingsPath, err);
      });

    return () => {
      unsubTasks();
      unsubTimetable();
      unsubEvents();
      unsubReminders();
    };
  }, [authReady, uid]);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setSyncError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign-in was cancelled.';
      if (!message.includes('popup-closed-by-user')) {
        setSyncError('Could not complete Google sign-in. Please try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const toggleTheme = useCallback(async () => {
    const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    setSettings((prev) => ({ ...prev, theme: nextTheme }));
    if (user?.uid) {
      const path = `users/${user.uid}/settings/preferences`;
      try {
        const ref = doc(db, `users/${user.uid}/settings`, 'preferences');
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, { theme: nextTheme, updatedAt: serverTimestamp() });
        } else {
          await setDoc(ref, {
            ownerId: user.uid,
            theme: nextTheme,
            dailyTaskGoal: settings.dailyTaskGoal,
            soundAlerts: settings.soundAlerts,
            defaultReminderMinutes: settings.defaultReminderMinutes,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }
  }, [theme, user?.uid, settings.dailyTaskGoal, settings.soundAlerts, settings.defaultReminderMinutes]);

  const updateSettings = useCallback(
    async (patch: Partial<Pick<UserSettings, 'dailyTaskGoal' | 'soundAlerts' | 'defaultReminderMinutes'>>) => {
      const next: UserSettings = {
        ...settings,
        ...patch,
        theme,
        ownerId: user?.uid ?? 'guest',
      };
      setSettings(next);
      if (user?.uid) {
        const path = `users/${user.uid}/settings/preferences`;
        try {
          const ref = doc(db, `users/${user.uid}/settings`, 'preferences');
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, { ...patch, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              theme,
              dailyTaskGoal: next.dailyTaskGoal,
              soundAlerts: next.soundAlerts,
              defaultReminderMinutes: next.defaultReminderMinutes,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, path);
        }
      }
    },
    [settings, theme, user?.uid]
  );

  // --- TASKS ---
  const saveTask = useCallback(
    async (input: Omit<TaskItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      const ownerId = user?.uid ?? 'guest';
      const id = existingId ?? generateSafeId('task');
      if (!user?.uid) {
        setTasks((prev) => {
          const item: TaskItem = { ...input, id, ownerId };
          if (existingId) {
            return prev.map((t) => (t.id === existingId ? item : t));
          }
          return [item, ...prev];
        });
        return;
      }

      const path = `users/${ownerId}/tasks/${id}`;
      try {
        const ref = doc(db, `users/${ownerId}/tasks`, id);
        if (existingId) {
          await updateDoc(ref, {
            title: input.title,
            notes: input.notes,
            dueDate: input.dueDate,
            dueTime: input.dueTime,
            priority: input.priority,
            category: input.category,
            estimatedMinutes: input.estimatedMinutes,
            completed: input.completed,
            completedAt: input.completedAt,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ownerId,
            title: input.title,
            notes: input.notes,
            dueDate: input.dueDate,
            dueTime: input.dueTime,
            priority: input.priority,
            category: input.category,
            estimatedMinutes: input.estimatedMinutes,
            completed: input.completed,
            completedAt: input.completedAt,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [user?.uid]
  );

  const toggleTaskCompleted = useCallback(
    async (task: TaskItem) => {
      const nextCompleted = !task.completed;
      const nextCompletedAt = nextCompleted ? new Date().toISOString() : '';
      if (!user?.uid) {
        setTasks((prev) =>
          prev.map((t) => (t.id === task.id ? { ...t, completed: nextCompleted, completedAt: nextCompletedAt } : t))
        );
        return;
      }
      const path = `users/${user.uid}/tasks/${task.id}`;
      try {
        await updateDoc(doc(db, `users/${user.uid}/tasks`, task.id), {
          completed: nextCompleted,
          completedAt: nextCompletedAt,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user?.uid]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      if (!user?.uid) {
        setTasks((prev) => prev.filter((t) => t.id !== taskId));
        return;
      }
      const path = `users/${user.uid}/tasks/${taskId}`;
      try {
        await deleteDoc(doc(db, `users/${user.uid}/tasks`, taskId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user?.uid]
  );

  // --- TIMETABLE ---
  const saveTimetableBlock = useCallback(
    async (input: Omit<TimetableBlock, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      const ownerId = user?.uid ?? 'guest';
      const id = existingId ?? generateSafeId('block');
      if (!user?.uid) {
        setTimetable((prev) => {
          const item: TimetableBlock = { ...input, id, ownerId };
          if (existingId) {
            return prev.map((b) => (b.id === existingId ? item : b));
          }
          return [...prev, item];
        });
        return;
      }
      const path = `users/${ownerId}/timetable/${id}`;
      try {
        const ref = doc(db, `users/${ownerId}/timetable`, id);
        if (existingId) {
          await updateDoc(ref, {
            title: input.title,
            dayOfWeek: input.dayOfWeek,
            startTime: input.startTime,
            endTime: input.endTime,
            category: input.category,
            location: input.location,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ownerId,
            title: input.title,
            dayOfWeek: input.dayOfWeek,
            startTime: input.startTime,
            endTime: input.endTime,
            category: input.category,
            location: input.location,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [user?.uid]
  );

  const deleteTimetableBlock = useCallback(
    async (blockId: string) => {
      if (!user?.uid) {
        setTimetable((prev) => prev.filter((b) => b.id !== blockId));
        return;
      }
      const path = `users/${user.uid}/timetable/${blockId}`;
      try {
        await deleteDoc(doc(db, `users/${user.uid}/timetable`, blockId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user?.uid]
  );

  // --- EVENTS ---
  const saveEvent = useCallback(
    async (input: Omit<CalendarEvent, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      const ownerId = user?.uid ?? 'guest';
      const id = existingId ?? generateSafeId('event');
      if (!user?.uid) {
        setEvents((prev) => {
          const item: CalendarEvent = { ...input, id, ownerId };
          if (existingId) {
            return prev.map((e) => (e.id === existingId ? item : e));
          }
          return [...prev, item];
        });
        return;
      }
      const path = `users/${ownerId}/events/${id}`;
      try {
        const ref = doc(db, `users/${ownerId}/events`, id);
        if (existingId) {
          await updateDoc(ref, {
            title: input.title,
            date: input.date,
            startTime: input.startTime,
            endTime: input.endTime,
            category: input.category,
            location: input.location,
            notes: input.notes,
            reminderMinutes: input.reminderMinutes,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ownerId,
            title: input.title,
            date: input.date,
            startTime: input.startTime,
            endTime: input.endTime,
            category: input.category,
            location: input.location,
            notes: input.notes,
            reminderMinutes: input.reminderMinutes,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [user?.uid]
  );

  const deleteEvent = useCallback(
    async (eventId: string) => {
      if (!user?.uid) {
        setEvents((prev) => prev.filter((e) => e.id !== eventId));
        return;
      }
      const path = `users/${user.uid}/events/${eventId}`;
      try {
        await deleteDoc(doc(db, `users/${user.uid}/events`, eventId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user?.uid]
  );

  // --- REMINDERS ---
  const saveReminder = useCallback(
    async (input: Omit<ReminderItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      const ownerId = user?.uid ?? 'guest';
      const id = existingId ?? generateSafeId('rem');
      if (!user?.uid) {
        setReminders((prev) => {
          const item: ReminderItem = { ...input, id, ownerId };
          if (existingId) {
            return prev.map((r) => (r.id === existingId ? item : r));
          }
          return [item, ...prev];
        });
        return;
      }
      const path = `users/${ownerId}/reminders/${id}`;
      try {
        const ref = doc(db, `users/${ownerId}/reminders`, id);
        if (existingId) {
          await updateDoc(ref, {
            title: input.title,
            message: input.message,
            scheduledAt: input.scheduledAt,
            repeat: input.repeat,
            category: input.category,
            status: input.status,
            soundEnabled: input.soundEnabled,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ownerId,
            title: input.title,
            message: input.message,
            scheduledAt: input.scheduledAt,
            repeat: input.repeat,
            category: input.category,
            status: input.status,
            soundEnabled: input.soundEnabled,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [user?.uid]
  );

  const updateReminderStatus = useCallback(
    async (reminder: ReminderItem, status: ReminderItem['status'], scheduledAt?: string) => {
      const nextScheduledAt = scheduledAt ?? reminder.scheduledAt;
      if (!user?.uid) {
        setReminders((prev) =>
          prev.map((r) => (r.id === reminder.id ? { ...r, status, scheduledAt: nextScheduledAt } : r))
        );
        return;
      }
      const path = `users/${user.uid}/reminders/${reminder.id}`;
      try {
        await updateDoc(doc(db, `users/${user.uid}/reminders`, reminder.id), {
          status,
          scheduledAt: nextScheduledAt,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user?.uid]
  );

  const deleteReminder = useCallback(
    async (reminderId: string) => {
      if (!user?.uid) {
        setReminders((prev) => prev.filter((r) => r.id !== reminderId));
        return;
      }
      const path = `users/${user.uid}/reminders/${reminderId}`;
      try {
        await deleteDoc(doc(db, `users/${user.uid}/reminders`, reminderId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user?.uid]
  );

  // Explicit one-click starter data import for signed-in users (<= 10 docs total)
  const importSampleData = useCallback(async () => {
    if (!user?.uid) return;
    const ownerId = user.uid;
    const seeded = buildSeedData(ownerId);
    const batch = writeBatch(db);
    seeded.tasks.slice(0, 4).forEach((t) => {
      batch.set(doc(db, `users/${ownerId}/tasks`, generateSafeId('task')), {
        ownerId,
        title: t.title,
        notes: t.notes,
        dueDate: t.dueDate,
        dueTime: t.dueTime,
        priority: t.priority,
        category: t.category,
        estimatedMinutes: t.estimatedMinutes,
        completed: t.completed,
        completedAt: t.completedAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    seeded.timetable.slice(0, 3).forEach((b) => {
      batch.set(doc(db, `users/${ownerId}/timetable`, generateSafeId('block')), {
        ownerId,
        title: b.title,
        dayOfWeek: b.dayOfWeek,
        startTime: b.startTime,
        endTime: b.endTime,
        category: b.category,
        location: b.location,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    seeded.events.slice(0, 2).forEach((e) => {
      batch.set(doc(db, `users/${ownerId}/events`, generateSafeId('event')), {
        ownerId,
        title: e.title,
        date: e.date,
        startTime: e.startTime,
        endTime: e.endTime,
        category: e.category,
        location: e.location,
        notes: e.notes,
        reminderMinutes: e.reminderMinutes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    seeded.reminders.slice(0, 1).forEach((r) => {
      batch.set(doc(db, `users/${ownerId}/reminders`, generateSafeId('rem')), {
        ownerId,
        title: r.title,
        message: r.message,
        scheduledAt: r.scheduledAt,
        repeat: r.repeat,
        category: r.category,
        status: r.status,
        soundEnabled: r.soundEnabled,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${ownerId}`);
    }
  }, [user?.uid]);

  return {
    user,
    authReady,
    authBusy,
    syncError,
    loadingCloud,
    tasks,
    timetable,
    events,
    reminders,
    settings,
    theme,
    signInWithGoogle,
    signOutUser,
    toggleTheme,
    updateSettings,
    saveTask,
    toggleTaskCompleted,
    deleteTask,
    saveTimetableBlock,
    deleteTimetableBlock,
    saveEvent,
    deleteEvent,
    saveReminder,
    updateReminderStatus,
    deleteReminder,
    importSampleData,
  };
}
