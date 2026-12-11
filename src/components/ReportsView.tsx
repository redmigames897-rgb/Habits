import React, { useMemo, useState } from 'react';
import { Download, Flame } from 'lucide-react';
import type { Habit, RoutineBlock, TodoItem } from '../types/habits';
import {
  calculateHabitStreak,
  formatDisplayDate,
  getRecentDays,
  getTodayKey,
} from '../utils/dateUtils';

interface ReportsViewProps {
  habits: Habit[];
  routine: RoutineBlock[];
  todos: TodoItem[];
}

type ReportRange = 'daily' | 'weekly' | 'monthly';

export const ReportsView: React.FC<ReportsViewProps> = ({ habits, routine, todos }) => {
  const [range, setRange] = useState<ReportRange>('weekly');
  const todayKey = getTodayKey();

  const daysWindow = useMemo(() => {
    if (range === 'daily') return [todayKey];
    if (range === 'weekly') return getRecentDays(todayKey, 7);
    return getRecentDays(todayKey, 30);
  }, [range, todayKey]);

  const series = useMemo(() => {
    return daysWindow.map((dateKey) => {
      const habitDone = habits.filter((h) => h.completedDates.includes(dateKey)).length;
      const routineDone = routine.filter((r) => r.completedDates.includes(dateKey)).length;
      const totalItems = habits.length + routine.length;
      const doneItems = habitDone + routineDone;
      const rate = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;
      const habitRate = habits.length > 0 ? Math.round((habitDone / habits.length) * 100) : 0;
      return {
        dateKey,
        habitDone,
        routineDone,
        doneItems,
        totalItems,
        rate,
        habitRate,
      };
    });
  }, [daysWindow, habits, routine]);

  const summary = useMemo(() => {
    const avgRate =
      series.length > 0
        ? Math.round(series.reduce((sum, s) => sum + s.rate, 0) / series.length)
        : 0;
    const totalHabitCheckins = series.reduce((sum, s) => sum + s.habitDone, 0);
    const totalRoutineCheckins = series.reduce((sum, s) => sum + s.routineDone, 0);
    const completedTodos = todos.filter((t) => t.completed).length;
    const bestDay = series.reduce(
      (best, cur) => (cur.rate >= best.rate ? cur : best),
      series[0] ?? { dateKey: todayKey, rate: 0 }
    );
    return {
      avgRate,
      totalHabitCheckins,
      totalRoutineCheckins,
      completedTodos,
      bestDay,
    };
  }, [series, todos, todayKey]);

  const habitBreakdown = useMemo(() => {
    return habits.map((habit) => {
      const streak = calculateHabitStreak(habit.completedDates, todayKey);
      const countInWindow = daysWindow.filter((d) => habit.completedDates.includes(d)).length;
      const adherence = Math.round((countInWindow / daysWindow.length) * 100);
      return {
        id: habit.id,
        title: habit.title,
        category: habit.category,
        countInWindow,
        targetInWindow: daysWindow.length,
        adherence,
        currentStreak: streak.current,
        longestStreak: streak.longest,
      };
    });
  }, [habits, daysWindow, todayKey]);

  const exportCsv = () => {
    const rows = [
      ['Date', 'Habits Completed', 'Total Habits', 'Routine Completed', 'Total Routine', 'Overall Rate %'],
      ...series.map((s) => [
        s.dateKey,
        String(s.habitDone),
        String(habits.length),
        String(s.routineDone),
        String(routine.length),
        String(s.rate),
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `habits-${range}-report-${todayKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Progress Reports
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Daily, weekly, and monthly consistency across habits, routines, and tasks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
            {(['daily', 'weekly', 'monthly'] as ReportRange[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg capitalize transition-colors whitespace-nowrap min-h-[38px] ${
                  range === r
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px]"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Report Metric Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Completion Rate</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
            {summary.avgRate}%
          </p>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500 capitalize">
            {range} average
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Habit Check-ins</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
            {summary.totalHabitCheckins}
          </p>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums">
            Last {daysWindow.length} {daysWindow.length === 1 ? 'day' : 'days'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Routine Blocks Done</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
            {summary.totalRoutineCheckins}
          </p>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums">
            {summary.completedTodos} tasks finished overall
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Strongest Day</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-teal-600 dark:text-teal-400">
            {summary.bestDay.rate}%
          </p>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
            {formatDisplayDate(summary.bestDay.dateKey)}
          </p>
        </div>
      </section>

      {/* Visual Chart Panel */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {range === 'daily'
                ? "Today's Completion Breakdown"
                : range === 'weekly'
                ? '7-Day Consistency'
                : '30-Day Consistency'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Combined habit and daily routine completion rate
            </p>
          </div>
        </div>

        {range === 'daily' ? (
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-medium mb-1.5">
                <span className="text-slate-700 dark:text-slate-300">Daily Habits</span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {series[0]?.habitDone ?? 0}/{habits.length}
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-teal-600 dark:bg-teal-400 transition-all"
                  style={{
                    width: `${habits.length > 0 ? ((series[0]?.habitDone ?? 0) / habits.length) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs font-medium mb-1.5">
                <span className="text-slate-700 dark:text-slate-300">Routine Blocks</span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {series[0]?.routineDone ?? 0}/{routine.length}
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-slate-800 dark:bg-slate-300 transition-all"
                  style={{
                    width: `${routine.length > 0 ? ((series[0]?.routineDone ?? 0) / routine.length) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs font-medium mb-1.5">
                <span className="text-slate-700 dark:text-slate-300">To-Do Completion</span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {todos.filter((t) => t.completed).length}/{todos.length}
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all"
                  style={{
                    width: `${todos.length > 0 ? (todos.filter((t) => t.completed).length / todos.length) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[320px] flex items-end gap-1.5 sm:gap-2.5 h-48 pt-6 pb-2">
              {series.map((bar) => (
                <div
                  key={bar.dateKey}
                  className="flex-1 flex flex-col items-center justify-end h-full group"
                  title={`${formatDisplayDate(bar.dateKey)}: ${bar.rate}% (${bar.doneItems}/${bar.totalItems})`}
                >
                  <span className="mb-1 font-mono tabular-nums text-[10px] text-slate-400 dark:text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity">
                    {bar.rate}%
                  </span>
                  <div className="w-full flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t-md transition-all ${
                        bar.rate >= 75
                          ? 'bg-teal-600 dark:bg-teal-400'
                          : bar.rate > 0
                          ? 'bg-teal-600/50 dark:bg-teal-500/50'
                          : 'bg-slate-100 dark:bg-slate-800'
                      }`}
                      style={{ height: `${Math.max(bar.rate, 4)}%` }}
                    />
                  </div>
                  {(range === 'weekly' || bar.dateKey.endsWith('01') || bar.dateKey.endsWith('15') || bar.dateKey === todayKey) && (
                    <span className="mt-2 font-mono tabular-nums text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {bar.dateKey.slice(5)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Per-Habit Performance Table */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-4 sm:px-6 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Habit Breakdown
          </h2>
        </div>
        {habitBreakdown.length === 0 ? (
          <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
            Add habits on the Today view to track consistency metrics.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-4 sm:px-6 font-medium">Habit</th>
                  <th className="py-3 px-4 font-medium text-right">Check-ins</th>
                  <th className="py-3 px-4 font-medium text-right">Rate</th>
                  <th className="py-3 px-4 sm:px-6 font-medium text-right">Streak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {habitBreakdown.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 sm:px-6">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{item.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{item.category}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {item.countInWindow}/{item.targetInWindow}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {item.adherence}%
                    </td>
                    <td className="py-3 px-4 sm:px-6 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                      <span className="inline-flex items-center justify-end gap-1">
                        <Flame className="h-3.5 w-3.5" />
                        {item.currentStreak}d
                      </span>
                      <span className="block text-[11px] text-slate-400 dark:text-slate-500">
                        Best {item.longestStreak}d
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
