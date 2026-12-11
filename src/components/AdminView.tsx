import React, { useCallback, useEffect, useState } from 'react';
import { Lock, LogOut, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import type { NavTab } from '../types/habits';

interface AdminViewProps {
  onNavigate: (tab: NavTab) => void;
}

interface AdminStatus {
  configured: boolean;
  needsBootstrap: boolean;
  source: 'env' | 'claimed' | 'unconfigured';
}

interface AdminOverview {
  totalProfiles: number;
  totals: {
    habits: number;
    routines: number;
    todos: number;
    reminders: number;
  };
  users: Array<{
    id: string;
    profileName: string;
    createdAt: string;
    lastSyncedAt: string;
    habitCount: number;
    routineCount: number;
    todoCount: number;
    reminderCount: number;
  }>;
  adminSource: string;
}

export const AdminView: React.FC<AdminViewProps> = ({ onNavigate }) => {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/status');
      if (res.ok) {
        setStatus((await res.json()) as AdminStatus);
      }
    } catch {
      setError('Unable to reach server.');
    }
  }, []);

  const loadOverview = useCallback(async (token: string) => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setOverview((await res.json()) as AdminOverview);
      } else if (res.status === 401 || res.status === 403) {
        setAdminToken(null);
        setOverview(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (adminToken) {
      void loadOverview(adminToken);
    }
  }, [adminToken, loadOverview]);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Admin password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'admin', password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to configure admin password.');
      } else {
        setAdminToken(json.token);
        setPassword('');
        setConfirmPassword('');
        void loadStatus();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Invalid admin credentials.');
      } else {
        setAdminToken(json.token);
        setPassword('');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      void loadOverview(adminToken);
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setOverview(null);
    setPassword('');
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Admin Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Protected administrative portal verified strictly on the server.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {adminToken && (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[40px]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Admin Sign Out</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('today')}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[40px]"
          >
            Back to Workspace
          </button>
        </div>
      </div>

      {!adminToken ? (
        <section className="max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {status?.needsBootstrap ? 'First-Run Admin Setup' : 'Admin Sign In'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {status?.needsBootstrap
                  ? 'Set the initial server-hashed password for username "admin" (or configure ADMIN_PASSWORD in Secrets).'
                  : 'Enter administrator credentials to access protected server controls.'}
              </p>
            </div>
          </div>

          {status?.needsBootstrap ? (
            <form onSubmit={handleBootstrap} className="space-y-3 pt-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Admin Username
                </label>
                <input
                  type="text"
                  value="admin"
                  readOnly
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-slate-600 dark:text-slate-400 min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Set Admin Password (min 8 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Confirm Admin Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>
              {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50 min-h-[44px]"
              >
                {loading ? 'Securing...' : 'Claim Admin Access'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-3 pt-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Admin Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>
              {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-slate-900 dark:bg-teal-600 py-2.5 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-teal-700 disabled:opacity-50 min-h-[44px]"
              >
                {loading ? 'Authenticating...' : 'Sign In as Admin'}
              </button>
            </form>
          )}
        </section>
      ) : (
        <div className="space-y-6">
          {/* Aggregate Admin Metrics */}
          <section className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Profiles</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
                {overview?.totalProfiles ?? 0}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Tracked Habits</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
                {overview?.totals.habits ?? 0}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Routines</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
                {overview?.totals.routines ?? 0}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">To-Dos</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
                {overview?.totals.todos ?? 0}
              </p>
            </div>
            <div className="col-span-2 lg:col-span-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center gap-1.5 text-xs text-teal-600 dark:text-teal-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Verified Admin</span>
              </div>
              <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                {overview?.adminSource === 'environment_secret' ? 'Env Secret' : 'Scrypt Hash'}
              </p>
            </div>
          </section>

          {/* Registered Profiles Directory */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Registered User Profiles
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Passwords are never exposed; only salted scrypt hashes exist on the server.
                </p>
              </div>
              <button
                type="button"
                onClick={() => adminToken && loadOverview(adminToken)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[38px]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Refresh</span>
              </button>
            </div>

            {!overview || overview.users.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
                No password-protected user profiles have signed up yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-3 px-5 font-medium">Profile Name</th>
                      <th className="py-3 px-4 font-medium text-right">Habits</th>
                      <th className="py-3 px-4 font-medium text-right">Routines</th>
                      <th className="py-3 px-4 font-medium text-right">Tasks</th>
                      <th className="py-3 px-4 font-medium">Last Synced</th>
                      <th className="py-3 px-5 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overview.users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-5">
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {u.profileName}
                          </p>
                          <p className="font-mono text-xs text-slate-400">{u.id}</p>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {u.habitCount}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {u.routineCount}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {u.todoCount}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                          {new Date(u.lastSyncedAt).toLocaleString()}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u.id)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            aria-label={`Delete profile ${u.profileName}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
