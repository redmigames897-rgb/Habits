import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  Clock,
  Flame,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Habit,
  HabitFrequency,
  NavTab,
  RoutineBlock,
  TodoItem,
  UserProfile,
} from '../types/habits';
import {
  calculateHabitStreak,
  formatDisplayDate,
  formatShortDay,
  formatTime12h,
  getRecentDays,
  getTodayKey,
} from '../utils/dateUtils';

interface TodayViewProps {
  profile: UserProfile;
  habits: Habit[];
  routine: RoutineBlock[];
  todos: TodoItem[];
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onToggleHabit: (id: string, dateKey: string) => void;
  onAddHabit: (input: { title: string; category: string; frequency: HabitFrequency }) => void;
  onUpdateHabit: (id: string, updates: Partial<Pick<Habit, 'title' | 'category' | 'frequency'>>) => void;
  onDeleteHabit: (id: string) => void;
  onToggleRoutine: (id: string, dateKey: string) => void;
  onToggleTodo: (id: string, completed: boolean) => void;
  onNavigate: (tab: NavTab) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  profile,
  habits,
  routine,
  todos,
  selectedDate,
  onSelectDate,
  onToggleHabit,
  onAddHabit,
  onUpdateHabit,
  onDeleteHabit,
  onToggleRoutine,
  onToggleTodo,
  onNavigate,
}) => {
  const todayKey = getTodayKey();
  const recent7Days = useMemo(() => getRecentDays(todayKey, 7), [todayKey]);

  const [showHabitForm, setShowHabitForm] = useState(false);
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Health');
  const [frequency, setFrequency] = useState<HabitFrequency>('daily');

  const habitStats = useMemo(() => {
    const completedCount = habits.filter((h) => h.completedDates.includes(selectedDate)).length;
    const streaks = habits.map((h) => calculateHabitStreak(h.completedDates, selectedDate));
    const topStreak = streaks.reduce((max, s) => Math.max(max, s.current), 0);
    const rate = habits.length > 0 ? Math.round((completedCount / habits.length) * 100) : 0;
    return { completedCount, total: habits.length, topStreak, rate };
  }, [habits, selectedDate]);

  const routineDoneCount = useMemo(
    () => routine.filter((r) => r.completedDates.includes(selectedDate)).length,
    [routine, selectedDate]
  );

  const dueTodos = useMemo(
    () =>
      todos
        .filter((t) => !t.completed || t.dueDate === selectedDate)
        .sort((a, b) => {
          if (a.completed !== b.completed) return a.completed ? 1 : -1;
          const rank = { high: 0, medium: 1, low: 2 };
          return rank[a.priority] - rank[b.priority];
        })
        .slice(0, 4),
    [todos, selectedDate]
  );

  const openCreateForm = () => {
    setEditingHabitId(null);
    setTitle('');
    setCategory('Health');
    setFrequency('daily');
    setShowHabitForm(true);
  };

  const openEditForm = (habit: Habit) => {
    setEditingHabitId(habit.id);
    setTitle(habit.title);
    setCategory(habit.category);
    setFrequency(habit.frequency);
    setShowHabitForm(true);
  };

  const handleSaveHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editingHabitId) {
      onUpdateHabit(editingHabitId, {
        title: title.trim(),
        category: category.trim() || 'General',
        frequency,
      });
    } else {
      onAddHabit({
        title: title.trim(),
        category: category.trim() || 'General',
        frequency,
      });
    }
    setShowHabitForm(false);
    setEditingHabitId(null);
    setTitle('');
  };

  const ringRadius = 28;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - habitStats.rate / 100);

  return (
    <div className="space-y-6">
      {/* Greeting & Date Scroller */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {selectedDate === todayKey ? 'Today' : formatDisplayDate(selectedDate)} · {profile.profileName}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            Build Better Everyday Habits
          </h1>
          {profile.focusGoal && (
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              {profile.focusGoal}
            </p>
          )}
        </div>

        {/* 7-day interactive date scroller */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
          role="group"
          aria-label="Select date from past 7 days"
        >
          {recent7Days.map((dateKey) => {
            const { dow, day } = formatShortDay(dateKey);
            const active = dateKey === selectedDate;
            const isToday = dateKey === todayKey;
            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => onSelectDate(dateKey)}
                className={`flex flex-col items-center justify-center min-w-[44px] min-h-[52px] rounded-xl px-2.5 py-1.5 text-xs transition-colors shrink-0 ${
                  active
                    ? 'bg-teal-600 text-white font-semibold'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className={active ? 'text-teal-100' : 'text-slate-400 dark:text-slate-500'}>
                  {dow}
                </span>
                <span className="mt-0.5 font-mono tabular-nums text-sm">
                  {day}
                </span>
                {isToday && !active && (
                  <span className="mt-0.5 h-1 w-1 rounded-full bg-teal-600 dark:bg-teal-400" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Top KPI Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center gap-3.5">
          <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
            <svg className="h-16 w-16 -rotate-90" viewBox="0 0 68 68" aria-hidden="true">
              <circle
                cx="34"
                cy="34"
                r={ringRadius}
                fill="none"
                strokeWidth="6"
                className="stroke-slate-100 dark:stroke-slate-800"
              />
              <circle
                cx="34"
                cy="34"
                r={ringRadius}
                fill="none"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="stroke-teal-600 dark:stroke-teal-400 transition-all duration-300"
              />
            </svg>
            <span className="absolute font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100">
              {habitStats.rate}%
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400">Daily Habits</p>
            <p className="mt-0.5 font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-slate-100">
              {habitStats.completedCount}/{habitStats.total}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-center">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            <span>Active Best Streak</span>
          </div>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
            {habitStats.topStreak} <span className="text-sm font-normal text-slate-500 dark:text-slate-400">days</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-center">
          <p className="text-xs text-slate-500 dark:text-slate-400">Routine Blocks</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
            {routineDoneCount}/{routine.length}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-center">
          <p className="text-xs text-slate-500 dark:text-slate-400">Open To-Dos</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
            {todos.filter((t) => !t.completed).length}
          </p>
        </div>
      </section>

      {/* Main 2-Column Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Primary Column: Habit Tracker */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Habit Tracker
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tap a habit to log completion for {selectedDate === todayKey ? 'today' : formatDisplayDate(selectedDate)}
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Habit</span>
            </button>
          </div>

          {showHabitForm && (
            <form
              onSubmit={handleSaveHabit}
              className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {editingHabitId ? 'Edit Habit' : 'New Everyday Habit'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowHabitForm(false)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Cancel habit form"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Habit name (e.g. Meditate 10m)"
                  className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[44px]"
                />
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Category"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[44px]"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                  {(['daily', 'weekdays', 'weekends'] as HabitFrequency[]).map((freq) => (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => setFrequency(freq)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize transition-colors whitespace-nowrap ${
                        frequency === freq
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {freq}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 dark:bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-teal-700 transition-colors min-h-[44px] whitespace-nowrap"
                >
                  {editingHabitId ? 'Save Changes' : 'Create Habit'}
                </button>
              </div>
            </form>
          )}

          {habits.length === 0 ? (
            <div className="mt-6 py-10 text-center border-t border-slate-100 dark:border-slate-800">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No habits tracked yet. Add your first daily habit to begin building streaks.
              </p>
              <button
                type="button"
                onClick={openCreateForm}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-700 min-h-[44px]"
              >
                <Plus className="h-4 w-4" />
                <span>Create First Habit</span>
              </button>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {habits.map((habit) => {
                const { current, longest, completedOnRef } = calculateHabitStreak(
                  habit.completedDates,
                  selectedDate
                );
                return (
                  <li key={habit.id} className="py-3.5 first:pt-2 last:pb-1">
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleHabit(habit.id, selectedDate)}
                        className="flex flex-1 items-center gap-3.5 text-left min-h-[44px] group"
                        aria-pressed={completedOnRef}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                            completedOnRef
                              ? 'border-teal-600 bg-teal-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 group-hover:border-teal-500'
                          }`}
                        >
                          {completedOnRef && <Check className="h-4 w-4 stroke-[2.5]" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-medium truncate ${
                              completedOnRef
                                ? 'text-slate-500 dark:text-slate-400 line-through'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {habit.title}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <span>{habit.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{habit.frequency}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums text-amber-600 dark:text-amber-400 font-medium">
                              <Flame className="h-3 w-3" />
                              {current}d streak
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">Best {longest}d</span>
                          </div>
                        </div>
                      </button>

                      {/* Last 7 days mini activity squares (data visualization) */}
                      <div className="hidden sm:flex items-center gap-1" aria-label="7-day completion history">
                        {recent7Days.map((d) => {
                          const done = habit.completedDates.includes(d);
                          return (
                            <span
                              key={d}
                              title={`${formatDisplayDate(d)}: ${done ? 'Completed' : 'Missed'}`}
                              className={`h-2.5 w-2.5 rounded-xs ${
                                done
                                  ? 'bg-teal-600 dark:bg-teal-400'
                                  : 'bg-slate-200 dark:bg-slate-800'
                              }`}
                            />
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditForm(habit)}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          aria-label={`Edit ${habit.title}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteHabit(habit.id)}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          aria-label={`Delete ${habit.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right Column: Today's Routine & Priority To-Dos */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Daily Routine
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {routineDoneCount} of {routine.length} completed
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('routine')}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline whitespace-nowrap min-h-[40px] px-2"
              >
                <span>Open Planner</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {routine.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                No routine blocks scheduled yet.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {routine.slice(0, 5).map((block) => {
                  const done = block.completedDates.includes(selectedDate);
                  return (
                    <li key={block.id} className="py-2.5 first:pt-1 last:pb-1">
                      <button
                        type="button"
                        onClick={() => onToggleRoutine(block.id, selectedDate)}
                        className="flex w-full items-center gap-3 text-left min-h-[44px]"
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            done
                              ? 'border-teal-600 bg-teal-600 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {done && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-medium truncate ${
                              done
                                ? 'text-slate-500 dark:text-slate-400 line-through'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {block.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 font-mono tabular-nums">
                            <Clock className="h-3 w-3" />
                            <span>{formatTime12h(block.time)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{block.durationMinutes}m</span>
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Priority To-Dos
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Focus tasks & upcoming deadlines
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline whitespace-nowrap min-h-[40px] px-2"
              >
                <span>All Tasks</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {dueTodos.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                All caught up on tasks.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {dueTodos.map((todo) => (
                  <li key={todo.id} className="py-2.5 first:pt-1 last:pb-1">
                    <button
                      type="button"
                      onClick={() => onToggleTodo(todo.id, !todo.completed)}
                      className="flex w-full items-center gap-3 text-left min-h-[44px]"
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          todo.completed
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {todo.completed && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-medium truncate ${
                            todo.completed
                              ? 'text-slate-500 dark:text-slate-400 line-through'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {todo.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          <span
                            className={
                              todo.priority === 'high'
                                ? 'text-rose-600 dark:text-rose-400 font-medium'
                                : todo.priority === 'medium'
                                ? 'text-amber-600 dark:text-amber-400 font-medium'
                                : ''
                            }
                          >
                            {todo.priority.charAt(0).toUpperCase() + todo.priority.slice(1)} priority
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">{formatDisplayDate(todo.dueDate)}</span>
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
