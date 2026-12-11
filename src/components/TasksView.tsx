import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  Check,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  PriorityLevel,
  ReminderItem,
  ReminderRepeat,
  TodoItem,
} from '../types/habits';
import {
  formatDateTimeReadable,
  formatDisplayDate,
  getTodayKey,
} from '../utils/dateUtils';

interface TasksViewProps {
  todos: TodoItem[];
  reminders: ReminderItem[];
  onAddTodo: (input: { title: string; priority: PriorityLevel; dueDate: string; category: string }) => void;
  onUpdateTodo: (id: string, updates: Partial<Pick<TodoItem, 'title' | 'priority' | 'dueDate' | 'category' | 'completed'>>) => void;
  onDeleteTodo: (id: string) => void;
  onAddReminder: (input: { title: string; dateTime: string; repeat: ReminderRepeat; notes: string }) => void;
  onUpdateReminder: (id: string, updates: Partial<Pick<ReminderItem, 'title' | 'dateTime' | 'repeat' | 'enabled' | 'notes'>>) => void;
  onDeleteReminder: (id: string) => void;
}

type TodoFilter = 'all' | 'active' | 'completed' | 'high';

export const TasksView: React.FC<TasksViewProps> = ({
  todos,
  reminders,
  onAddTodo,
  onUpdateTodo,
  onDeleteTodo,
  onAddReminder,
  onUpdateReminder,
  onDeleteReminder,
}) => {
  const today = getTodayKey();
  const [sectionTab, setSectionTab] = useState<'todos' | 'reminders'>('todos');

  // To-Do State
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<TodoFilter>('all');
  const [showTodoForm, setShowTodoForm] = useState(false);
  const [editingTodoId, setEditingTodoId] = useState<string | null>(null);
  const [todoTitle, setTodoTitle] = useState('');
  const [todoPriority, setTodoPriority] = useState<PriorityLevel>('medium');
  const [todoDueDate, setTodoDueDate] = useState(today);
  const [todoCategory, setTodoCategory] = useState('Personal');

  // Reminder State
  const [showReminderForm, setShowReminderForm] = useState(false);
  const [editingReminderId, setEditingReminderId] = useState<string | null>(null);
  const [remTitle, setRemTitle] = useState('');
  const [remDateTime, setRemDateTime] = useState(`${today}T09:00`);
  const [remRepeat, setRemRepeat] = useState<ReminderRepeat>('none');
  const [remNotes, setRemNotes] = useState('');
  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const filteredTodos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const priorityWeight: Record<PriorityLevel, number> = { high: 0, medium: 1, low: 2 };
    return todos
      .filter((t) => {
        if (filter === 'active' && t.completed) return false;
        if (filter === 'completed' && !t.completed) return false;
        if (filter === 'high' && (t.priority !== 'high' || t.completed)) return false;
        if (q && !t.title.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (priorityWeight[a.priority] !== priorityWeight[b.priority]) {
          return priorityWeight[a.priority] - priorityWeight[b.priority];
        }
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [todos, filter, searchQuery]);

  const openNewTodo = () => {
    setEditingTodoId(null);
    setTodoTitle('');
    setTodoPriority('medium');
    setTodoDueDate(today);
    setTodoCategory('Personal');
    setShowTodoForm(true);
  };

  const openEditTodo = (item: TodoItem) => {
    setEditingTodoId(item.id);
    setTodoTitle(item.title);
    setTodoPriority(item.priority);
    setTodoDueDate(item.dueDate);
    setTodoCategory(item.category);
    setShowTodoForm(true);
  };

  const handleSaveTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!todoTitle.trim()) return;
    if (editingTodoId) {
      onUpdateTodo(editingTodoId, {
        title: todoTitle.trim(),
        priority: todoPriority,
        dueDate: todoDueDate || today,
        category: todoCategory.trim() || 'General',
      });
    } else {
      onAddTodo({
        title: todoTitle.trim(),
        priority: todoPriority,
        dueDate: todoDueDate || today,
        category: todoCategory.trim() || 'General',
      });
    }
    setShowTodoForm(false);
    setEditingTodoId(null);
    setTodoTitle('');
  };

  const openNewReminder = () => {
    setEditingReminderId(null);
    setRemTitle('');
    setRemDateTime(`${today}T09:00`);
    setRemRepeat('none');
    setRemNotes('');
    setShowReminderForm(true);
  };

  const openEditReminder = (rem: ReminderItem) => {
    setEditingReminderId(rem.id);
    setRemTitle(rem.title);
    setRemDateTime(rem.dateTime);
    setRemRepeat(rem.repeat);
    setRemNotes(rem.notes);
    setShowReminderForm(true);
  };

  const handleSaveReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim() || !remDateTime) return;
    if (editingReminderId) {
      onUpdateReminder(editingReminderId, {
        title: remTitle.trim(),
        dateTime: remDateTime,
        repeat: remRepeat,
        notes: remNotes.trim(),
      });
    } else {
      onAddReminder({
        title: remTitle.trim(),
        dateTime: remDateTime,
        repeat: remRepeat,
        notes: remNotes.trim(),
      });
    }
    setShowReminderForm(false);
    setEditingReminderId(null);
    setRemTitle('');
    setRemNotes('');
  };

  const requestNotificationAccess = async () => {
    if (typeof Notification === 'undefined') {
      setNotifStatus('unsupported');
      return;
    }
    const result = await Notification.requestPermission();
    setNotifStatus(result);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Tasks & Reminders
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage prioritized to-dos and custom timed alerts.
          </p>
        </div>

        {/* Mobile section switcher */}
        <div className="flex lg:hidden items-center gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1 self-start">
          <button
            type="button"
            onClick={() => setSectionTab('todos')}
            className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap min-h-[40px] ${
              sectionTab === 'todos'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            To-Do List ({todos.filter((t) => !t.completed).length})
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('reminders')}
            className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap min-h-[40px] ${
              sectionTab === 'reminders'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Reminders ({reminders.filter((r) => r.enabled).length})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* To-Do List Panel */}
        <section
          className={`lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 ${
            sectionTab === 'todos' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                To-Do List
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {todos.filter((t) => !t.completed).length} active · {todos.filter((t) => t.completed).length} done
              </p>
            </div>
            <button
              type="button"
              onClick={openNewTodo}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Task</span>
            </button>
          </div>

          {showTodoForm && (
            <form
              onSubmit={handleSaveTodo}
              className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {editingTodoId ? 'Edit Task' : 'New Task'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowTodoForm(false)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Cancel task form"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <input
                type="text"
                required
                value={todoTitle}
                onChange={(e) => setTodoTitle(e.target.value)}
                placeholder="What needs to be done?"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[44px]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Priority
                  </label>
                  <select
                    value={todoPriority}
                    onChange={(e) => setTodoPriority(e.target.value as PriorityLevel)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 min-h-[44px]"
                  >
                    <option value="high">High Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="low">Low Priority</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={todoDueDate}
                    onChange={(e) => setTodoDueDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 font-mono min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={todoCategory}
                    onChange={(e) => setTodoCategory(e.target.value)}
                    placeholder="Work, Health..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 min-h-[44px]"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 dark:bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-teal-700 transition-colors min-h-[44px]"
                >
                  {editingTodoId ? 'Save Task' : 'Add to List'}
                </button>
              </div>
            </form>
          )}

          {/* Search & Filter Controls */}
          <div className="mt-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks or categories"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[44px]"
              />
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 overflow-x-auto">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'active', label: 'Active' },
                  { id: 'high', label: 'High' },
                  { id: 'completed', label: 'Done' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap min-h-[36px] ${
                    filter === tab.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredTodos.length === 0 ? (
            <div className="mt-6 py-10 text-center border-t border-slate-100 dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No tasks match this view.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTodos.map((todo) => (
                <li key={todo.id} className="py-3 first:pt-1 last:pb-1">
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onUpdateTodo(todo.id, { completed: !todo.completed })}
                      className="flex flex-1 items-center gap-3.5 text-left min-h-[44px]"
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
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              todo.priority === 'high'
                                ? 'text-rose-600 dark:text-rose-400'
                                : todo.priority === 'medium'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {todo.priority === 'high' && <AlertCircle className="h-3 w-3" />}
                            {todo.priority.charAt(0).toUpperCase() + todo.priority.slice(1)} priority
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formatDisplayDate(todo.dueDate)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{todo.category}</span>
                        </div>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditTodo(todo)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        aria-label={`Edit ${todo.title}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTodo(todo.id)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        aria-label={`Delete ${todo.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Custom Reminders Panel */}
        <section
          className={`lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 ${
            sectionTab === 'reminders' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Custom Reminders
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                In-app & browser notifications
              </p>
            </div>
            <button
              type="button"
              onClick={openNewReminder}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-teal-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <Plus className="h-4 w-4" />
              <span>New Reminder</span>
            </button>
          </div>

          {notifStatus === 'default' && (
            <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 flex items-center justify-between gap-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Enable browser alerts so reminders notify you even in background tabs.
              </p>
              <button
                type="button"
                onClick={requestNotificationAccess}
                className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700 whitespace-nowrap shrink-0 min-h-[36px]"
              >
                Enable Alerts
              </button>
            </div>
          )}

          {showReminderForm && (
            <form
              onSubmit={handleSaveReminder}
              className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {editingReminderId ? 'Edit Reminder' : 'Create Reminder'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowReminderForm(false)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Cancel reminder form"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <input
                type="text"
                required
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="Reminder title"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[44px]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={remDateTime}
                    onChange={(e) => setRemDateTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 font-mono min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Repeat
                  </label>
                  <select
                    value={remRepeat}
                    onChange={(e) => setRemRepeat(e.target.value as ReminderRepeat)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 min-h-[44px]"
                  >
                    <option value="none">One-time</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </div>
              </div>
              <input
                type="text"
                value={remNotes}
                onChange={(e) => setRemNotes(e.target.value)}
                placeholder="Optional note"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 min-h-[44px]"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 min-h-[44px]"
                >
                  {editingReminderId ? 'Save Reminder' : 'Set Reminder'}
                </button>
              </div>
            </form>
          )}

          {reminders.length === 0 ? (
            <div className="mt-6 py-10 text-center border-t border-slate-100 dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No reminders configured yet.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {reminders.map((rem) => (
                <li key={rem.id} className="py-3 first:pt-1 last:pb-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium ${
                          rem.enabled
                            ? 'text-slate-900 dark:text-slate-100'
                            : 'text-slate-400 dark:text-slate-500 line-through'
                        }`}
                      >
                        {rem.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {formatDateTimeReadable(rem.dateTime)}
                        <span aria-hidden="true"> · </span>
                        <span className="font-sans capitalize">
                          {rem.repeat === 'none' ? 'Once' : rem.repeat}
                        </span>
                      </p>
                      {rem.notes && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {rem.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateReminder(rem.id, { enabled: !rem.enabled })}
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                          rem.enabled
                            ? 'text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40'
                            : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                        aria-label={rem.enabled ? `Pause ${rem.title}` : `Enable ${rem.title}`}
                      >
                        {rem.enabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditReminder(rem)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        aria-label={`Edit ${rem.title}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteReminder(rem.id)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        aria-label={`Delete ${rem.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
