import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Habit, ReminderItem, RoutineBlock, TodoItem } from '../types/habits';
import {
  formatDisplayDate,
  formatTime12h,
  getMonthCalendarDays,
  getTodayKey,
} from '../utils/dateUtils';

interface CalendarViewProps {
  habits: Habit[];
  routine: RoutineBlock[];
  todos: TodoItem[];
  reminders: ReminderItem[];
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onToggleHabit: (id: string, dateKey: string) => void;
  onToggleRoutine: (id: string, dateKey: string) => void;
  onToggleTodo: (id: string, completed: boolean) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  habits,
  routine,
  todos,
  reminders,
  selectedDate,
  onSelectDate,
  onToggleHabit,
  onToggleRoutine,
  onToggleTodo,
}) => {
  const todayKey = getTodayKey();
  const initialDate = new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const monthCells = useMemo(
    () => getMonthCalendarDays(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthLabel = useMemo(
    () =>
      new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      }),
    [viewYear, viewMonth]
  );

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    onSelectDate(todayKey);
  };

  const selectedTodos = useMemo(
    () => todos.filter((t) => t.dueDate === selectedDate),
    [todos, selectedDate]
  );

  const selectedReminders = useMemo(
    () => reminders.filter((r) => r.dateTime.startsWith(selectedDate)),
    [reminders, selectedDate]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Monthly Calendar
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Inspect daily consistency, scheduled routines, and due tasks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goPrevMonth}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[140px] text-center font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={goNextMonth}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={jumpToToday}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px]"
          >
            Today
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Calendar Grid */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6">
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-400 dark:text-slate-500 pb-2">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {monthCells.map((cell) => {
              const habitsDone = habits.filter((h) => h.completedDates.includes(cell.dateKey)).length;
              const pct = habits.length > 0 ? habitsDone / habits.length : 0;
              const hasTodos = todos.some((t) => t.dueDate === cell.dateKey && !t.completed);
              const isSelected = cell.dateKey === selectedDate;
              const isToday = cell.dateKey === todayKey;

              let heatClass = 'bg-slate-50 dark:bg-slate-950/60';
              if (pct > 0 && pct < 0.5) heatClass = 'bg-teal-50 dark:bg-teal-950/50';
              if (pct >= 0.5 && pct < 1) heatClass = 'bg-teal-100 dark:bg-teal-900/50';
              if (pct === 1 && habits.length > 0) heatClass = 'bg-teal-600/15 dark:bg-teal-500/25';

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => onSelectDate(cell.dateKey)}
                  className={`relative flex flex-col items-center justify-between min-h-[54px] sm:min-h-[64px] rounded-xl p-1.5 transition-colors border ${
                    isSelected
                      ? 'border-teal-600 dark:border-teal-400 ring-1 ring-teal-600 dark:ring-teal-400'
                      : 'border-transparent hover:border-slate-200 dark:hover:border-slate-700'
                  } ${heatClass} ${
                    cell.inCurrentMonth
                      ? 'text-slate-900 dark:text-slate-100'
                      : 'text-slate-400 dark:text-slate-600 opacity-60'
                  }`}
                >
                  <span
                    className={`font-mono tabular-nums text-xs sm:text-sm ${
                      isToday ? 'font-bold text-teal-600 dark:text-teal-400' : 'font-medium'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>
                  <div className="flex items-center gap-1 h-2">
                    {habitsDone > 0 && (
                      <span className="font-mono tabular-nums text-[10px] font-medium text-teal-700 dark:text-teal-300">
                        {habitsDone}/{habits.length}
                      </span>
                    )}
                    {hasTodos && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-amber-500"
                        title="Open tasks due"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Intensity reflects daily habit completion</span>
            <div className="flex items-center gap-2">
              <span>0%</span>
              <span className="h-3 w-3 rounded-xs bg-slate-100 dark:bg-slate-800" />
              <span className="h-3 w-3 rounded-xs bg-teal-100 dark:bg-teal-900/60" />
              <span className="h-3 w-3 rounded-xs bg-teal-600/30 dark:bg-teal-500/40" />
              <span>100%</span>
            </div>
          </div>
        </section>

        {/* Selected Date Inspector */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Selected Day</p>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {formatDisplayDate(selectedDate)}
              {selectedDate === todayKey ? ' (Today)' : ''}
            </h2>
          </div>

          {/* Habits on selected date */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Habits
            </h3>
            {habits.length === 0 ? (
              <p className="text-xs text-slate-400">No habits configured.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {habits.map((h) => {
                  const done = h.completedDates.includes(selectedDate);
                  return (
                    <li key={h.id} className="py-2">
                      <button
                        type="button"
                        onClick={() => onToggleHabit(h.id, selectedDate)}
                        className="flex w-full items-center gap-3 text-left min-h-[40px]"
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                            done
                              ? 'border-teal-600 bg-teal-600 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {done && <Check className="h-3 w-3 stroke-[2.5]" />}
                        </span>
                        <span
                          className={`text-sm ${
                            done
                              ? 'text-slate-500 dark:text-slate-400 line-through'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {h.title}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Routine on selected date */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Routine Blocks
            </h3>
            {routine.length === 0 ? (
              <p className="text-xs text-slate-400">No routine blocks.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {routine.map((r) => {
                  const done = r.completedDates.includes(selectedDate);
                  return (
                    <li key={r.id} className="py-2">
                      <button
                        type="button"
                        onClick={() => onToggleRoutine(r.id, selectedDate)}
                        className="flex w-full items-center gap-3 text-left min-h-[40px]"
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                            done
                              ? 'border-teal-600 bg-teal-600 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {done && <Check className="h-3 w-3 stroke-[2.5]" />}
                        </span>
                        <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                          {formatTime12h(r.time)}
                        </span>
                        <span
                          className={`text-sm truncate ${
                            done
                              ? 'text-slate-500 dark:text-slate-400 line-through'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {r.title}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Tasks & Reminders due on selected date */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Tasks & Reminders Due
            </h3>
            {selectedTodos.length === 0 && selectedReminders.length === 0 ? (
              <p className="text-xs text-slate-400">Nothing scheduled due on this date.</p>
            ) : (
              <ul className="space-y-2">
                {selectedTodos.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => onToggleTodo(t.id, !t.completed)}
                      className="flex w-full items-center gap-3 text-left min-h-[40px]"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                          t.completed
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {t.completed && <Check className="h-3 w-3 stroke-[2.5]" />}
                      </span>
                      <span className="text-sm text-slate-900 dark:text-slate-100 truncate">
                        {t.title}
                      </span>
                    </button>
                  </li>
                ))}
                {selectedReminders.map((rem) => (
                  <li key={rem.id} className="text-xs text-slate-600 dark:text-slate-300 py-1">
                    Reminder · {rem.title} ({rem.dateTime.slice(11, 16)})
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
