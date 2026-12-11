import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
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
import { useLocalHabitsStore } from './useLocalHabitsStore';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

export interface ServerUserSession {
  id: string;
  profileName: string;
  createdAt: string;
}

export function useCloudHabitsStore() {
  const local = useLocalHabitsStore();

  // Server password-only profile session (token held strictly in React memory)
  const [serverToken, setServerToken] = useState<string | null>(null);
  const [serverUser, setServerUser] = useState<ServerUserSession | null>(null);
  const [serverWorkspace, setServerWorkspace] = useState<WorkspaceData | null>(null);
  const [serverSyncing, setServerSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Firebase Auth & Firestore real-time state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [cloudProfile, setCloudProfile] = useState<UserProfile | null>(null);
  const [cloudTheme, setCloudTheme] = useState<ThemeMode | null>(null);
  const [cloudHabits, setCloudHabits] = useState<Habit[]>([]);
  const [cloudRoutine, setCloudRoutine] = useState<RoutineBlock[]>([]);
  const [cloudTodos, setCloudTodos] = useState<TodoItem[]>([]);
  const [cloudReminders, setCloudReminders] = useState<ReminderItem[]>([]);
  const [firestoreLoaded, setFirestoreLoaded] = useState(false);

  const isFirestoreActive = Boolean(authReady && firebaseUser && firestoreLoaded);
  const isServerActive = Boolean(serverToken && serverUser && serverWorkspace);

  // Active workspace source priority: Firebase Cloud Firestore > Server Profile > Local Storage
  const activeData: WorkspaceData = isFirestoreActive
    ? {
        profile: cloudProfile ?? local.data.profile,
        habits: cloudHabits,
        routine: cloudRoutine,
        todos: cloudTodos,
        reminders: cloudReminders,
        theme: cloudTheme ?? local.data.theme,
        hasSeedData: false,
      }
    : isServerActive
    ? serverWorkspace!
    : local.data;

  // Keep HTML .dark class synced with whichever store is active
  useEffect(() => {
    const root = document.documentElement;
    if (activeData.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', activeData.theme === 'dark' ? '#090D16' : '#0D9488');
    }
  }, [activeData.theme]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setFirestoreLoaded(false);
        setCloudProfile(null);
        setCloudHabits([]);
        setCloudRoutine([]);
        setCloudTodos([]);
        setCloudReminders([]);
      }
    });
    return () => unsub();
  }, []);

  // Bootstrap & subscribe to Firestore when Firebase user is authenticated
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const uid = firebaseUser.uid;
    let cancelled = false;
    const unsubscribers: Array<() => void> = [];

    async function initAndSubscribe() {
      const userDocRef = doc(db, 'users', uid);
      try {
        const snap = await getDoc(userDocRef);
        if (!snap.exists()) {
          const seed = isServerActive ? serverWorkspace! : local.data;
          await setDoc(userDocRef, {
            uid,
            profileName: (firebaseUser!.displayName || seed.profile.profileName || 'Habits User').slice(0, 80),
            focusGoal: (seed.profile.focusGoal || '').slice(0, 240),
            dailyTarget: Math.max(1, Math.min(20, seed.profile.dailyTarget || 4)),
            avatarColor: /^#[0-9a-fA-F]{6}$/.test(seed.profile.avatarColor)
              ? seed.profile.avatarColor
              : '#0D9488',
            theme: seed.theme,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          // Migrate local/server items on first cloud initialization
          const batch = writeBatch(db);
          seed.habits.slice(0, 50).forEach((h) => {
            const id = sanitizeId(h.id);
            batch.set(doc(db, 'users', uid, 'habits', id), {
              ownerId: uid,
              title: h.title.slice(0, 140) || 'Habit',
              category: (h.category || 'General').slice(0, 60),
              frequency: h.frequency,
              completedDates: h.completedDates.slice(0, 3660),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          });
          seed.routine.slice(0, 50).forEach((r) => {
            const id = sanitizeId(r.id);
            batch.set(doc(db, 'users', uid, 'routine', id), {
              ownerId: uid,
              title: r.title.slice(0, 140) || 'Routine',
              time: /^[0-2][0-9]:[0-5][0-9]$/.test(r.time) ? r.time : '08:00',
              durationMinutes: Math.max(5, Math.min(360, r.durationMinutes || 15)),
              period: r.period,
              notes: (r.notes || '').slice(0, 300),
              completedDates: r.completedDates.slice(0, 3660),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          });
          seed.todos.slice(0, 50).forEach((t) => {
            const id = sanitizeId(t.id);
            const payload: Record<string, unknown> = {
              ownerId: uid,
              title: t.title.slice(0, 160) || 'Task',
              priority: t.priority,
              dueDate: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(t.dueDate) ? t.dueDate : new Date().toISOString().slice(0, 10),
              category: (t.category || 'General').slice(0, 60),
              completed: Boolean(t.completed),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            if (t.completedAt) payload.completedAt = t.completedAt.slice(0, 64);
            batch.set(doc(db, 'users', uid, 'todos', id), payload);
          });
          seed.reminders.slice(0, 50).forEach((rem) => {
            const id = sanitizeId(rem.id);
            const payload: Record<string, unknown> = {
              ownerId: uid,
              title: rem.title.slice(0, 140) || 'Reminder',
              dateTime: /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-2][0-9]:[0-5][0-9]$/.test(rem.dateTime)
                ? rem.dateTime
                : `${new Date().toISOString().slice(0, 10)}T09:00`,
              repeat: rem.repeat,
              enabled: Boolean(rem.enabled),
              notes: (rem.notes || '').slice(0, 300),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            if (rem.lastTriggeredAt) payload.lastTriggeredAt = rem.lastTriggeredAt.slice(0, 64);
            batch.set(doc(db, 'users', uid, 'reminders', id), payload);
          });
          await batch.commit();
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      }

      if (cancelled) return;

      unsubscribers.push(
        onSnapshot(
          userDocRef,
          (docSnap) => {
            if (docSnap.exists()) {
              const d = docSnap.data();
              setCloudProfile({
                id: uid,
                profileName: String(d.profileName || 'Habits User'),
                focusGoal: String(d.focusGoal || ''),
                dailyTarget: Number(d.dailyTarget || 4),
                avatarColor: String(d.avatarColor || '#0D9488'),
                createdAt: new Date().toISOString(),
              });
              if (d.theme === 'dark' || d.theme === 'light') {
                setCloudTheme(d.theme);
              }
            }
            setFirestoreLoaded(true);
          },
          (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
        )
      );

      unsubscribers.push(
        onSnapshot(
          collection(db, 'users', uid, 'habits'),
          (snap) => {
            setCloudHabits(
              snap.docs.map((docItem) => {
                const d = docItem.data();
                return {
                  id: docItem.id,
                  title: String(d.title || ''),
                  category: String(d.category || 'General'),
                  frequency: (d.frequency as HabitFrequency) || 'daily',
                  completedDates: Array.isArray(d.completedDates) ? d.completedDates : [],
                  createdAt: new Date().toISOString(),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/habits`)
        )
      );

      unsubscribers.push(
        onSnapshot(
          collection(db, 'users', uid, 'routine'),
          (snap) => {
            setCloudRoutine(
              snap.docs
                .map((docItem) => {
                  const d = docItem.data();
                  return {
                    id: docItem.id,
                    title: String(d.title || ''),
                    time: String(d.time || '08:00'),
                    durationMinutes: Number(d.durationMinutes || 15),
                    period: (d.period as RoutinePeriod) || 'morning',
                    notes: String(d.notes || ''),
                    completedDates: Array.isArray(d.completedDates) ? d.completedDates : [],
                    createdAt: new Date().toISOString(),
                  };
                })
                .sort((a, b) => a.time.localeCompare(b.time))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/routine`)
        )
      );

      unsubscribers.push(
        onSnapshot(
          collection(db, 'users', uid, 'todos'),
          (snap) => {
            setCloudTodos(
              snap.docs.map((docItem) => {
                const d = docItem.data();
                return {
                  id: docItem.id,
                  title: String(d.title || ''),
                  priority: (d.priority as PriorityLevel) || 'medium',
                  dueDate: String(d.dueDate || ''),
                  category: String(d.category || 'General'),
                  completed: Boolean(d.completed),
                  completedAt: d.completedAt ? String(d.completedAt) : undefined,
                  createdAt: new Date().toISOString(),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/todos`)
        )
      );

      unsubscribers.push(
        onSnapshot(
          collection(db, 'users', uid, 'reminders'),
          (snap) => {
            setCloudReminders(
              snap.docs.map((docItem) => {
                const d = docItem.data();
                return {
                  id: docItem.id,
                  title: String(d.title || ''),
                  dateTime: String(d.dateTime || ''),
                  repeat: (d.repeat as ReminderRepeat) || 'none',
                  enabled: Boolean(d.enabled),
                  notes: String(d.notes || ''),
                  lastTriggeredAt: d.lastTriggeredAt ? String(d.lastTriggeredAt) : undefined,
                  createdAt: new Date().toISOString(),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/reminders`)
        )
      );
    }

    void initAndSubscribe();

    return () => {
      cancelled = true;
      unsubscribers.forEach((u) => u());
    };
  }, [authReady, firebaseUser]);

  // Debounced server sync when logged into a Server Password Profile
  const syncTimerRef = useRef<number | null>(null);
  const skipNextSyncRef = useRef(false);

  useEffect(() => {
    if (!serverToken || !serverWorkspace) return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }

    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }

    syncTimerRef.current = window.setTimeout(async () => {
      try {
        setServerSyncing(true);
        const res = await fetch('/api/workspace', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${serverToken}`,
          },
          body: JSON.stringify(serverWorkspace),
        });
        if (res.ok) {
          const json = (await res.json()) as { syncedAt?: string };
          if (json.syncedAt) setLastSyncedAt(json.syncedAt);
        }
      } catch {
        // Offline or transient network error; local state remains intact
      } finally {
        setServerSyncing(false);
      }
    }, 350);

    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, [serverToken, serverWorkspace]);

  // --- Server Auth Actions ---
  const signupServerProfile = useCallback(
    async (profileName: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileName, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        return { ok: false, error: json.error || 'Signup failed.' };
      }
      skipNextSyncRef.current = true;
      setServerToken(json.token);
      setServerUser(json.user);
      setServerWorkspace({ ...json.workspace, hasSeedData: false });
      setLastSyncedAt(new Date().toISOString());
      return { ok: true };
    },
    []
  );

  const loginWithPasswordOnly = useCallback(
    async (password: string): Promise<{ ok: boolean; error?: string }> => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const json = await res.json();
      if (!res.ok) {
        return { ok: false, error: json.error || 'Invalid password.' };
      }
      skipNextSyncRef.current = true;
      setServerToken(json.token);
      setServerUser(json.user);
      if (json.workspace) {
        setServerWorkspace({ ...json.workspace, hasSeedData: false });
      }
      setLastSyncedAt(new Date().toISOString());
      return { ok: true };
    },
    []
  );

  const logoutServerProfile = useCallback(() => {
    setServerToken(null);
    setServerUser(null);
    setServerWorkspace(null);
    setLastSyncedAt(null);
  }, []);

  const changeServerPassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<{ ok: boolean; error?: string }> => {
      if (!serverToken) return { ok: false, error: 'Not signed in.' };
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${serverToken}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Password update failed.' };
      return { ok: true };
    },
    [serverToken]
  );

  // --- Firebase Google Sign-In / Sign-Out ---
  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signOutFirebase = useCallback(async () => {
    await signOut(auth);
  }, []);

  // --- Unified Mutations (Firestore > Server Profile > Local) ---
  const setTheme = useCallback(
    async (theme: ThemeMode) => {
      if (isFirestoreActive && firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            theme,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        }
      } else if (isServerActive) {
        setServerWorkspace((prev) => (prev ? { ...prev, theme } : prev));
      } else {
        local.setTheme(theme);
      }
    },
    [isFirestoreActive, firebaseUser, isServerActive, local]
  );

  const toggleTheme = useCallback(() => {
    void setTheme(activeData.theme === 'dark' ? 'light' : 'dark');
  }, [activeData.theme, setTheme]);

  const updateProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      if (isFirestoreActive && firebaseUser) {
        const next: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (updates.profileName !== undefined) next.profileName = updates.profileName.slice(0, 80);
        if (updates.focusGoal !== undefined) next.focusGoal = updates.focusGoal.slice(0, 240);
        if (updates.dailyTarget !== undefined) {
          next.dailyTarget = Math.max(1, Math.min(20, Math.round(updates.dailyTarget)));
        }
        if (updates.avatarColor !== undefined) next.avatarColor = updates.avatarColor;
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), next);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        }
      } else if (isServerActive) {
        setServerWorkspace((prev) =>
          prev ? { ...prev, profile: { ...prev.profile, ...updates } } : prev
        );
      } else {
        local.updateProfile(updates);
      }
    },
    [isFirestoreActive, firebaseUser, isServerActive, local]
  );

  // Habits CRUD
  const addHabit = useCallback(
    async (input: { title: string; category: string; frequency: HabitFrequency }) => {
      if (isFirestoreActive && firebaseUser) {
        const id = sanitizeId(`hab_${crypto.randomUUID()}`);
        try {
          await setDoc(doc(db, 'users', firebaseUser.uid, 'habits', id), {
            ownerId: firebaseUser.uid,
            title: input.title.trim().slice(0, 140),
            category: (input.category.trim() || 'General').slice(0, 60),
            frequency: input.frequency,
            completedDates: [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${firebaseUser.uid}/habits/${id}`);
        }
      } else if (isServerActive) {
        const h: Habit = {
          id: sanitizeId(`hab_${crypto.randomUUID()}`),
          title: input.title.trim(),
          category: input.category.trim() || 'General',
          frequency: input.frequency,
          completedDates: [],
          createdAt: new Date().toISOString(),
        };
        setServerWorkspace((prev) => (prev ? { ...prev, habits: [h, ...prev.habits] } : prev));
      } else {
        local.addHabit(input);
      }
    },
    [isFirestoreActive, firebaseUser, isServerActive, local]
  );

  const updateHabit = useCallback(
    async (id: string, updates: Partial<Pick<Habit, 'title' | 'category' | 'frequency'>>) => {
      if (isFirestoreActive && firebaseUser) {
        const next: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (updates.title !== undefined) next.title = updates.title.trim().slice(0, 140);
        if (updates.category !== undefined) next.category = (updates.category.trim() || 'General').slice(0, 60);
        if (updates.frequency !== undefined) next.frequency = updates.frequency;
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid, 'habits', id), next);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}/habits/${id}`);
        }
      } else if (isServerActive) {
        setServerWorkspace((prev) =>
          prev
            ? {
                ...prev,
                habits: prev.habits.map((h) => (h.id === id ? { ...h, ...updates } : h)),
              }
            : prev
        );
      } else {
        local.updateHabit(id, updates);
      }
    },
    [isFirestoreActive, firebaseUser, isServerActive, local]
  );

  const deleteHabit = useCallback(
    async (id: string) => {
      if (isFirestoreActive && firebaseUser) {
        try {
          await deleteDoc(doc(db, 'users', firebaseUser.uid, 'habits', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${firebaseUser.uid}/habits/${id}`);
        }
      } else if (isServerActive) {
        setServerWorkspace((prev) =>
          prev ? { ...prev, habits: prev.habits.filter((h) => h.id !== id) } : prev
        );
      } else {
        local.deleteHabit(id);
      }
    },
    [isFirestoreActive, firebaseUser, isServerActive, local]
  );

  const toggleHabitOnDate = useCallback(
    async (id: string, dateKey: string) => {
      if (isFirestoreActive && firebaseUser) {
        const existing = cloudHabits.find((h) => h.id === id);
        if (!existing) return;
        const has = existing.completedDates.includes(dateKey);
        const nextDates = has
          ? existing.completedDates.filter((d) => d !== dateKey)
          : [...existing.completedDates, dateKey].slice(0, 3660);
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid, 'habits', id), {
            completedDates: nextDates,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}/habits/${id}`);
        }
      } else if (isServerActive) {
        setServerWorkspace((prev) =>
          prev
            ? {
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
              }
            : prev
        );
      } else {
        local.toggleHabitOnDate(id, dateKey);
      }
    },
    [isFirestoreActive, firebaseUser, cloudHabits, isServerActive, local]
  );

  // Routine CRUD
  const addRoutineBlock = useCallback(
    async (input: {
      title: string;
      time: string;
      durationMinutes: number;
      period: RoutinePeriod;
      notes: string;
    }) => {
      if (isFirestoreActive && firebaseUser) {
        const id = sanitizeId(`rt_${crypto.randomUUID()}`);
        try {
          await setDoc(doc(db, 'users', firebaseUser.uid, 'routine', id), {
            ownerId: firebaseUser.uid,
            title: input.title.trim().slice(0, 140),
            time: input.time,
            durationMinutes: Math.max(5, Math.min(360, Number(input.durationMinutes) || 15)),
            period: input.period,
            notes: input.notes.trim().slice(0, 300),
            completedDates: [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${firebaseUser.uid}/routine/${id}`);
        }
      } else if (isServerActive) {
        const block: RoutineBlock = {
          id: sanitizeId(`rt_${crypto.randomUUID()}`),
          title: input.title.trim(),
          time: input.time,
          durationMinutes: Math.max(5, Number(input.durationMinutes) || 15),
          period: input.period,
          notes: input.notes.trim(),
          completedDates: [],
          createdAt: new Date().toISOString(),
        };
        setServerWorkspace((prev) =>
          prev
            ? { ...prev, routine: [...prev.routine, block].sort((a, b) => a.time.localeCompare(b.time)) }
            : prev
        );
      } else {
        local.addRoutineBlock(input);
      }
    },
    [isFirestoreActive, firebaseUser, isServerActive, local]
  );

  const updateRoutineBlock = useCallback(
    async (
      id: string,
      updates: Partial<Pick<RoutineBlock, 'title' | 'time' | 'durationMinutes' | 'period' | 'notes'>>
    ) => {
      if (isFirestoreActive && firebaseUser) {
        const next: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (updates.title !== undefined) next.title = updates.title.trim().slice(0, 140);
        if (updates.time !== undefined) next.time = updates.time;
        if (updates.durationMinutes !== undefined) {
          next.durationMinutes = Math.max(5, Math.min(360, Number(updates.durationMinutes) || 15));
        }
        if (updates.period !== undefined) next.period = updates.period;
        if (updates.notes !== undefined) next.notes = updates.notes.trim().slice(0, 300);
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid, 'routine', id), next);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}/routine/${id}`);
        }
      } else if (isServerActive) {
        setServerWorkspace((prev) =>
          prev
            ? {
                ...prev,
                routine: prev.routine
                  .map((r) => (r.id === id ? { ...r, ...updates } : r))
                  .sort((a, b) => a.time.localeCompare(b.time)),
              }
            : prev
        );
      } else {
        local.updateRoutineBlock(id, updates);
      }
    },
    [isFirestoreActive, firebaseUser, isServerActive, local]
  );

  const deleteRoutineBlock = useCallback(
    async (id: string) => {
      if (isFirestoreActive && firebaseUser) {
        try {
          await deleteDoc(doc(db, 'users', firebaseUser.uid, 'routine', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${firebaseUser.uid}/routine/${id}`);
        }
      } else if (isServerActive) {
        setServerWorkspace((prev) =>
          prev ? { ...prev, routine: prev.routine.filter((r) => r.id !== id) } : prev
        );
      } else {
        local.deleteRoutineBlock(id);
      }
    },
    [isFirestoreActive, firebaseUser, isServerActive, local]
  );

  const toggleRoutineOnDate = useCallback(
    async (id: string, dateKey: string) => {
      if (isFirestoreActive && firebaseUser) {
        const existing = cloudRoutine.find((r) => r.id === id);
        if (!existing) return;
        const has = existing.completedDates.includes(dateKey);
        const nextDates = has
          ? existing.completedDates.filter((d) => d !== dateKey)
          : [...existing.completedDates, dateKey].slice(0, 3660);
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid, 'routine', id), {
            completedDates: nextDates,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}/routine/${id}`);
        }
      } else if (isServerActive) {
        setServerWorkspace((prev) =>
          prev
            ? {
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
              }
            : prev
        );
      } else {
        local.toggleRoutineOnDate(id, dateKey);
      }
    },
    [isFirestoreActive, firebaseUser, cloudRoutine, isServerActive, local]
  );

  // Todos CRUD
  const addTodo = useCallback(
    async (input: { title: string; priority: PriorityLevel; dueDate: string; category: string }) => {
      if (isFirestoreActive && firebaseUser) {
        const id = sanitizeId(`td_${crypto.randomUUID()}`);
        try {
          await setDoc(doc(db, 'users', firebaseUser.uid, 'todos', id), {
            ownerId: firebaseUser.uid,
            title: input.title.trim().slice(0, 160),
            priority: input.priority,
            dueDate: input.dueDate,
            category: (input.category.trim() || 'General').slice(0, 60),
            completed: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${firebaseUser.uid}/todos/${id}`);
        }
      } else if (isServerActive) {
        const item: TodoItem = {
          id: sanitizeId(`td_${crypto.randomUUID()}`),
          title: input.title.trim(),
          priority: input.priority,
          dueDate: input.dueDate,
          category: input.category.trim() || 'General',
          completed: false,
          createdAt: new Date().toISOString(),
        };
        setServerWorkspace((prev) => (prev ? { ...prev, todos: [item, ...prev.todos] } : prev));
      } else {
        local.addTodo(input);
      }
    },
    [isFirestoreActive, firebaseUser, isServerActive, local]
  );

  const updateTodo = useCallback(
    async (
      id: string,
      updates: Partial<Pick<TodoItem, 'title' | 'priority' | 'dueDate' | 'category' | 'completed'>>
    ) => {
      if (isFirestoreActive && firebaseUser) {
        const next: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (updates.title !== undefined) next.title = updates.title.trim().slice(0, 160);
        if (updates.priority !== undefined) next.priority = updates.priority;
        if (updates.dueDate !== undefined) next.dueDate = updates.dueDate;
        if (updates.category !== undefined) next.category = (updates.category.trim() || 'General').slice(0, 60);
        if (updates.completed !== undefined) {
          next.completed = updates.completed;
          if (updates.completed) {
            next.completedAt = new Date().toISOString().slice(0, 64);
          }
        }
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid, 'todos', id), next);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}/todos/${id}`);
        }
      } else if (isServerActive) {
        setServerWorkspace((prev) =>
          prev
            ? {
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
              }
            : prev
        );
      } else {
        local.updateTodo(id, updates);
      }
    },
    [isFirestoreActive, firebaseUser, isServerActive, local]
  );

  const deleteTodo = useCallback(
    async (id: string) => {
      if (isFirestoreActive && firebaseUser) {
        try {
          await deleteDoc(doc(db, 'users', firebaseUser.uid, 'todos', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${firebaseUser.uid}/todos/${id}`);
        }
      } else if (isServerActive) {
        setServerWorkspace((prev) =>
          prev ? { ...prev, todos: prev.todos.filter((t) => t.id !== id) } : prev
        );
      } else {
        local.deleteTodo(id);
      }
    },
    [isFirestoreActive, firebaseUser, isServerActive, local]
  );

  // Reminders CRUD
  const addReminder = useCallback(
    async (input: { title: string; dateTime: string; repeat: ReminderRepeat; notes: string }) => {
      if (isFirestoreActive && firebaseUser) {
        const id = sanitizeId(`rm_${crypto.randomUUID()}`);
        try {
          await setDoc(doc(db, 'users', firebaseUser.uid, 'reminders', id), {
            ownerId: firebaseUser.uid,
            title: input.title.trim().slice(0, 140),
            dateTime: input.dateTime,
            repeat: input.repeat,
            enabled: true,
            notes: input.notes.trim().slice(0, 300),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${firebaseUser.uid}/reminders/${id}`);
        }
      } else if (isServerActive) {
        const rem: ReminderItem = {
          id: sanitizeId(`rm_${crypto.randomUUID()}`),
          title: input.title.trim(),
          dateTime: input.dateTime,
          repeat: input.repeat,
          enabled: true,
          notes: input.notes.trim(),
          createdAt: new Date().toISOString(),
        };
        setServerWorkspace((prev) =>
          prev ? { ...prev, reminders: [rem, ...prev.reminders] } : prev
        );
      } else {
        local.addReminder(input);
      }
    },
    [isFirestoreActive, firebaseUser, isServerActive, local]
  );

  const updateReminder = useCallback(
    async (
      id: string,
      updates: Partial<Pick<ReminderItem, 'title' | 'dateTime' | 'repeat' | 'enabled' | 'notes'>>
    ) => {
      if (isFirestoreActive && firebaseUser) {
        const next: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (updates.title !== undefined) next.title = updates.title.trim().slice(0, 140);
        if (updates.dateTime !== undefined) next.dateTime = updates.dateTime;
        if (updates.repeat !== undefined) next.repeat = updates.repeat;
        if (updates.enabled !== undefined) next.enabled = updates.enabled;
        if (updates.notes !== undefined) next.notes = updates.notes.trim().slice(0, 300);
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid, 'reminders', id), next);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}/reminders/${id}`);
        }
      } else if (isServerActive) {
        setServerWorkspace((prev) =>
          prev
            ? {
                ...prev,
                reminders: prev.reminders.map((r) => (r.id === id ? { ...r, ...updates } : r)),
              }
            : prev
        );
      } else {
        local.updateReminder(id, updates);
      }
    },
    [isFirestoreActive, firebaseUser, isServerActive, local]
  );

  const deleteReminder = useCallback(
    async (id: string) => {
      if (isFirestoreActive && firebaseUser) {
        try {
          await deleteDoc(doc(db, 'users', firebaseUser.uid, 'reminders', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${firebaseUser.uid}/reminders/${id}`);
        }
      } else if (isServerActive) {
        setServerWorkspace((prev) =>
          prev ? { ...prev, reminders: prev.reminders.filter((r) => r.id !== id) } : prev
        );
      } else {
        local.deleteReminder(id);
      }
    },
    [isFirestoreActive, firebaseUser, isServerActive, local]
  );

  return {
    data: activeData,
    dueAlerts: local.dueAlerts,
    dismissAlert: local.dismissAlert,
    snoozeAlert: local.snoozeAlert,
    syncMode: (isFirestoreActive ? 'firestore' : isServerActive ? 'server' : 'local') as
      | 'firestore'
      | 'server'
      | 'local',
    serverUser,
    serverSyncing,
    lastSyncedAt,
    firebaseUser,
    authReady,
    signupServerProfile,
    loginWithPasswordOnly,
    logoutServerProfile,
    changeServerPassword,
    signInWithGoogle,
    signOutFirebase,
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
    clearWorkspaceItems: local.clearWorkspaceItems,
    resetStarterData: local.resetStarterData,
  };
}
