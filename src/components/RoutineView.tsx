import React, { useMemo, useState } from 'react';
import { Check, Clock, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { RoutineBlock, RoutinePeriod } from '../types/habits';
import { formatDisplayDate, formatTime12h, getTodayKey } from '../utils/dateUtils';

interface RoutineViewProps {
  routine: RoutineBlock[];
  selectedDate: string;
  onToggleRoutine: (id: string, dateKey: string) => void;
  onAddRoutineBlock: (input: {
    title: string;
    time: string;
    durationMinutes: number;
    period: RoutinePeriod;
    notes: string;
  }) => void;
  onUpdateRoutineBlock: (
    id: string,
    updates: Partial<Pick<RoutineBlock, 'title' | 'time' | 'durationMinutes' | 'period' | 'notes'>>
  ) => void;
  onDeleteRoutineBlock: (id: string) => void;
}

type PeriodFilter = 'all' | RoutinePeriod;

export const RoutineView: React.FC<RoutineViewProps> = ({
  routine,
  selectedDate,
  onToggleRoutine,
  onAddRoutineBlock,
  onUpdateRoutineBlock,
  onDeleteRoutineBlock,
}) => {
  const todayKey = getTodayKey();
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [time, setTime] = useState('07:00');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [period, setPeriod] = useState<RoutinePeriod>('morning');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(
    () =>
      routine.filter((b) => (periodFilter === 'all' ? true : b.period === periodFilter)),
    [routine, periodFilter]
  );

  const totalMinutes = useMemo(
    () => filtered.reduce((sum, b) => sum + b.durationMinutes, 0),
    [filtered]
  );

  const completedCount = useMemo(
    () => filtered.filter((b) => b.completedDates.includes(selectedDate)).length,
    [filtered, selectedDate]
  );

  const openNew = () => {
    setEditingId(null);
    setTitle('');
    setTime('07:00');
    setDurationMinutes(30);
    setPeriod('morning');
    setNotes('');
    setShowForm(true);
  };

  const openEdit = (b: RoutineBlock) => {
    setEditingId(b.id);
    setTitle(b.title);
    setTime(b.time);
    setDurationMinutes(b.durationMinutes);
    setPeriod(b.period);
    setNotes(b.notes);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !time) return;
    if (editingId) {
      onUpdateRoutineBlock(editingId, {
        title: title.trim(),
        time,
        durationMinutes: Number(durationMinutes) || 15,
        period,
        notes: notes.trim(),
      });
    } else {
      onAddRoutineBlock({
        title: title.trim(),
        time,
        durationMinutes: Number(durationMinutes) || 15,
        period,
        notes: notes.trim(),
      });
    }
    setShowForm(false);
    setEditingId(null);
    setTitle('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {selectedDate === todayKey ? 'Today' : formatDisplayDate(selectedDate)} · Time-Blocked Schedule
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Daily Routine Planner
          </h1>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 min-h-[44px] self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Add Routine Block</span>
        </button>
      </div>

      {/* Period Filter & Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1 self-start overflow-x-auto">
          {(['all', 'morning', 'afternoon', 'evening'] as PeriodFilter[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriodFilter(p)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg capitalize transition-colors whitespace-nowrap min-h-[38px] ${
                periodFilter === p
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {p === 'all' ? 'All Day' : p}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          <span>
            {completedCount}/{filtered.length} completed
          </span>
          <span aria-hidden="true">·</span>
          <span>{totalMinutes} min planned</span>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingId ? 'Edit Routine Block' : 'New Routine Block'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Cancel routine block form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Routine activity"
              className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 min-h-[44px]"
            />
            <input
              type="time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 font-mono min-h-[44px]"
            />
            <input
              type="number"
              min={5}
              max={360}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              placeholder="Minutes"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 font-mono min-h-[44px]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as RoutinePeriod)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 min-h-[44px]"
            >
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option>
            </select>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes or intention"
              className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 min-h-[44px]"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-700 min-h-[44px]"
            >
              {editingId ? 'Save Block' : 'Add Block'}
            </button>
          </div>
        </form>
      )}

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6">
        {filtered.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No routine blocks for this period yet.
            </p>
            <button
              type="button"
              onClick={openNew}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-700 min-h-[44px]"
            >
              <Plus className="h-4 w-4" />
              <span>Create Routine Block</span>
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((block) => {
              const done = block.completedDates.includes(selectedDate);
              return (
                <li key={block.id} className="py-3.5 first:pt-1 last:pb-1">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleRoutine(block.id, selectedDate)}
                      className="flex flex-1 items-start gap-3.5 text-left min-h-[44px]"
                    >
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          done
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {done && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-xs font-semibold text-teal-700 dark:text-teal-400">
                            <Clock className="h-3.5 w-3.5" />
                            {formatTime12h(block.time)}
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                            {block.durationMinutes} min
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="text-xs capitalize text-slate-500 dark:text-slate-400">
                            {block.period}
                          </span>
                        </div>
                        <p
                          className={`mt-1 text-sm font-medium ${
                            done
                              ? 'text-slate-500 dark:text-slate-400 line-through'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {block.title}
                        </p>
                        {block.notes && (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {block.notes}
                          </p>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(block)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        aria-label={`Edit ${block.title}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRoutineBlock(block.id)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        aria-label={`Delete ${block.title}`}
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
    </div>
  );
};
