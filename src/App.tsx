import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  CalendarDays,
  CheckSquare,
  Clock,
  LayoutDashboard,
  Moon,
  Shield,
  Sun,
  User,
} from 'lucide-react';
import { AdminView } from './components/AdminView';
import { CalendarView } from './components/CalendarView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileView } from './components/ProfileView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReportsView } from './components/ReportsView';
import { RoutineView } from './components/RoutineView';
import { TasksView } from './components/TasksView';
import { TodayView } from './components/TodayView';
import { useCloudHabitsStore } from './hooks/useCloudHabitsStore';
import type { NavTab } from './types/habits';
import { getTodayKey } from './utils/dateUtils';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'today', label: 'Today', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'routine', label: 'Routine', icon: Clock },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

export default function App() {
  const store = useCloudHabitsStore();
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayKey());

  const { data, dueAlerts } = store;

  const initials =
    data.profile.profileName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'H';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-6 justify-between">
        <div className="space-y-6">
          <div className="px-2">
            <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Habits
            </span>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Build Better Everyday Habits
            </p>
          </div>

          <nav className="space-y-1" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap min-h-[44px] ${
                    active
                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-4.5 w-4.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="px-1 pb-1">
            <PWAInstallButton compact />
          </div>

          <button
            type="button"
            onClick={store.toggleTheme}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors min-h-[44px]"
          >
            {data.theme === 'dark' ? (
              <Sun className="h-4.5 w-4.5 shrink-0" />
            ) : (
              <Moon className="h-4.5 w-4.5 shrink-0" />
            )}
            <span>{data.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors min-h-[44px] ${
              activeTab === 'profile'
                ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <User className="h-4.5 w-4.5 shrink-0" />
            <span className="truncate flex-1 text-left">{data.profile.profileName}</span>
            <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 capitalize">
              {store.syncMode}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('admin')}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors min-h-[44px] ${
              activeTab === 'admin'
                ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Shield className="h-4.5 w-4.5 shrink-0" />
            <span>Admin Portal</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Compact Mobile Top Header */}
        <header className="lg:hidden sticky top-0 z-30 h-13 px-4 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            Habits
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={store.toggleTheme}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label={data.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {data.theme === 'dark' ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-xs font-bold text-white shrink-0"
              style={{ backgroundColor: data.profile.avatarColor }}
              aria-label="Open profile and cloud sync"
            >
              {initials}
            </button>
          </div>
        </header>

        {/* Due Reminder Alert Strip */}
        {dueAlerts.length > 0 && (
          <div className="px-4 sm:px-6 lg:px-8 pt-4 max-w-6xl w-full mx-auto space-y-2">
            {dueAlerts.map((alert) => (
              <div
                key={alert.id}
                role="alert"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 px-4 py-3"
              >
                <div className="flex items-start gap-3">
                  <Bell className="h-4.5 w-4.5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Reminder: {alert.title}
                    </p>
                    {alert.notes && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">{alert.notes}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => store.snoozeAlert(alert.id, 15)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 min-h-[36px]"
                  >
                    Snooze 15m
                  </button>
                  <button
                    type="button"
                    onClick={() => store.dismissAlert(alert.id)}
                    className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700 min-h-[36px]"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Main Workspace Container */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10 max-w-6xl w-full mx-auto">
          {activeTab === 'today' && (
            <TodayView
              profile={data.profile}
              habits={data.habits}
              routine={data.routine}
              todos={data.todos}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onToggleHabit={store.toggleHabitOnDate}
              onAddHabit={store.addHabit}
              onUpdateHabit={store.updateHabit}
              onDeleteHabit={store.deleteHabit}
              onToggleRoutine={store.toggleRoutineOnDate}
              onToggleTodo={(id, completed) => store.updateTodo(id, { completed })}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView
              todos={data.todos}
              reminders={data.reminders}
              onAddTodo={store.addTodo}
              onUpdateTodo={store.updateTodo}
              onDeleteTodo={store.deleteTodo}
              onAddReminder={store.addReminder}
              onUpdateReminder={store.updateReminder}
              onDeleteReminder={store.deleteReminder}
            />
          )}

          {activeTab === 'routine' && (
            <RoutineView
              routine={data.routine}
              selectedDate={selectedDate}
              onToggleRoutine={store.toggleRoutineOnDate}
              onAddRoutineBlock={store.addRoutineBlock}
              onUpdateRoutineBlock={store.updateRoutineBlock}
              onDeleteRoutineBlock={store.deleteRoutineBlock}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              habits={data.habits}
              routine={data.routine}
              todos={data.todos}
              reminders={data.reminders}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onToggleHabit={store.toggleHabitOnDate}
              onToggleRoutine={store.toggleRoutineOnDate}
              onToggleTodo={(id, completed) => store.updateTodo(id, { completed })}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              habits={data.habits}
              routine={data.routine}
              todos={data.todos}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              workspace={data}
              syncMode={store.syncMode}
              serverUser={store.serverUser}
              serverSyncing={store.serverSyncing}
              lastSyncedAt={store.lastSyncedAt}
              firebaseUser={store.firebaseUser}
              onSignupServerProfile={store.signupServerProfile}
              onLoginWithPasswordOnly={store.loginWithPasswordOnly}
              onLogoutServerProfile={store.logoutServerProfile}
              onChangeServerPassword={store.changeServerPassword}
              onSignInWithGoogle={store.signInWithGoogle}
              onSignOutFirebase={store.signOutFirebase}
              onUpdateProfile={store.updateProfile}
              onSetTheme={store.setTheme}
              onClearItems={store.clearWorkspaceItems}
              onResetSample={store.resetStarterData}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'admin' && <AdminView onNavigate={setActiveTab} />}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                  active
                    ? 'text-teal-600 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="mt-0.5 text-[10px] font-medium tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
