import React, { useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Cloud,
  Download,
  KeyRound,
  LogOut,
  Moon,
  RotateCcw,
  Shield,
  Sun,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type { ServerUserSession } from '../hooks/useCloudHabitsStore';
import type { NavTab, ThemeMode, UserProfile, WorkspaceData } from '../types/habits';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileViewProps {
  workspace: WorkspaceData;
  syncMode: 'firestore' | 'server' | 'local';
  serverUser: ServerUserSession | null;
  serverSyncing: boolean;
  lastSyncedAt: string | null;
  firebaseUser: FirebaseUser | null;
  onSignupServerProfile: (profileName: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onLoginWithPasswordOnly: (password: string) => Promise<{ ok: boolean; error?: string }>;
  onLogoutServerProfile: () => void;
  onChangeServerPassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  onSignInWithGoogle: () => Promise<void>;
  onSignOutFirebase: () => Promise<void>;
  onUpdateProfile: (updates: Partial<UserProfile>) => void;
  onSetTheme: (theme: ThemeMode) => void;
  onClearItems: () => void;
  onResetSample: () => void;
  onNavigate: (tab: NavTab) => void;
}

const AVATAR_COLORS = ['#0D9488', '#0284C7', '#D97706', '#E11D48', '#334155'];

export const ProfileView: React.FC<ProfileViewProps> = ({
  workspace,
  syncMode,
  serverUser,
  serverSyncing,
  lastSyncedAt,
  firebaseUser,
  onSignupServerProfile,
  onLoginWithPasswordOnly,
  onLogoutServerProfile,
  onChangeServerPassword,
  onSignInWithGoogle,
  onSignOutFirebase,
  onUpdateProfile,
  onSetTheme,
  onClearItems,
  onResetSample,
  onNavigate,
}) => {
  const { profile, theme } = workspace;
  const [name, setName] = useState(profile.profileName);
  const [focusGoal, setFocusGoal] = useState(profile.focusGoal);
  const [dailyTarget, setDailyTarget] = useState(profile.dailyTarget);
  const [savedNotice, setSavedNotice] = useState(false);

  // Server Auth Form State
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');
  const [signupName, setSignupName] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Change password state
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);

  // Firebase error state
  const [fbError, setFbError] = useState<string | null>(null);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onUpdateProfile({
      profileName: name.trim(),
      focusGoal: focusGoal.trim(),
      dailyTarget: Math.max(1, Math.min(20, Number(dailyTarget) || 4)),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const result =
        authTab === 'signup'
          ? await onSignupServerProfile(signupName, authPassword)
          : await onLoginWithPasswordOnly(authPassword);
      if (!result.ok) {
        setAuthError(result.error || 'Authentication failed.');
      } else {
        setSignupName('');
        setAuthPassword('');
      }
    } catch {
      setAuthError('Unable to reach authentication server.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    const res = await onChangeServerPassword(currentPwd, newPwd);
    if (res.ok) {
      setPwdMsg('Password updated.');
      setCurrentPwd('');
      setNewPwd('');
    } else {
      setPwdMsg(res.error || 'Failed to update password.');
    }
  };

  const handleGoogleSignIn = async () => {
    setFbError(null);
    try {
      await onSignInWithGoogle();
    } catch (err) {
      setFbError(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `habits-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const initials =
    profile.profileName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'H';

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Profile & Cloud Sync
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Sign in with your unique profile password or Google account, customize preferences, and install Habits.
        </p>
      </div>

      {/* Authentication & Cloud Synchronization Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Unique-Password Profile Auth */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <KeyRound className="h-5 w-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Profile Password Account
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Each password uniquely identifies one profile and syncs securely via the server.
                </p>
              </div>
            </div>
            {serverUser && (
              <button
                type="button"
                onClick={onLogoutServerProfile}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[38px]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            )}
          </div>

          {serverUser ? (
            <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-sm text-slate-700 dark:text-slate-200">
                Signed in as <span className="font-semibold">{serverUser.profileName}</span>
                <span className="text-slate-400 dark:text-slate-500"> · </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {serverSyncing
                    ? 'Syncing...'
                    : lastSyncedAt
                    ? `Synced ${new Date(lastSyncedAt).toLocaleTimeString()}`
                    : 'Server sync active'}
                </span>
              </div>

              <form onSubmit={handlePasswordChange} className="space-y-3 pt-2">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Update Profile Password
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="password"
                    required
                    value={currentPwd}
                    onChange={(e) => setCurrentPwd(e.target.value)}
                    placeholder="Current password"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm min-h-[44px]"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    placeholder="New unique password (min 6 chars)"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm min-h-[44px]"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-teal-600 dark:text-teal-400">{pwdMsg ?? ''}</span>
                  <button
                    type="submit"
                    className="rounded-xl bg-slate-900 dark:bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-teal-700 min-h-[40px]"
                  >
                    Update Password
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 self-start w-fit">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setAuthError(null);
                  }}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors min-h-[36px] ${
                    authTab === 'login'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Password Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('signup');
                    setAuthError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors min-h-[36px] ${
                    authTab === 'signup'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Create Profile</span>
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-3">
                {authTab === 'signup' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Profile Name
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={signupName}
                      onChange={(e) => setSignupName(e.target.value)}
                      placeholder="Your display name"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm min-h-[44px]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {authTab === 'signup' ? 'Unique Profile Password' : 'Profile Password'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    maxLength={128}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder={
                      authTab === 'signup'
                        ? 'Choose a unique password (min 6 chars)'
                        : 'Enter your password to unlock your profile'
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm min-h-[44px]"
                  />
                </div>

                {authError && (
                  <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50 min-h-[44px]"
                >
                  {authBusy
                    ? 'Verifying...'
                    : authTab === 'signup'
                    ? 'Create Unique Profile'
                    : 'Unlock Profile'}
                </button>
              </form>
            </div>
          )}
        </section>

        {/* Firebase Authentication & Cloud Firestore Real-Time Sync */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Cloud className="h-5 w-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Firebase Cloud Firestore
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time multi-device sync secured per user with Cloud Firestore rules.
              </p>
            </div>
          </div>

          {firebaseUser ? (
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <p>
                  Connected as <span className="font-semibold text-slate-900 dark:text-slate-100">{firebaseUser.displayName || firebaseUser.email}</span>
                </p>
                <p className="text-teal-600 dark:text-teal-400 font-medium">
                  Real-time Cloud Firestore synchronization active
                </p>
              </div>
              <button
                type="button"
                onClick={onSignOutFirebase}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[40px]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Disconnect Firebase</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Active mode: <span className="font-medium text-slate-700 dark:text-slate-200 capitalize">{syncMode}</span>. Sign in with Google to sync habits, routines, to-dos, and reminders across devices in real time.
              </p>
              {fbError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{fbError}</p>
              )}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="w-full rounded-xl bg-slate-900 dark:bg-teal-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-teal-700 min-h-[44px]"
              >
                Continue with Google (Cloud Sync)
              </button>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[40px]"
            >
              <Shield className="h-3.5 w-3.5" />
              <span>Open Admin Dashboard</span>
            </button>
          </div>
        </section>
      </div>

      {/* Personal Profile & Preferences Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <div className="flex items-center gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-display text-lg font-bold text-white"
              style={{ backgroundColor: profile.avatarColor }}
            >
              {initials}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                {profile.profileName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {syncMode === 'firestore'
                  ? 'Firestore Cloud Profile'
                  : syncMode === 'server'
                  ? 'Server Synced Profile'
                  : 'Local Workspace Profile'}{' '}
                · {workspace.habits.length} habits tracked
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Profile Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Focus Intention
              </label>
              <input
                type="text"
                value={focusGoal}
                onChange={(e) => setFocusGoal(e.target.value)}
                placeholder="What are you building toward?"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 min-h-[44px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Daily Habit Target
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={dailyTarget}
                  onChange={(e) => setDailyTarget(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 font-mono min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Profile Color
                </label>
                <div className="flex items-center gap-2 pt-1">
                  {AVATAR_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => onUpdateProfile({ avatarColor: color })}
                      className={`h-9 w-9 rounded-xl transition-transform ${
                        profile.avatarColor === color
                          ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-105'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: color }}
                      aria-label={`Select color ${color}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-medium text-teal-600 dark:text-teal-400">
                {savedNotice ? 'Profile updated' : ''}
              </span>
              <button
                type="submit"
                className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-700 transition-colors min-h-[44px]"
              >
                Save Profile
              </button>
            </div>
          </form>
        </section>

        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Appearance & App Install
            </h2>

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-slate-600 dark:text-slate-300">Theme</span>
              <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => onSetTheme('light')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors min-h-[36px] ${
                    theme === 'light'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSetTheme('dark')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors min-h-[36px] ${
                    theme === 'dark'
                      ? 'bg-slate-900 text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  <span>Dark</span>
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Progressive Web App
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Install for offline access & home screen launch
                </p>
              </div>
              <PWAInstallButton compact />
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Data Export & Local Controls
            </h2>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[40px]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Backup</span>
              </button>
              {syncMode === 'local' && (
                <>
                  <button
                    type="button"
                    onClick={onClearItems}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 min-h-[40px]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Start Empty</span>
                  </button>
                  <button
                    type="button"
                    onClick={onResetSample}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[40px]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Restore Starter Data</span>
                  </button>
                </>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
