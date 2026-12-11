export type ThemeMode = 'light' | 'dark';

export type HabitFrequency = 'daily' | 'weekdays' | 'weekends';

export type PriorityLevel = 'high' | 'medium' | 'low';

export type RoutinePeriod = 'morning' | 'afternoon' | 'evening';

export type ReminderRepeat = 'none' | 'daily' | 'weekly';

export type NavTab =
  | 'today'
  | 'tasks'
  | 'routine'
  | 'calendar'
  | 'reports'
  | 'profile'
  | 'admin';

export interface UserProfile {
  id: string;
  profileName: string;
  focusGoal: string;
  dailyTarget: number;
  avatarColor: string;
  createdAt: string;
}

export interface Habit {
  id: string;
  title: string;
  category: string;
  frequency: HabitFrequency;
  completedDates: string[]; // YYYY-MM-DD
  createdAt: string;
}

export interface RoutineBlock {
  id: string;
  title: string;
  time: string; // HH:mm
  durationMinutes: number;
  period: RoutinePeriod;
  notes: string;
  completedDates: string[]; // YYYY-MM-DD
  createdAt: string;
}

export interface TodoItem {
  id: string;
  title: string;
  priority: PriorityLevel;
  dueDate: string; // YYYY-MM-DD
  category: string;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export interface ReminderItem {
  id: string;
  title: string;
  dateTime: string; // YYYY-MM-DDTHH:mm
  repeat: ReminderRepeat;
  enabled: boolean;
  notes: string;
  lastTriggeredAt?: string;
  createdAt: string;
}

export interface WorkspaceData {
  profile: UserProfile;
  habits: Habit[];
  routine: RoutineBlock[];
  todos: TodoItem[];
  reminders: ReminderItem[];
  theme: ThemeMode;
  hasSeedData: boolean;
}
