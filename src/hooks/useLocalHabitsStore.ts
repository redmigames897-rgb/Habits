import { useCallback, useEffect, useState } from 'react';
import type {
  Habit,
  HabitFrequency,
  PriorityLevel,
  ReminderItem,
  ReminderRepeat,
  RoutineBlock,
  RoutinePeriod,
  ThemeMode,
  TodoItem,
  UserProfile,
  WorkspaceData,
} from '../types/habits';
import { addDays, getTodayKey } from '../utils/dateUtils';

const STORAGE_KEY = 'habits_local_workspace_v1';

function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function createStarterWorkspace(): WorkspaceData {
  const today = getTodayKey();
  const d1 = addDays(today, -1);
  const d2 = addDays(today, -2);
  const d3 = addDays(today, -3);
  const d4 = addDays(today, -4);
  const d5 = addDays(today, -5);
  const d6 = addDays(today, -6);
  const d8 = addDays(today, -8);
  const d9 = addDays(today, -9);

  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  const nowIso = new Date().toISOString();

  return {
    profile: {
      id: 'local-profile',
      profileName: 'Alex Morgan',
      focusGoal: 'Build consistent morning energy and deep focus blocks.',
      dailyTarget: 4,
      avatarColor: '#0D9488',
      createdAt: nowIso,
    },
    theme: prefersDark ? 'dark' : 'light',
    hasSeedData: true,
    habits: [
      {
        id: 'hab-hydrate',
        title: 'Drink 500ml water on waking',
        category: 'Health',
        frequency: 'daily',
        completedDates: [d9, d8, d6, d5, d4, d3, d2, d1, today],
        createdAt: nowIso,
      },
      {
        id: 'hab-read',
        title: 'Read 20 pages nonfiction',
        category: 'Learning',
        frequency: 'daily',
        completedDates: [d6, d5, d4, d3, d2, d1],
        createdAt: nowIso,
      },
      {
        id: 'hab-walk',
        title: '30-minute brisk walk',
        category: 'Movement',
        frequency: 'daily',
        completedDates: [d8, d5, d4, d2, d1, today],
        createdAt: nowIso,
      },
      {
        id: 'hab-journal',
        title: 'Evening reflection & 3 wins',
        category: 'Mindset',
        frequency: 'daily',
        completedDates: [d6, d4, d3, d1],
        createdAt: nowIso,
      },
    ],
    routine: [
      {
        id: 'rt-1',
        title: 'Morning hydration & sunlight',
        time: '06:45',
        durationMinutes: 15,
        period: 'morning',
        notes: 'Step outside for 10 minutes before checking phone.',
        completedDates: [d3, d2, d1, today],
        createdAt: nowIso,
      },
      {
        id: 'rt-2',
        title: 'Deep work sprint (no notifications)',
        time: '08:30',
        durationMinutes: 90,
        period: 'morning',
        notes: 'Single highest-priority project block.',
        completedDates: [d2, d1],
        createdAt: nowIso,
      },
      {
        id: 'rt-3',
        title: 'Midday stretch & lunch away from desk',
        time: '12:30',
        durationMinutes: 40,
        period: 'afternoon',
        notes: 'Reset posture and rest eyes.',
        completedDates: [d1],
        createdAt: nowIso,
      },
      {
        id: 'rt-4',
        title: 'Screen curfew & tomorrow prep',
        time: '21:15',
        durationMinutes: 20,
        period: 'evening',
        notes: 'Set top 3 tasks for tomorrow morning.',
        completedDates: [d2, d1],
        createdAt: nowIso,
      },
    ],
    todos: [
      {
        id: 'td-1',
        title: 'Finalize weekly sprint priorities',
        priority: 'high',
        dueDate: today,
        category: 'Work',
        completed: false,
        createdAt: nowIso,
      },
      {
        id: 'td-2',
        title: 'Refill electrolytes & coffee beans',
        priority: 'medium',
        dueDate: today,
        category: 'Errands',
        completed: true,
        completedAt: nowIso,
        createdAt: nowIso,
      },
      {
        id: 'td-3',
        title: 'Review monthly savings transfer',
        priority: 'high',
        dueDate: addDays(today, 1),
        category: 'Finance',
        completed: false,
        createdAt: nowIso,
      },
      {
        id: 'td-4',
        title: 'Organize reading highlights',
        priority: 'low',
        dueDate: addDays(today, 3),
        category: 'Learning',
        completed: false,
        createdAt: nowIso,
      },
    ],
    reminders: [
      {
        id: 'rm-1',
        title: 'Evening shutdown & habit check-in',
        dateTime: `${today}T21:00`,
        repeat: 'daily',
        enabled: true,
        notes: 'Review completed routine blocks and log final habits.',
        createdAt: nowIso,
      },
      {
        id: 'rm-2',
        title: 'Weekly progress review',
        dateTime: `${addDays(today, 2)}T10:00`,
        repeat: 'weekly',
        enabled: true,
        notes: 'Export weekly report and adjust habit targets.',
        createdAt: nowIso,
      },
    ],
  };
}

function loadWorkspace(): WorkspaceData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createStarterWorkspace();
    const parsed = JSON.parse(raw) as Partial<WorkspaceData>;
    const fallback = createStarterWorkspace();
    return {
      profile: parsed.profile ?? fallback.profile,
      habits: Array.isArray(parsed.habits) ? parsed.habits : fallback.habits,
      routine: Array.isArray(parsed.routine) ? parsed.routine : fallback.routine,
      todos: Array.isArray(parsed.todos) ? parsed.todos : fallback.todos,
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : fallback.reminders,
      theme: parsed.theme === 'dark' || parsed.theme === 'light' ? parsed.theme : fallback.theme,
      hasSeedData: typeof parsed.hasSeedData === 'boolean' ? parsed.hasSeedData : false,
    };
  } catch {
    return createStarterWorkspace();
  }
}

export function useLocalHabitsStore() {
  const [data, setData] = useState<WorkspaceData>(() => loadWorkspace());
  const [dueAlerts, setDueAlerts] = useState<ReminderItem[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors in restricted storage modes
    }
  }, [data]);

  useEffect(() => {
    const root = document.documentElement;
    if (data.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', data.theme === 'dark' ? '#090D16' : '#0D9488');
    }
  }, [data.theme]);

  // Live reminder checker (checks every 20s while app is open)
  useEffect(() => {
    const checkReminders = () => {
      const now = Date.now();
      const triggeredNow: ReminderItem[] = [];

      data.reminders.forEach((rem) => {
        if (!rem.enabled) return;
        const scheduledMs = new Date(rem.dateTime).getTime();
        if (Number.isNaN(scheduledMs)) return;

        // Trigger if scheduled time arrived within the last 15 minutes and hasn't triggered for this occurrence
        const diff = now - scheduledMs;
        if (diff >= 0 && diff <= 15 * 60 * 1000) {
          const lastMs = rem.lastTriggeredAt ? new Date(rem.lastTriggeredAt).getTime() : 0;
          if (!lastMs || lastMs < scheduledMs) {
            triggeredNow.push(rem);
          }
        }
      });

      if (triggeredNow.length > 0) {
        setDueAlerts((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const fresh = triggeredNow.filter((t) => !existingIds.has(t.id));
          return fresh.length > 0 ? [...prev, ...fresh] : prev;
        });

        setData((prev) => ({
          ...prev,
          reminders: prev.reminders.map((r) => {
            if (!triggeredNow.some((t) => t.id === r.id)) return r;
            const currentMs = new Date(r.dateTime).getTime();
            let nextDateTime = r.dateTime;
            let enabled = r.enabled;

            if (r.repeat === 'daily') {
              const next = new Date(currentMs + 24 * 60 * 60 * 1000);
              nextDateTime = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}T${String(next.getHours()).padStart(2, '0')}:${String(next.getMinutes()).padStart(2, '0')}`;
            } else if (r.repeat === 'weekly') {
              const next = new Date(currentMs + 7 * 24 * 60 * 60 * 1000);
              nextDateTime = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}T${String(next.getHours()).padStart(2, '0')}:${String(next.getMinutes()).padStart(2, '0')}`;
            } else {
              enabled = false;
            }

            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              try {
                new Notification(`Habits Reminder: ${r.title}`, {
                  body: r.notes || 'Scheduled reminder from Habits.',
                  icon: '/pwa-192x192.png',
                });
              } catch {
                // Ignore if notification constructor restricted
              }
            }

            return {
              ...r,
              dateTime: nextDateTime,
              enabled,
              lastTriggeredAt: new Date().toISOString(),
            };
          }),
        }));
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 20000);
    return () => window.clearInterval(timer);
  }, [data.reminders]);

  const dismissAlert = useCallback((id: string) => {
    setDueAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const snoozeAlert = useCallback((id: string, minutes = 15) => {
    const target = new Date(Date.now() + minutes * 60 * 1000);
    const nextStr = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(target.getDate()).padStart(2, '0')}T${String(target.getHours()).padStart(2, '0')}:${String(target.getMinutes()).padStart(2, '0')}`;
    setData((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === id ? { ...r, dateTime: nextStr, enabled: true } : r
      ),
    }));
    setDueAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const setTheme = useCallback((theme: ThemeMode) => {
    setData((prev) => ({ ...prev, theme }));
  }, []);

  const toggleTheme = useCallback(() => {
    setData((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  }, []);

  const updateProfile = useCallback((updates: Partial<UserProfile>) => {
    setData((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...updates },
    }));
  }, []);

  // Habits CRUD
  const addHabit = useCallback((input: { title: string; category: string; frequency: HabitFrequency }) => {
    const newHabit: Habit = {
      id: uid(),
      title: input.title.trim(),
      category: input.category.trim() || 'General',
      frequency: input.frequency,
      completedDates: [],
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, habits: [newHabit, ...prev.habits] }));
  }, []);

  const updateHabit = useCallback(
    (id: string, updates: Partial<Pick<Habit, 'title' | 'category' | 'frequency'>>) => {
      setData((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => (h.id === id ? { ...h, ...updates } : h)),
      }));
    },
    []
  );

  const deleteHabit = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== id),
    }));
  }, []);

  const toggleHabitOnDate = useCallback((id: string, dateKey: string) => {
    setData((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== id) return h;
        const exists = h.completedDates.includes(dateKey);
        return {
          ...h,
          completedDates: exists
            ? h.completedDates.filter((d) => d !== dateKey)
            : [...h.completedDates, dateKey],
        };
      }),
    }));
  }, []);

  // Routine CRUD
  const addRoutineBlock = useCallback(
    (input: { title: string; time: string; durationMinutes: number; period: RoutinePeriod; notes: string }) => {
      const block: RoutineBlock = {
        id: uid(),
        title: input.title.trim(),
        time: input.time,
        durationMinutes: Math.max(5, Number(input.durationMinutes) || 15),
        period: input.period,
        notes: input.notes.trim(),
        completedDates: [],
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        routine: [...prev.routine, block].sort((a, b) => a.time.localeCompare(b.time)),
      }));
    },
    []
  );

  const updateRoutineBlock = useCallback(
    (
      id: string,
      updates: Partial<Pick<RoutineBlock, 'title' | 'time' | 'durationMinutes' | 'period' | 'notes'>>
    ) => {
      setData((prev) => ({
        ...prev,
        routine: prev.routine
          .map((r) => (r.id === id ? { ...r, ...updates } : r))
          .sort((a, b) => a.time.localeCompare(b.time)),
      }));
    },
    []
  );

  const deleteRoutineBlock = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      routine: prev.routine.filter((r) => r.id !== id),
    }));
  }, []);

  const toggleRoutineOnDate = useCallback((id: string, dateKey: string) => {
    setData((prev) => ({
      ...prev,
      routine: prev.routine.map((r) => {
        if (r.id !== id) return r;
        const exists = r.completedDates.includes(dateKey);
        return {
          ...r,
          completedDates: exists
            ? r.completedDates.filter((d) => d !== dateKey)
            : [...r.completedDates, dateKey],
        };
      }),
    }));
  }, []);

  // Todos CRUD
  const addTodo = useCallback(
    (input: { title: string; priority: PriorityLevel; dueDate: string; category: string }) => {
      const item: TodoItem = {
        id: uid(),
        title: input.title.trim(),
        priority: input.priority,
        dueDate: input.dueDate || getTodayKey(),
        category: input.category.trim() || 'General',
        completed: false,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({ ...prev, todos: [item, ...prev.todos] }));
    },
    []
  );

  const updateTodo = useCallback(
    (id: string, updates: Partial<Pick<TodoItem, 'title' | 'priority' | 'dueDate' | 'category' | 'completed'>>) => {
      setData((prev) => ({
        ...prev,
        todos: prev.todos.map((t) => {
          if (t.id !== id) return t;
          const nextCompleted = updates.completed ?? t.completed;
          return {
            ...t,
            ...updates,
            completedAt:
              updates.completed !== undefined
                ? nextCompleted
                  ? new Date().toISOString()
                  : undefined
                : t.completedAt,
          };
        }),
      }));
    },
    []
  );

  const deleteTodo = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      todos: prev.todos.filter((t) => t.id !== id),
    }));
  }, []);

  // Reminders CRUD
  const addReminder = useCallback(
    (input: { title: string; dateTime: string; repeat: ReminderRepeat; notes: string }) => {
      const rem: ReminderItem = {
        id: uid(),
        title: input.title.trim(),
        dateTime: input.dateTime,
        repeat: input.repeat,
        enabled: true,
        notes: input.notes.trim(),
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({ ...prev, reminders: [rem, ...prev.reminders] }));
    },
    []
  );

  const updateReminder = useCallback(
    (
      id: string,
      updates: Partial<Pick<ReminderItem, 'title' | 'dateTime' | 'repeat' | 'enabled' | 'notes'>>
    ) => {
      setData((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) => (r.id === id ? { ...r, ...updates } : r)),
      }));
    },
    []
  );

  const deleteReminder = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== id),
    }));
  }, []);

  const clearWorkspaceItems = useCallback(() => {
    setData((prev) => ({
      ...prev,
      habits: [],
      routine: [],
      todos: [],
      reminders: [],
      hasSeedData: false,
    }));
  }, []);

  const resetStarterData = useCallback(() => {
    setData(createStarterWorkspace());
  }, []);

  return {
    data,
    dueAlerts,
    dismissAlert,
    snoozeAlert,
    setTheme,
    toggleTheme,
    updateProfile,
    addHabit,
    updateHabit,
    deleteHabit,
    toggleHabitOnDate,
    addRoutineBlock,
    updateRoutineBlock,
    deleteRoutineBlock,
    toggleRoutineOnDate,
    addTodo,
    updateTodo,
    deleteTodo,
    addReminder,
    updateReminder,
    deleteReminder,
    clearWorkspaceItems,
    resetStarterData,
  };
}
